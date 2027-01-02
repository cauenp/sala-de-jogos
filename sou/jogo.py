# Quem Sou Eu?: cada um é um personagem do mesmo tema e só não vê o próprio. Dois jeitos de jogar:
# "junto", no mesmo lugar, com o celular virado para os outros, e "online", por turnos, com perguntas e respostas na tela.
import unicodedata

MINIMO, MAXIMO = 2, 14
TEMAS = {}   # chave -> [nome, [[personagem, dica], ...]]
for _l in r"""%%TEMAS%%""".strip().splitlines():
    _k, _n, _t = _l.split("|")
    TEMAS[_k] = [_n, [x.split(":") for x in _t.split(";")]]
OPCOES = {"modo": ("Como a turma vai jogar", [("online", "Cada um na sua casa"), ("junto", "Todos no mesmo lugar")], "online"),
          "tema": ("Tema", [(k, v[0]) for k, v in TEMAS.items()] + [("sorteio", "Sortear um tema"), ("turma", "A turma escreve os personagens")], "herois"),
          "virar": ("Tempo para virar a tela", [(3, "3 segundos"), (5, "5 segundos"), (8, "8 segundos"), (12, "12 segundos")], 5),
          "pensar": ("Tempo de cada vez", [(45, "45 segundos"), (60, "1 minuto"), (90, "1 minuto e meio"), (0, "Sem limite")], 60),
          "tempo": ("Duração da rodada", [(0, "Sem limite"), (5, "5 minutos"), (10, "10 minutos"), (15, "15 minutos")], 0)}
RESPOSTAS = ("escreve", "responde")
ONLINE = ("vez", "responde", "mostra")   # as fases de quem joga de longe
RESPONDE = {"pergunta": ("sim", "nao", "depende", "naosei"), "palpite": ("certo", "errado")}
ENTRA_NO_MEIO = True
LONGE = 6 * 3600
USADOS = set()


def entra_robo():
    """Aqui não tem robô: as perguntas precisam de gente para responder."""


def novo(j):
    j.update(quem=None, dica="", pos=0, erros=0, fora=False, para=None, ganhou=0, hist=[], resp=None, visto=agora())
    if jogo["fase"] in ("vira", "joga", *ONLINE):   # chegou no meio: recebe um personagem na hora
        sorteia([j])
    if jogo["fase"] in ONLINE:
        jogo["ordem"].append(j["id"])


def sorteia(gente):
    tema = jogo["tema"] if jogo["tema"] in TEMAS else random.choice(list(TEMAS))
    todos_ = TEMAS[tema][1]
    livres = [x for x in todos_ if x[0] not in USADOS]
    if len(livres) < len(gente):
        em_jogo = {x["quem"] for x in todos()}
        USADOS.difference_update(x[0] for x in todos_)
        livres = [x for x in todos_ if x[0] not in em_jogo]
    for j, (nome, dica) in zip(gente, random.sample(livres, len(gente))):
        j["quem"], j["dica"] = nome, dica
        USADOS.add(nome)


def online():
    return jogo["opcoes"].get("modo", "junto") == "online"


def presente(j):
    """O aparelho pergunta como está o jogo a toda hora. Quem parou de perguntar saiu ou travou a tela."""
    return abs(agora() - j["visto"]) < 12


def na_partida(j):
    """De quem o jogo espera alguma coisa nesta fase."""
    if jogo["fase"] == "responde":
        return j["id"] != jogo["vez"] and presente(j)
    return not online() or presente(j)


def comeca(tema=None):
    tema = tema or jogo["opcoes"]["tema"]
    jogo["opcoes"]["tema"] = tema
    if tema == "sorteio":
        tema = random.choice(list(TEMAS))
    jogo.update(tema=tema, rodada=jogo.get("rodada", 0) + 1, acabando=False)
    gente = todos()
    for j in gente:
        j.update(quem=None, dica="", pos=0, erros=0, fora=False, para=None, ganhou=0, hist=[], resp=None, visto=agora())
    if tema == "turma":
        roda = random.sample(gente, len(gente))
        for a, b in zip(roda, roda[1:] + roda[:1]):
            a["para"] = b["id"]
        fase("escreve", 75)
    else:
        sorteia(gente)
        mostra_personagens()


def mostra_personagens():
    if not online():
        return fase("vira", jogo["opcoes"]["virar"])
    ordem = [j["id"] for j in todos()]
    random.shuffle(ordem)
    limite = jogo["opcoes"]["tempo"] * 60
    jogo.update(ordem=ordem, vez=None, seguidas=0, vazio=0, perg=None, fecha=agora() + limite if limite else None)
    proxima()


def proxima(repete=False):
    """Passa a vez para quem ainda não descobriu e está com o jogo aberto."""
    if len(faltam()) <= (1 if len(todos()) > 1 else 0) or jogo["fecha"] and agora() >= jogo["fecha"]:
        return encerra()
    ordem, podem = jogo["ordem"], {j["id"] for j in faltam() if presente(j)}
    depois = ordem.index(jogo["vez"]) + 1 if jogo["vez"] in ordem else jogo.get("parou_em", 0)
    fila = ordem[depois:] + ordem[:depois]
    if repete:
        fila.insert(0, jogo["vez"])
    vez = next((i for i in fila if i in podem), None)
    jogo["seguidas"] = jogo["seguidas"] + 1 if repete and vez == jogo["vez"] else 0
    jogo.update(vez=vez, perg=None, parou_em=depois, vazio=0 if vez else jogo["vazio"] + 1)
    if jogo["vazio"] > 12:   # um minuto sem ninguém para jogar
        return encerra()
    fase("vez", (jogo["opcoes"].get("pensar", 60) or LONGE) if vez else 5)


def encerra():
    n = len([j for j in todos() if j["quem"]])
    for j in todos():
        j["ganhou"] = max(1, n - j["pos"]) if j["pos"] else 0
        j["pontos"] += j["ganhou"]
    fase("resultado", LONGE)


def simples(t):
    """O nome sem acento, espaço ou sinal, e sem artigo na frente, para comparar palpites."""
    t = "".join(c if c.isalnum() else " " for c in unicodedata.normalize("NFD", t.lower()) if not unicodedata.combining(c)).split()
    return "".join(t[1:] if len(t) > 1 and t[0] in ("o", "a", "os", "as") else t)


def pergunta(j, tipo, t):
    """Põe a pergunta ou o palpite na mesa. Palpite igual ao nome, ou a outro nome do tema, nem precisa de juiz."""
    jogo["perg"] = {"tipo": tipo, "t": t, "r": None, "votos": []}
    for x in todos():
        x["resp"] = None
    if tipo == "palpite":
        outros = {simples(x[0]) for x in TEMAS[jogo["tema"]][1]} if jogo["tema"] in TEMAS else set()
        if simples(t) == simples(j["quem"]):
            return decide("certo")
        if simples(t) in outros:
            return decide("errado")
    fase("responde", 30)


def decide(r=None):
    """Conta as respostas e mostra. Vale a maioria; no empate de um palpite, ainda não foi dessa vez."""
    p, j = jogo["perg"], quem(jogo["vez"])
    p["votos"] = [[x["id"], x["resp"]] for x in todos() if x["resp"]]
    conta = {k: sum(v == k for _, v in p["votos"]) for k in RESPONDE[p["tipo"]]}
    if r is None and p["tipo"] == "palpite":
        r = "certo" if conta["certo"] > conta["errado"] else "errado"
    elif r is None:
        vale = {k: n for k, n in conta.items() if k != "naosei" and n}
        maior = [k for k, n in vale.items() if n == max(vale.values())]
        r = maior[0] if len(maior) == 1 else "depende" if maior else "naosei"
    p["r"] = r
    if r == "certo":
        j["pos"] = max(x["pos"] for x in todos()) + 1
    elif r == "errado":
        j["erros"] += 1
    j["hist"].append([p["tipo"], p["t"], r])
    fase("mostra", 6 if r == "certo" else 4)


def faltam():
    return [j for j in todos() if j["quem"] and not j["pos"] and not j["fora"]]


def confere():
    """Quando sobra uma pessoa, a rodada fecha. Os segundos dão tempo de desfazer um toque sem querer."""
    fim = len(faltam()) <= (1 if len(todos()) > 1 else 0)
    if fim and not jogo["acabando"]:
        jogo.update(acabando=True, sobrava=resta())
        prazo(8)
    elif not fim and jogo["acabando"]:
        jogo["acabando"] = False
        prazo(max(5, jogo["sobrava"]))


def avanca():
    f = jogo["fase"]
    if f == "escreve":
        sem = [j for j in todos() if not j["quem"]]
        sorteia(sem) if sem else None
        mostra_personagens()
    elif f == "vira":
        fase("joga", jogo["opcoes"]["tempo"] * 60 or LONGE)
    elif f == "joga":
        encerra()
    elif f == "vez":
        proxima()
    elif f == "responde":
        decide()
    elif f == "mostra":   # com "sim", a pessoa pergunta de novo, até três vezes
        proxima(jogo["perg"]["r"] == "sim" and jogo["seguidas"] < 2)
    else:
        prazo(LONGE)


_host = acao_host


def acao_host(d):
    acao_, f = d.get("acao"), jogo["fase"]
    if acao_ == "outra" and f == "resultado":
        if len(jogadores) < MINIMO:
            return "Precisa de pelo menos 2 pessoas."
        tema = d.get("tema")
        comeca(tema if tema in [k for k, _ in OPCOES["tema"][1]] else None)
        return ""
    if acao_ == "placar" and f == "resultado":
        podio([(j, f"{j['pontos']} {'ponto' if j['pontos'] == 1 else 'pontos'}") for j in sorted(todos(), key=lambda j: -j["pontos"])])
        return ""
    if acao_ == "fecha" and f == "joga":
        jogo["ate"] = agora()
        return ""
    if acao_ == "fecha" and f in ONLINE:
        encerra()
        return ""
    return _host(d)


def acao(j, d):
    f, tipo = jogo["fase"], d.get("tipo")
    if f == "escreve" and tipo == "escreve":
        t, alvo = texto(d.get("v"), 32), quem(j["para"])
        if not t:
            return "Escreva um personagem."
        if alvo:
            alvo["quem"], alvo["dica"] = t, f"Escolhido por {j['nome']}"
        j["feito"] = True
    elif f == "joga" and j["quem"]:
        livre = not j["pos"] and not j["fora"]
        if tipo == "acertou" and livre:
            j["pos"], j["feito"] = max(x["pos"] for x in todos()) + 1, True
        elif tipo == "errou" and livre:
            j["erros"] += 1
        elif tipo == "desisto" and livre:
            j["fora"] = j["feito"] = True
        elif tipo == "desfaz" and not livre:
            for x in todos():
                if j["pos"] and x["pos"] > j["pos"]:
                    x["pos"] -= 1
            j.update(pos=0, fora=False, feito=False)
        confere()
    elif f in ONLINE and tipo == "desisto" and not j["pos"]:
        j["fora"] = True
        if f == "vez" and (jogo["vez"] == j["id"] or len(faltam()) <= 1):
            proxima()
    elif f == "vez" and jogo["vez"] == j["id"]:
        t = texto(d.get("v"), 90 if tipo == "pergunta" else 32)
        if tipo == "passa":
            proxima()
        elif tipo == "voz":   # a turma está em uma chamada, e a pergunta já foi feita
            pergunta(j, "pergunta", "")
        elif tipo in RESPONDE:
            if not t:
                return "Escreva a pergunta." if tipo == "pergunta" else "Escreva o seu palpite."
            pergunta(j, tipo, t)
    elif f == "responde" and jogo["vez"] != j["id"] and tipo == "responde" and d.get("v") in RESPONDE[jogo["perg"]["tipo"]]:
        j["resp"], j["feito"] = d["v"], True
    return ""


def robo_age(j):
    j["feito"] = True


def ve(j):
    f = jogo["fase"]
    if j:
        j["visto"] = agora()
    e = {"rodada": jogo.get("rodada", 1), "tema": "Escrito pela turma" if jogo.get("tema") == "turma" else TEMAS.get(jogo.get("tema"), ["?"])[0], "qual": jogo["opcoes"]["tema"],
         "virar": jogo["opcoes"]["virar"], "limite": bool(jogo["opcoes"]["tempo"]), "acabando": bool(jogo.get("acabando")), "online": online()}
    if f == "fim":
        return e
    if f == "escreve" and j and quem(j["para"]):
        e["para"] = quem(j["para"])["nome"]
    # o personagem só sai do servidor quando o contador termina
    if f == "joga" and j and j["quem"]:
        e["meu"] = {k: j[k] for k in ("quem", "dica", "pos", "erros", "fora")}
    if f == "joga":
        e["lista"] = [[x["id"], x["pos"], x["fora"], x["erros"]] for x in todos() if x["quem"]]
    if f in ONLINE:
        p, dono = jogo["perg"], quem(jogo["vez"])
        # o personagem de cada um vai para todos, menos para o próprio. Quem não entrou no jogo não vê nenhum
        e["mesa"] = [[x["id"], *([x["quem"], x["dica"]] if j and (x is not j or x["pos"] or x["fora"]) else [None, ""]), x["pos"], x["fora"], presente(x)]
                     for x in sorted(todos(), key=lambda x: jogo["ordem"].index(x["id"]))]
        e.update(vez=jogo["vez"], seguidas=jogo["seguidas"], hist=j["hist"] if j else [], deles=dono["hist"][-4:] if dono else [], resp=j["resp"] if j else None,
                 perg=p and {**p, "votos": p["votos"] if f == "mostra" else []}, falta=round(max(0, jogo["fecha"] - agora())) if jogo["fecha"] else None)
    if f == "resultado":
        e["res"] = [[x["id"], x["quem"], x["pos"], x["erros"], x["ganhou"]] for x in sorted(todos(), key=lambda x: (x["pos"] or 99, x["erros"])) if x["quem"]]
        e["temas"] = OPCOES["tema"][1]
    return e


PAGINA = pagina("Quem Sou Eu?", ["Cada um recebe um personagem diferente do mesmo tema. Você vê o de todo mundo, menos o seu.", "Na sua vez, faça uma pergunta de sim ou não: “Eu sou de desenho?”, “Eu sei voar?”.",
                                  "<b>Cada um na sua casa:</b> escreva a pergunta, e os outros respondem na tela. Se a maioria disser sim, você pergunta de novo, até três vezes seguidas. Quando souber, dê o palpite.",
                                  "<b>Todos no mesmo lugar:</b> quando o contador começar, vire a tela para os colegas <b>sem olhar</b>. Se o palpite errou, um colega toca em <b>ERROU</b>. Se acertou, pode olhar e tocar em <b>VOCÊ ACERTOU</b>.",
                                  "Quem descobre antes ganha mais pontos."],
                "family=Lilita+One&family=Nunito:wght@600;800;900", r'''%%CSS%%''', r'''%%JS%%''').replace(" Vale robô.", "")
