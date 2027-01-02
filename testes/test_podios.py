"""Quem a sala diz que venceu, em cada jogo que vale para o placar. A resposta certa vem das regras do jogo,
e o fim passa pelo fechamento de verdade: o estado é arrumado um passo antes e o próprio jogo termina a partida."""
import os
import sys
import tempfile
import threading
import time
import types
import unittest
from pathlib import Path

os.environ.setdefault("DADOS_VITRINE", os.path.join(tempfile.mkdtemp(prefix="podios_"), "vitrine.db"))
sys.path.insert(0, str(Path(__file__).parents[1]))
import sala_de_jogos as site  # noqa: E402

LEILOES = ("marvel", "multi", "poke", "nba")
CONTAM = [n for n in site.NOVOS if n != "dubla"] + ["quiz", *LEILOES]
SO_GENTE = {"sou"}   # aqui não entra robô
GENTE = ("Ana", "Bia", "Caio", "Duda", "Edu", "Gil")


site.PASTA = tempfile.mkdtemp(prefix="podios_")   # o quiz guarda em arquivo as perguntas que já saíram


class Trava:
    """A trava do jogo, que a mesma thread pode pegar de novo. O fechamento roda com ela presa, como no site."""

    def __init__(self, de_verdade):
        self.de_verdade, self.dono, self.vezes = de_verdade, None, 0

    def __enter__(self):
        if self.dono != threading.get_ident():
            self.de_verdade.acquire()
            self.dono = threading.get_ident()
        self.vezes += 1

    def __exit__(self, *a):
        self.vezes -= 1
        if not self.vezes:
            self.dono = None
            self.de_verdade.release()


class Mesa:
    """Uma sala com um jogo aberto e a turma dentro dele, entrando pela mesma porta que o site usa."""

    def __init__(self, jogo, pessoas=3, robos=0, sala=None):
        self.nome, self.sala = jogo, sala or site.Sala("PODIO")
        if self.sala.ativo != jogo:
            with self.sala.trava:
                self.sala.escolhe(jogo, True)
        self.m, self.senhas = self.sala.abertos[jogo], {}
        self.trava = Trava(self.m.trava)
        for n in GENTE[:pessoas]:
            self.senhas[n] = self.pede("entrar", nome=n)["senha"]
        for k in range(robos):
            if jogo == "quiz":   # o quiz só tem robô para quem joga sozinho: entra como em Sala.poe_robos
                self.m.jogadores[f"robo{k}"] = {"id": f"r{k}", "nome": f"Robô {k}", "pontos": 0, "acertos": 0, "robo": True, "sabe": .8}
            else:
                self.manda(acao="robo")

    def pede(self, rota, manda=False, **d):
        pedido = self.m.Atendente.__new__(self.m.Atendente)
        pedido.path, pedido.manda, pedido.headers, pedido.sala = "/api/" + rota, manda, {}, self.sala
        pedido.client_address, pedido.server = ("127.0.0.1", 1), types.SimpleNamespace(server_port=1)
        with self.trava:
            resposta, codigo = pedido.trata(d)
        if codigo != 200:
            raise AssertionError((rota, d, resposta))
        return resposta

    def manda(self, **d):
        r = self.pede("sala" if self.nome in LEILOES else "host", True, **d)
        if r.get("recado"):
            raise AssertionError(r["recado"])

    def j(self, nome):
        return next(j for j in self.m.jogadores.values() if j["nome"] == nome)

    def robos(self):
        return [j["nome"] for j in self.m.jogadores.values() if j.get("robo")]

    def noite(self):
        return self.sala.estado(None, True)["noite"]

    def vence_prazo(self, fase=None):
        """O tempo desta fase acabou: quem segue adiante é o relógio do jogo."""
        g = self.m.jogo
        if fase:
            g["fase"] = fase
        g.update(ate=self.m.time.monotonic() - 1, pausado=0)
        self.m.anda()

    def joga(self, grupos, **op):
        """Termina uma partida em que `grupos` é a ordem certa, do primeiro ao último, com os empatados juntos."""
        with self.trava:
            if self.m.jogo["fase"] == "fim":
                self.manda(acao="sala")
            FIM[self.nome](self, [[self.j(n) for n in g] for g in grupos], op)
            if self.m.jogo["fase"] != "fim":
                raise AssertionError(f"{self.nome} parou em {self.m.jogo['fase']}")
        return self.noite()


# ---------- Como cada jogo termina ----------
def em_fila(grupos):
    return [j for g in grupos for j in g]


def reparte(grupos, campo, vezes=100):
    """Quanto mais na frente, maior o número. Empatados ficam iguais."""
    for k, g in enumerate(grupos):
        for j in g:
            j[campo] = (len(grupos) - k) * vezes


def fim_sou(x, grupos, op):
    x.manda(acao="comecar", modo="online", tema="herois")
    x.manda(acao="fecha")
    reparte(grupos, "pontos")
    x.manda(acao="placar")


def fim_turma(x, grupos, op):
    x.manda(acao="comecar", rodadas=8)
    reparte(grupos, "pontos")
    x.m.jogo["rodada"] = 8
    x.vence_prazo("resultado")


def fim_ilha(x, grupos, op):
    """Só um entra no barco. Dos outros, vai mais longe quem caiu depois."""
    x.manda(acao="comecar")
    fila = em_fila(grupos)
    for k, j in enumerate(fila):
        j["saiu"] = len(fila) - k if k else None
    x.m.jogo["ordem"] = [j["id"] for j in fila[1:]]
    x.vence_prazo("noite")


def fim_magnata(x, grupos, op):
    x.manda(acao="comecar", meses=6)
    reparte(grupos, "caixa")
    x.m.jogo["mes"] = 6
    x.vence_prazo("balanco")


def fim_torneio(x, grupos, op):
    """O campeão é quem ganha a final, mesmo que outra pessoa tenha liderado a liga."""
    x.manda(acao="comecar", rodadas=2)
    fila, g = em_fila(grupos), x.m.jogo
    for k, j in enumerate(fila):
        j.update(f=x.m.ao_acaso(), v=9 - k if k else 0, saldo=0)
    a, b = fila[1]["id"], fila[0]["id"]
    g.update(etapa="final", chave=[], lutas=[{"id": 1, "a": a, "b": b, "tipo": "final", "estado": "luta", "venceu": None, "ate": 0,
                                              "vida": {a: 10, b: 50}, "max": {a: 100, b: 100}}])
    g.update(fase="luta", ate=x.m.time.monotonic() - 1)
    x.m.avanca()


def fim_tecnico(x, grupos, op):
    x.manda(acao="comecar", rodadas=2)
    fila, g = em_fila(grupos), x.m.jogo
    for k, j in enumerate(fila):
        j.update(clube=list(x.m.CLUBES)[k], pontos=30 - k if k else 0)
    a, b = fila[1]["id"], fila[0]["id"]
    p = {"id": 1, "a": a, "b": b, "g": {a: 1, b: 1 if op.get("penaltis") else 2}, "estado": "fim", "ate": 0}
    if op.get("penaltis"):
        p["pen"] = {a: 3, b: 4}
    g.update(etapa="final", partidas=[p], fase="jogo")
    x.m.avanca()


def fim_craque(x, grupos, op):
    x.manda(acao="comecar")
    for k, g in enumerate(grupos):
        for j in g:
            c = j["c"] = x.m.carreira({"pos": "Meia", "estilo": "Completo", "pais": "Brasil", "num": 10, "visual": [0, 0, 0]})
            c.update(clube=list(x.m.CLUBES)[0], at=[60] * 6, premios=[])
            c["car"]["g"] = (len(grupos) - k) * 100
    x.manda(acao="encerrar")


def fim_ultima(x, grupos, op):
    x.manda(acao="comecar", rodadas=1, modo="duplas" if op.get("duplas") else "tranquilo")
    reparte(grupos, "pontos", 10)
    reparte(grupos, "vitorias", 1)
    for campo in ("pontos", "vitorias"):
        for n, v in op.get(campo, {}).items():
            x.j(n)[campo] = v
    x.vence_prazo("placar")


def senta(x, a, b):
    """Dois lados sentados alternados na mesa."""
    x.m.jogo["ordem"] = [j["id"] for par in zip(a, b) for j in par]


def fim_truco(x, grupos, op):
    """Vence o time que fez 12, não importa quem ganhou mais mãos dentro dele."""
    q, v = op.get("quedas", 1), op.get("lado", 0)
    x.manda(acao="comecar", quedas=q)
    a, b = grupos
    senta(x, *((b, a) if v else (a, b)))
    b[0]["feitas"] = 20
    placar = [11, 11]
    placar[v] = 12
    x.m.jogo.update(placar=placar, quedas=[q - 1] * 2)
    x.vence_prazo("placar")
    x.vence_prazo()


def fim_poquer(x, grupos, op):
    torneio = op.get("torneio")
    x.manda(acao="comecar", partida=0 if torneio else 10, fichas=1000)
    g = x.m.jogo
    if torneio:   # até sobrar um: quem caiu por último ficou na frente
        fila = em_fila(grupos)
        for k, j in enumerate(fila):
            j.update(fichas=0 if k else 1000 * len(fila), saiu=len(fila) - k if k else 0)
        g["caiu"] = [j["id"] for j in reversed(fila[1:])]
    else:         # por mãos: vale o saldo, e as fichas compradas de novo são descontadas
        reparte(grupos, "fichas", 500)
        for n in op.get("comprou", ()):
            x.j(n).update(fichas=x.j(n)["fichas"] + 2000, recompras=2)
        g["mao"] = 10
    x.vence_prazo("mostra")
    x.vence_prazo()


def fim_domino(x, grupos, op):
    x.manda(acao="comecar", conta="p50", duplas="sim" if op.get("duplas") else "nao")
    g = x.m.jogo
    if op.get("duplas"):
        senta(x, *grupos)
        g["placar"] = [55, 10]
        grupos[1][0]["batidas"], grupos[0][0]["batidas"] = 9, 5
    else:
        fila = em_fila(grupos)
        g["ordem"] = [j["id"] for j in fila]
        g["placar"] = [40 - 10 * k if k else 55 for k, y in enumerate(grupos) for _ in y]
        fila[0]["batidas"] = 1
        for n, v in op.get("batidas", {}).items():
            x.j(n)["batidas"] = v
    x.vence_prazo("placar")
    x.vence_prazo()


def fim_ludo(x, grupos, op):
    x.manda(acao="comecar", peoes=2, modo="normal")
    for k, g in enumerate(grupos):
        for j in g:
            j.update(pe=[x.m.FIM, 30 - k * 5] if k else [x.m.FIM] * 2, comidos=k * 3)
    x.vence_prazo("acabou")


def fim_naval(x, grupos, op):
    x.manda(acao="comecar")
    fila = em_fila(grupos)
    for k, j in enumerate(fila):
        j.update(caiu=len(fila) - k if k else 0, acertos=k * 10, tirou=k * 10, afundados=list(range(len(j["navios"]))) if k else [0])
    x.m.jogo["vivos"] = [fila[0]["id"]]
    x.vence_prazo("acabou")


def fim_cara(x, grupos, op):
    x.manda(acao="comecar", rodadas=3)
    reparte(grupos, "achou", 1)
    for j in em_fila(grupos):
        j["sobra"] = 10
    for n, v in op.get("sobra", {}).items():    # mesmo número de caras descobertas
        x.j(n).update(achou=2, sobra=v)
    x.m.jogo["rodada"] = 3
    x.vence_prazo("placar")


def fim_aluguel(x, grupos, op):
    x.manda(acao="comecar", fim="12")
    reparte(grupos, "cash", 1000)
    for k, n in enumerate(op.get("faliram", ()), 1):   # na ordem em que faliram
        x.j(n).update(faliu=k, cash=0)
    x.vence_prazo("acabou")


def fim_mes(x, grupos, op):
    """Dívida desconta: quem ficou atrás tem mais dinheiro na mão, todo emprestado."""
    x.manda(acao="comecar", meses=1)
    for k, g in enumerate(grupos):
        for j in g:
            j.update(cash=(len(grupos) - k) * 1000 + 5000 * k, divida=5000 * k, contas=[], coisas=[], poupa=0, saiu=1)
    x.vence_prazo("acabou")


def fim_conquista(x, grupos, op):
    """Vence quem cumpriu o objetivo, mesmo com menos terras."""
    x.manda(acao="comecar", mapa="mundo", fim="obj")
    fila, t = em_fila(grupos), x.m.jogo["terra"]
    ks = list(t)
    for k in ks:
        t[k] = ["neutro", 1]
    for n, j in enumerate(fila):
        for _ in range(16 - 4 * n if n else 2):
            t[ks.pop()] = [j["id"], 1]
    x.m.venceu(fila[0])
    x.vence_prazo()


def fim_casarao(x, grupos, op):
    """Vence quem resolve o caso. Quem acusou errado fica atrás de quem ainda jogava."""
    x.manda(acao="comecar")
    fila = em_fila(grupos)
    for j in fila[2:]:
        j["fora"] = 1
    fila[0]["ganhou"] = True
    x.m.termina()
    x.vence_prazo()


def fim_bar(x, grupos, op):
    """O último de pé vence. Quem cai na mesma rodada empata, e pode cair todo mundo junto."""
    x.manda(acao="comecar")
    g, sobrou = x.m.jogo, not op.get("ninguem")
    g["quedas"] = []
    for k, y in reversed(list(enumerate(grupos))):
        for j in y:
            j.update(vivo=sobrou and not k, caiu=0 if sobrou and not k else len(grupos) - k)
            if not j["vivo"]:
                g["quedas"].append(j["id"])
    x.vence_prazo("passa")


def fim_quiz(x, grupos, op):
    x.manda(acao="comecar", qtd=1, nivel=0, tempo=20)
    reparte(grupos, "pontos", 0 if op.get("zero") else 100)
    x.manda(acao="revelar")
    x.manda(acao="proxima")


def fim_leilao(x, grupos, op):
    """Por pontos, vale a tabela: vitórias, depois quantos derrubou, depois a força. No mata-mata, quem ganha a final."""
    m, fila, mata = x.m, em_fila(grupos), op.get("mata")
    x.manda(acao="comecar", dinheiro=50, tempo=10, formato="mata" if mata else "pontos", universos=list(getattr(m, "UNIVERSOS", ())))
    for j in fila:
        j["time"] = [{"p": p, "preco": 1} for p in range(m.VAGAS)]
    x.manda(acao="completar")
    lugar, molde, cs = {j["id"]: k for k, g in enumerate(grupos) for j in g}, m.jogo["confrontos"][0], []

    def confronto(ganha, perde, **mais):
        cs.append({**molde, "a": perde, "b": ganha, "ganhou": 1, "placar": [0, 5], **mais})
    ids = [j["id"] for j in fila]
    for i, a in enumerate(ids):
        for b in ids[i + 1:]:
            if lugar[a] != lugar[b]:    # empatados têm a mesma campanha contra o resto
                confronto(*((b, a) if mata else (a, b)))   # no mata-mata, a tabela diz o contrário da final
    m.jogo["campeao"] = fila[0]["nome"]
    if mata:
        if len(ids) > 3:
            confronto(ids[0], ids[2], fase="Semifinal")
            confronto(ids[1], ids[3], fase="Semifinal")
        confronto(ids[0], ids[1], fase="Final")
    m.jogo.update(confrontos=cs, fase="batalha", inicio=m.time.monotonic())
    x.manda(acao="resultado")


def fim_poke(x, grupos, op):
    x.manda(acao="comecar", dinheiro=50, tempo=10, geracoes=[1], formato="mata" if op.get("mata") else "todos", escolha=15)
    g, fila = x.m.jogo, [j["id"] for j in em_fila(grupos)]
    for j in em_fila(grupos):
        j["time"] = [{"p": p, "preco": 1} for p in g["fila"][:x.m.VAGAS]]
    x.manda(acao="completar")
    lugar = {j["id"]: k for k, y in enumerate(grupos) for j in y}
    lutas = [("", a, b) for i, a in enumerate(fila) for b in fila[i + 1:] if lugar[a] != lugar[b]]
    if op.get("mata"):
        lutas = [("Semifinal", fila[0], fila[2]), ("Semifinal", fila[1], fila[3])] if len(fila) > 3 else [("Semifinal", fila[1], fila[2])]
        lutas.append(("Final", fila[0], fila[1]))
    g["historico"] = [{"etapa": e, "a": b, "b": a, "vence": 1, "placar": [0, 1]} for e, a, b in lutas]
    g.update(fase="batalha", batalhas=[], partidas=[{"etapa": "", "quem": [], "bt": {"livre": 0}}])
    x.m.anda()


def fim_nba(x, grupos, op):
    """O campeão sai das Finals, e não da tabela da temporada. Com op cpu, quem ganha é um time sorteado, sem dono."""
    x.manda(acao="comecar", dinheiro=50, tempo=10, modo="All-Time", times=8 if op.get("cpu") else 0)
    x.manda(acao="completar")
    x.manda(acao="lutar")
    x.m.anda()
    g, m = x.m.jogo, x.m
    while g["k"] < len(g["rodadas"]):
        m.joga_rodada()
    m.fecha_temporada()
    fila = [next(t for t in g["times"] if t["dono"] == j["id"]) for j in em_fila(grupos)]
    for k, t in enumerate(fila):   # na temporada, o campeão foi o pior da turma
        t.update(v=60 - k if k else 10, d=22 + k if k else 72)
    a, b = fila[1], fila[0]
    if op.get("cpu"):
        a, b = fila[0], next(t for t in g["times"] if not t["dono"])
    finais = {"nome": "Finals", "importante": True, "atual": 1,
              "series": [{"a": a, "b": b, "conf": 0, "jogos": [[90, 100]] * 4, "vence": 1, "mostra": 4, "nome": "Finals"}]}
    g.update(etapa=finais, chaves=[finais], fase="playoffs", proximo=0)
    m.anda()


FIM = {n: globals()["fim_" + n] for n in CONTAM if "fim_" + n in globals()}
FIM["marvel"] = FIM["multi"] = fim_leilao
# Nestes, sempre existe um único campeão (ou um único time). Nos outros, dá para empatar em primeiro
SO_UM = {"ilha", "torneio", "tecnico", "truco", "domino", "ludo", "naval", "conquista", "casarao", "bar", "nba"}
SEM_EMPATE = SO_UM - {"domino", "ludo", "bar"}


def lugares_de(ultimo):
    """A classificação só entre as pessoas, refeita a partir do que a sala disse."""
    brutos = {x["nome"]: x["lugar"] for x in ultimo["lugares"]}
    return {n: 1 + sum(v < l for v in brutos.values()) for n, l in brutos.items()}


class TestePodios(unittest.TestCase):
    def confere(self, noite, jogo, vencedores, lugares=None):
        u = noite["ultimo"]
        self.assertIsNotNone(u, "a sala não soube que a partida acabou")
        self.assertEqual(u["jogo"], jogo)
        self.assertEqual(sorted(u["vencedores"]), sorted(vencedores))
        if lugares:
            self.assertEqual(lugares_de(u), lugares)

    def hoje(self, noite):
        return {x["nome"]: x["vitorias"] for x in noite["hoje"] if x["vitorias"]}

    def turma(self, jogo):
        return 4 if jogo == "truco" else 3

    def simples(self, jogo):
        """Os grupos e a resposta certa de uma partida comum."""
        if jogo == "truco":
            return [["Caio", "Ana"], ["Bia", "Duda"]], ["Caio", "Ana"], {"Ana": 1, "Caio": 1, "Bia": 3, "Duda": 3}
        return [["Bia"], ["Caio"], ["Ana"]], ["Bia"], {"Bia": 1, "Caio": 2, "Ana": 3}

    def test_lista_dos_que_contam(self):
        contam = site.Sala("PODIO").estado(None, True)["noite"]["contam"]
        self.assertEqual(sorted(contam), sorted(CONTAM))
        self.assertEqual(sorted(FIM), sorted(CONTAM))

    def test_vitoria_simples(self):
        for jogo in CONTAM:
            with self.subTest(jogo):
                grupos, v, lugares = self.simples(jogo)
                n = Mesa(jogo, self.turma(jogo)).joga(grupos)
                self.confere(n, jogo, v, lugares)
                self.assertEqual(self.hoje(n), {x: 1 for x in v})

    def test_empate_em_primeiro(self):
        for jogo in [j for j in CONTAM if j not in SO_UM]:
            with self.subTest(jogo):
                n = Mesa(jogo).joga([["Caio", "Ana"], ["Bia"]])
                self.confere(n, jogo, ["Ana", "Caio"], {"Ana": 1, "Caio": 1, "Bia": 3})
                self.assertEqual(self.hoje(n), {"Ana": 1, "Caio": 1})

    def test_empate_em_segundo(self):
        for jogo in [j for j in CONTAM if j not in SEM_EMPATE]:
            with self.subTest(jogo):
                n = Mesa(jogo).joga([["Caio"], ["Ana", "Bia"]])
                self.confere(n, jogo, ["Caio"], {"Caio": 1, "Ana": 2, "Bia": 2})

    def test_todo_mundo_empatado(self):
        for jogo in [j for j in CONTAM if j not in SO_UM and j not in ("marvel", "multi")]:   # sem luta nenhuma, esses dois não teriam tela de batalha
            with self.subTest(jogo):
                n = Mesa(jogo).joga([["Ana", "Bia", "Caio"]])
                self.confere(n, jogo, [], {"Ana": 1, "Bia": 1, "Caio": 1})
                self.assertEqual(self.hoje(n), {})

    def test_robo_em_primeiro(self):
        for jogo in [j for j in CONTAM if j not in SO_GENTE]:
            with self.subTest(jogo):
                x = Mesa(jogo, 2, 2)
                r = x.robos()
                if jogo == "truco":
                    n, lugares = x.joga([r, ["Ana", "Bia"]]), {"Ana": 1, "Bia": 1}
                else:
                    n, lugares = x.joga([[r[0]], ["Bia"], ["Ana"], [r[1]]]), {"Bia": 1, "Ana": 2}
                self.confere(n, jogo, [], lugares)
                self.assertEqual(self.hoje(n), {})

    def test_robo_no_meio_nao_entra_na_lista(self):
        for jogo in [j for j in CONTAM if j not in ("truco", *SO_GENTE)]:
            with self.subTest(jogo):
                x = Mesa(jogo, 2, 2)
                r = x.robos()
                n = x.joga([["Ana"], [r[0]], ["Bia"], [r[1]]])
                self.confere(n, jogo, ["Ana"], {"Ana": 1, "Bia": 2})
                self.assertEqual(self.hoje(n), {"Ana": 1})

    def test_uma_pessoa_so_nao_conta(self):
        for jogo in [j for j in CONTAM if j not in SO_GENTE]:
            with self.subTest(jogo):
                x = Mesa(jogo, 1, 3)
                r = x.robos()
                n = x.joga([["Ana", r[0]], r[1:]] if jogo == "truco" else [["Ana"], *[[y] for y in r]])
                self.assertEqual(self.hoje(n), {})
                self.assertIsNone(n["ultimo"])

    def test_sozinho_nao_tem_noite(self):
        self.assertNotIn("noite", site.Sala("PODIO", True).estado(None, True))

    def test_conta_uma_vez_e_de_novo_na_revanche(self):
        for jogo in CONTAM:
            with self.subTest(jogo):
                grupos, v, _ = self.simples(jogo)
                x = Mesa(jogo, self.turma(jogo))
                um = x.joga(grupos)["ultimo"]["n"]
                for _ in range(3):
                    if jogo != "quiz":
                        with x.trava:
                            x.m.anda()
                    x.manda(acao="encerrar")
                    x.pede("estado", senha=x.senhas["Ana"])
                time.sleep(.25)   # o relógio de verdade do jogo também passa por aqui
                self.assertEqual((x.noite()["ultimo"]["n"], self.hoje(x.noite())), (um, {y: 1 for y in v}))
                n = x.joga(grupos)
                self.assertGreater(n["ultimo"]["n"], um)
                self.assertEqual(self.hoje(n), {y: 2 for y in v})

    def test_partida_acabada_nao_conta_de_novo_ao_abrir_o_save(self):
        for jogo in CONTAM:
            with self.subTest(jogo):
                grupos, v, _ = self.simples(jogo)
                x = Mesa(jogo, self.turma(jogo))
                x.joga(grupos)
                outra = site.Sala("PODIO")
                outra.abre_save(site.le_save(x.sala.faz_save()["save"])[1])
                with outra.trava:
                    outra.escolhe(jogo)
                if jogo != "quiz":
                    with outra.abertos[jogo].trava:
                        outra.abertos[jogo].anda()
                time.sleep(.25)
                self.assertEqual(self.hoje(outra.estado(None, True)["noite"]), {y: 1 for y in v})

    def test_truco_de_dois_de_quatro_e_de_seis(self):
        for quantos in (2, 4, 6):
            for quedas in (1, 2):
                for lado in (0, 1):
                    with self.subTest(quantos=quantos, quedas=quedas, lado=lado):
                        a, b = list(GENTE[:quantos:2]), list(GENTE[1:quantos:2])
                        n = Mesa("truco", quantos).joga([a, b], quedas=quedas, lado=lado)
                        self.confere(n, "truco", a, {**dict.fromkeys(a, 1), **dict.fromkeys(b, 1 + len(a))})

    def test_truco_com_robo_de_dupla(self):
        x = Mesa("truco", 2, 2)
        r = x.robos()
        self.confere(x.joga([["Bia", r[0]], ["Ana", r[1]]]), "truco", ["Bia"], {"Bia": 1, "Ana": 2})
        x = Mesa("truco", 3, 1)
        self.confere(x.joga([["Bia", "Caio"], ["Ana", x.robos()[0]]]), "truco", ["Bia", "Caio"], {"Bia": 1, "Caio": 1, "Ana": 3})

    def test_domino_em_duplas(self):
        self.confere(Mesa("domino", 4).joga([["Duda", "Bia"], ["Ana", "Caio"]], duplas=True), "domino", ["Bia", "Duda"],
                     {"Bia": 1, "Duda": 1, "Ana": 3, "Caio": 3})

    def test_domino_de_quatro_cada_um_por_si(self):
        self.confere(Mesa("domino", 4).joga([["Duda"], ["Bia"], ["Ana"], ["Caio"]]), "domino", ["Duda"], {"Duda": 1, "Bia": 2, "Ana": 3, "Caio": 4})

    def test_domino_com_os_mesmos_pontos_segue_o_podio_do_jogo(self):
        n = Mesa("domino").joga([["Ana"], ["Bia", "Caio"]], batidas={"Caio": 3, "Bia": 1})   # o jogo põe na frente quem bateu mais vezes
        self.confere(n, "domino", ["Ana"], {"Ana": 1, "Caio": 2, "Bia": 3})

    def test_dupla_de_gente_contra_robos(self):
        for jogo in ("truco", "domino"):
            with self.subTest(jogo):     # as duas pessoas estão em primeiro, mas ganharam dos robôs como dupla
                x = Mesa(jogo, 2, 2)
                n = x.joga([["Ana", "Bia"], x.robos()], **({"duplas": True} if jogo == "domino" else {}))
                self.confere(n, jogo, ["Ana", "Bia"], {"Ana": 1, "Bia": 1})

    def test_ultima_carta_em_duplas(self):
        n = Mesa("ultima", 4).joga([["Ana", "Caio"], ["Bia", "Duda"]], duplas=True)
        self.confere(n, "ultima", ["Ana", "Caio"], {"Ana": 1, "Caio": 1, "Bia": 3, "Duda": 3})

    def test_ultima_carta_desempata_pelas_rodadas_vencidas(self):
        n = Mesa("ultima").joga([["Ana"], ["Bia"], ["Caio"]], pontos={"Ana": 20, "Bia": 20, "Caio": 5}, vitorias={"Ana": 1, "Bia": 2, "Caio": 0})
        self.confere(n, "ultima", ["Bia"], {"Bia": 1, "Ana": 2, "Caio": 3})

    def test_poquer_ate_sobrar_um(self):
        n = Mesa("poquer", 4).joga([["Caio"], ["Ana"], ["Duda"], ["Bia"]], torneio=True)
        self.confere(n, "poquer", ["Caio"], {"Caio": 1, "Ana": 2, "Duda": 3, "Bia": 4})

    def test_poquer_desconta_o_que_comprou(self):
        n = Mesa("poquer").joga([["Ana"], ["Bia"], ["Caio"]], comprou=["Caio"])   # o Caio tem mais fichas na mesa, e saldo menor
        self.confere(n, "poquer", ["Ana"], {"Ana": 1, "Bia": 2, "Caio": 3})

    def test_bar_sem_ninguem_de_pe(self):
        n = Mesa("bar").joga([["Ana", "Bia"], ["Caio"]], ninguem=True)
        self.confere(n, "bar", [], {"Ana": 1, "Bia": 1, "Caio": 3})
        self.assertEqual(self.hoje(n), {})

    def test_aluguel_quem_faliu_depois_fica_na_frente(self):
        n = Mesa("aluguel", 4).joga([["Duda"], ["Ana"], ["Caio"], ["Bia"]], faliram=["Bia", "Caio", "Ana"])
        self.confere(n, "aluguel", ["Duda"], {"Duda": 1, "Ana": 2, "Caio": 3, "Bia": 4})

    def test_cara_desempata_por_quem_tinha_menos_caras(self):
        n = Mesa("cara").joga([["Ana"], ["Bia"], ["Caio"]], sobra={"Ana": 9, "Bia": 3, "Caio": 9})
        self.confere(n, "cara", ["Bia"], {"Bia": 1, "Ana": 2, "Caio": 2})

    def test_tecnico_nos_penaltis(self):
        n = Mesa("tecnico", 4).joga([["Ana"], ["Duda"], ["Bia"], ["Caio"]], penaltis=True)
        self.confere(n, "tecnico", ["Ana"], {"Ana": 1, "Duda": 2, "Bia": 3, "Caio": 4})

    def test_leilao_mata_mata_vale_a_final(self):
        for jogo in ("marvel", "multi", "poke"):
            for quantos in (3, 4):
                with self.subTest(jogo, quantos=quantos):
                    n = Mesa(jogo, quantos).joga([[n] for n in ("Bia", "Ana", "Caio", "Duda")[:quantos]], mata=True)
                    self.confere(n, jogo, ["Bia"])
                    lugares = lugares_de(n["ultimo"])
                    self.assertEqual((lugares["Bia"], lugares["Ana"]), (1, 2))   # quem perdeu a final é o vice

    def test_nba_com_time_sem_dono_campeao(self):
        n = Mesa("nba", 2).joga([["Ana"], ["Bia"]], cpu=True)
        self.confere(n, "nba", [])
        self.assertEqual(self.hoje(n), {})

    def test_quiz_ninguem_acertou(self):
        n = Mesa("quiz").joga([["Ana"], ["Bia"], ["Caio"]], zero=True)
        self.assertEqual(self.hoje(n), {})

    def test_quem_foi_tirado_no_meio_nao_aparece(self):
        for quantos, v in ((3, {"Bia": 1}), (2, {})):     # de duas pessoas, sobrou uma: não conta
            with self.subTest(quantos=quantos):
                x = Mesa("quiz", quantos)
                with x.trava:
                    x.manda(acao="comecar", qtd=1, nivel=0, tempo=20)
                    x.j("Ana")["pontos"], x.j("Bia")["pontos"] = 900, 500
                    x.manda(acao="tirar", id=x.j("Ana")["id"])
                    x.manda(acao="encerrar")
                n = x.noite()
                self.assertEqual(self.hoje(n), v)
                if n["ultimo"]:
                    self.assertNotIn("Ana", lugares_de(n["ultimo"]))

    def test_quem_fechou_a_tela_continua_na_classificacao(self):
        for jogo in ("ludo", "aluguel", "turma", "poke"):
            with self.subTest(jogo):
                x = Mesa(jogo)
                x.m.vistos[x.senhas["Bia"]] = time.monotonic() - 300
                self.confere(x.joga([["Ana"], ["Bia"], ["Caio"]]), jogo, ["Ana"], {"Ana": 1, "Bia": 2, "Caio": 3})

    def test_largar_a_partida_no_meio_nao_conta(self):
        op = {"marvel": dict(dinheiro=50, tempo=10, formato="mata"), "multi": dict(dinheiro=50, tempo=10, formato="mata", universos=["Marvel"]), "quiz": dict(qtd=3, nivel=0, tempo=20),
              "poke": dict(dinheiro=50, tempo=10, geracoes=[1], formato="mata", escolha=15), "nba": dict(dinheiro=50, tempo=10, modo="All-Time", times=0)}
        for jogo in CONTAM:
            with self.subTest(jogo):
                x = Mesa(jogo, self.turma(jogo))
                x.manda(acao="comecar", **op.get(jogo, {}))
                with x.sala.trava:
                    x.sala.escolhe(None)
                self.assertIsNone(x.noite()["ultimo"])

    def test_campeonato_de_tres_jogos(self):
        sala, soma = site.Sala("PODIO"), {}
        r, codigo = sala.trata("campeonato", {"jogos": ["ludo", "quiz", "truco"]}, True)
        self.assertEqual(codigo, 200, r)
        rodadas = (("ludo", 3, 1, lambda r: [r, ["Bia"], ["Ana"], ["Caio"]], {"Bia": 5, "Ana": 3, "Caio": 2}),        # robô em primeiro: os pontos vão pela ordem das pessoas
                   ("quiz", 4, 0, lambda r: [["Ana", "Bia"], ["Duda"], ["Caio"]], {"Ana": 5, "Bia": 5, "Duda": 2, "Caio": 1}),   # lugares 1, 1, 3 e 4
                   ("truco", 4, 0, lambda r: [["Caio", "Duda"], ["Ana", "Bia"]], {"Caio": 5, "Duda": 5, "Ana": 2, "Bia": 2}))    # lugares 1, 1, 3 e 3
        for k, (jogo, gente, robos, grupos, pontos) in enumerate(rodadas):
            c = sala.estado(None, True)["noite"]["campeonato"]
            self.assertEqual((c["feitos"], c["proximo"], c["acabou"]), (k, jogo, False))
            self.assertEqual(sala.trata("proximo", {}, True)[1], 200)
            self.assertEqual(sala.ativo, jogo)
            x = Mesa(jogo, gente, robos, sala)
            c = x.joga(grupos(x.robos()))["campeonato"]
            self.assertEqual({y["nome"]: y["pontos"] for y in c["rodadas"][k]["lugares"]}, pontos)
            for n, v in pontos.items():
                soma[n] = soma.get(n, 0) + v
            self.assertEqual({y["nome"]: y["pontos"] for y in c["tabela"]}, soma)
            if k == 0:     # a revanche vale para o dia, e não para o campeonato
                n = x.joga([["Caio"], ["Ana"], ["Bia"], x.robos()])
                c = n["campeonato"]
                self.assertEqual(self.hoje(n), {"Caio": 1})
                self.assertEqual(c["feitos"], 1)
                self.assertEqual({y["nome"]: y["pontos"] for y in c["tabela"]}, soma)
        self.assertEqual((c["feitos"], c["proximo"], c["acabou"]), (3, None, True))
        self.assertEqual({y["nome"]: (y["pontos"], y["lugar"]) for y in c["tabela"]}, {"Bia": (12, 1), "Ana": (10, 2), "Caio": (8, 3), "Duda": (7, 4)})


if __name__ == "__main__":
    unittest.main()
