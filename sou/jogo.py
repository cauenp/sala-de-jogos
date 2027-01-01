# Quem Sou Eu?: todo mundo no mesmo lugar, cada um com o seu celular virado para os outros. O personagem é do mesmo tema, mas diferente para cada um.
MINIMO, MAXIMO = 2, 14
TEMAS = {}   # chave -> [nome, [[personagem, dica], ...]]
for _l in r"""%%TEMAS%%""".strip().splitlines():
    _k, _n, _t = _l.split("|")
    TEMAS[_k] = [_n, [x.split(":") for x in _t.split(";")]]
OPCOES = {"tema": ("Tema", [(k, v[0]) for k, v in TEMAS.items()] + [("sorteio", "Sortear um tema"), ("turma", "A turma escreve os personagens")], "herois"),
          "virar": ("Tempo para virar a tela", [(3, "3 segundos"), (5, "5 segundos"), (8, "8 segundos"), (12, "12 segundos")], 5),
          "tempo": ("Duração da rodada", [(0, "Sem limite"), (5, "5 minutos"), (10, "10 minutos"), (15, "15 minutos")], 0)}
RESPOSTAS = ("escreve",)
ENTRA_NO_MEIO = True
LONGE = 6 * 3600
USADOS = set()


def entra_robo():
    """Aqui não tem robô: todo mundo precisa estar no mesmo lugar."""


def novo(j):
    j.update(quem=None, dica="", pos=0, erros=0, fora=False, para=None, ganhou=0)
    if jogo["fase"] in ("vira", "joga"):   # chegou no meio: recebe um personagem na hora
        sorteia([j])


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


def comeca(tema=None):
    tema = tema or jogo["opcoes"]["tema"]
    jogo["opcoes"]["tema"] = tema
    if tema == "sorteio":
        tema = random.choice(list(TEMAS))
    jogo.update(tema=tema, rodada=jogo.get("rodada", 0) + 1, acabando=False)
    gente = todos()
    for j in gente:
        j.update(quem=None, dica="", pos=0, erros=0, fora=False, para=None, ganhou=0)
    if tema == "turma":
        roda = random.sample(gente, len(gente))
        for a, b in zip(roda, roda[1:] + roda[:1]):
            a["para"] = b["id"]
        fase("escreve", 75)
    else:
        sorteia(gente)
        fase("vira", jogo["opcoes"]["virar"])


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
        fase("vira", jogo["opcoes"]["virar"])
    elif f == "vira":
        fase("joga", jogo["opcoes"]["tempo"] * 60 or LONGE)
    elif f == "joga":
        n = len([j for j in todos() if j["quem"]])
        for j in todos():
            j["ganhou"] = max(1, n - j["pos"]) if j["pos"] else 0
            j["pontos"] += j["ganhou"]
        fase("resultado", LONGE)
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
    return ""


def robo_age(j):
    j["feito"] = True


def ve(j):
    f = jogo["fase"]
    e = {"rodada": jogo.get("rodada", 1), "tema": "Escrito pela turma" if jogo.get("tema") == "turma" else TEMAS.get(jogo.get("tema"), ["?"])[0], "qual": jogo["opcoes"]["tema"],
         "virar": jogo["opcoes"]["virar"], "limite": bool(jogo["opcoes"]["tempo"]), "acabando": bool(jogo.get("acabando"))}
    if f == "fim":
        return e
    if f == "escreve" and j and quem(j["para"]):
        e["para"] = quem(j["para"])["nome"]
    # o personagem só sai do servidor quando o contador termina
    if f == "joga" and j and j["quem"]:
        e["meu"] = {k: j[k] for k in ("quem", "dica", "pos", "erros", "fora")}
    if f == "joga":
        e["lista"] = [[x["id"], x["pos"], x["fora"], x["erros"]] for x in todos() if x["quem"]]
    if f == "resultado":
        e["res"] = [[x["id"], x["quem"], x["pos"], x["erros"], x["ganhou"]] for x in sorted(todos(), key=lambda x: (x["pos"] or 99, x["erros"])) if x["quem"]]
        e["temas"] = OPCOES["tema"][1]
    return e


PAGINA = pagina("Quem Sou Eu?", ["Todo mundo no mesmo lugar, cada um com o seu celular. Quem criou a sala escolhe o tema.", "Quando o contador começar, vire a tela para os colegas <b>sem olhar</b>. Cada um recebe um personagem diferente do mesmo tema.",
                                  "Na sua vez, faça uma pergunta de sim ou não: “Eu sou de desenho?”, “Eu sei voar?”.", "Deu um palpite? Se errou, um colega toca em <b>ERROU</b> e o jogo segue. Se acertou, pode olhar e tocar em <b>VOCÊ ACERTOU</b>.",
                                  "Quem descobre antes ganha mais pontos."],
                "family=Lilita+One&family=Nunito:wght@600;800;900", r'''%%CSS%%''', r'''%%JS%%''').replace(" Vale robô.", "")
