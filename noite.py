"""A noite de jogos de uma sala: placar do dia, campeonato, reações e sorteio. Aqui ficam só as regras, sem rede.

A Noite tem a própria trava e nunca chama nada de fora com ela presa. O aviso de que uma partida acabou chega
com a trava do jogo presa, então ele não pode esperar por mais nenhuma outra.
"""
import random
import threading
import time
from collections import deque
from typing import Callable, NamedTuple

PONTOS = (5, 3, 2)          # 1º, 2º e 3º. Os demais ganham 1
EMOJIS = 8                  # quantos existem na tela: 😂 🔥 👏 😱 😭 😡 🤡 ❤️
VIVE, ESPERA = 10, .5       # segundos que uma reação dura, e entre uma e outra da mesma pessoa
MAX_REACOES = 200           # na sala inteira, enquanto elas vivem
VIRA = 9 * 3600             # o dia vira às 6h de Brasília, que são 9h UTC
MUITOS = 300                # um save não traz mais nomes do que isto


# ---------- Quem ganhou cada jogo ----------
class Regra(NamedTuple):
    """chave(m, j, k): quem tem a mesma chave empata. k é a posição no pódio do jogo (None em quem não usa pódio).
    valeu(m, j): falso quando o primeiro lugar não venceu de verdade.
    time(m, j): o lado de cada um, nos jogos em que a dupla ganha junto."""
    chave: Callable
    valeu: Callable = lambda m, j: True
    time: Callable = lambda m, j: None


def _ilha(m, j, k):  # só um entra no barco, mesmo que outros tenham a mesma vida
    return (3,) if k == 0 else (2, j["vida"]) if j["saiu"] is None else (1, j["saiu"], j["vida"])


def _torneio(m, j, k):
    semi = any(tipo == "semi" and j["id"] in (a, b) for tipo, a, b in m.jogo["chave"])
    return (3 - k,) if k < 2 else (0, semi, j["v"], j["saldo"])


def _tecnico(m, j, k):
    return (3 - k,) if k < 2 else (0, j["pontos"], j["gp"] - j["gc"], j["gp"])


def _poquer(m, j, k):  # quem cai na mesma mão empata
    return m.saldo(j) if m.jogo["opcoes"]["partida"] else (j["fichas"], j["saiu"])


def _domino(m, j, k):
    placar = m.jogo["placar"][m.lado_de(j["id"])]
    return placar if m.em_dupla() else (placar, j["batidas"])


def _ludo(m, j, k):
    chegou = sum(s == m.FIM for s in j["pe"])
    return chegou == len(j["pe"]), sum(max(0, s) for s in j["pe"]) + chegou * 20


def _leilao(m, j, k):
    """No mata-mata, a final decide os dois primeiros, e a tabela decide o resto."""
    c = m.jogo["confrontos"][-1]
    fica = 0
    if c.get("fase") == "Final" and j["id"] in (c["a"], c["b"]):
        fica = 2 if j["id"] == (c["b"] if c["ganhou"] else c["a"]) else 1
    return fica, -next(x["lugar"] for x in m.tabela(len(m.jogo["confrontos"])) if x["id"] == j["id"])


def _nba_campeao(m, j):
    s = m.jogo["chaves"][-1]["series"][0]
    return m.vencedor(s)["dono"] == j["id"]


def _nba(m, j, k):
    """Vale até onde o time foi nos playoffs e, na mesma fase, a campanha."""
    t = next(t for t in m.jogo["times"] if t["dono"] == j["id"])
    foi = max((i for i, e in enumerate(m.jogo["chaves"], 1) for s in e["series"] if t["id"] in (s["a"]["id"], s["b"]["id"])), default=0)
    return _nba_campeao(m, j), foi, t["v"] / max(1, t["jogos"]), t["pf"] - t["pc"]


_pontos = Regra(lambda m, j, k: j["pontos"])
# Os jogos que valem para o placar e o campeonato. Carreira NBA e Dublagem ficam fora: não têm um vencedor
REGRAS = {
    "quiz": _pontos, "sou": _pontos, "turma": _pontos,
    "marvel": Regra(_leilao), "multi": Regra(_leilao),
    "poke": Regra(lambda m, j, k: -next(x["lugar"] for x in m.tabela() if x["id"] == j["id"])),
    "nba": Regra(_nba, _nba_campeao),
    "ilha": Regra(_ilha),
    "magnata": Regra(lambda m, j, k: m.patrimonio(j)),
    "torneio": Regra(_torneio),
    "tecnico": Regra(_tecnico),
    "craque": Regra(lambda m, j, k: m.legado(j["c"]) if j["c"] and j["c"]["clube"] else 0),
    "ultima": Regra(lambda m, j, k: (j["pontos"], j["vitorias"]), time=lambda m, j: m.par(j["id"]) if m.jogo["opcoes"]["modo"] == "duplas" else None),
    "truco": Regra(lambda m, j, k: m.time_de(j["id"]) == m.jogo["campeao"], time=lambda m, j: m.time_de(j["id"])),
    "poquer": Regra(_poquer),
    "domino": Regra(_domino, time=lambda m, j: m.lado_de(j["id"]) if m.em_dupla() else None),
    "ludo": Regra(_ludo),
    "naval": Regra(lambda m, j, k: (j["id"] in m.jogo["vivos"], j["caiu"])),
    "cara": Regra(lambda m, j, k: (j["achou"], -j["sobra"])),
    "aluguel": Regra(lambda m, j, k: (j["faliu"] == 0, j["faliu"], m.fortuna(j))),
    "mes": Regra(lambda m, j, k: m.fortuna(j)),
    "conquista": Regra(lambda m, j, k: (j["ganhou"], j["fora"] == 0, j["fora"], m.forca(j)), lambda m, j: j["ganhou"]),
    "casarao": Regra(lambda m, j, k: (j["ganhou"], j["fora"] == 0, j["pontos"]), lambda m, j: j["ganhou"]),
    "bar": Regra(lambda m, j, k: (j["vivo"], 0 if j["vivo"] else j["caiu"]), lambda m, j: j["vivo"]),
}


def coloca(itens):
    """De [(quem, chave)] já em ordem para [(quem, lugar)]. Empate divide o lugar: 1, 1, 3."""
    r = []
    for i, (x, chave) in enumerate(itens):
        r.append((x, r[-1][1] if i and chave == itens[i - 1][1] else i + 1))
    return r


def apura(nome, m, ordem=None):
    """Lê o fim de uma partida: ([(jogador, lugar)] só com gente, [quem venceu]). None se não vale.
    ordem é o que o jogo mandou para o pódio; quem não usa pódio sai em ordem pela própria chave."""
    regra = REGRAS[nome]
    if ordem is None:
        todos = sorted(((j, regra.chave(m, j, None)) for j in m.jogadores.values()), key=lambda x: x[1], reverse=True)
    else:
        todos = [(j, regra.chave(m, j, k)) for k, (j, _) in enumerate(ordem)]
    gente = [x for x in todos if not x[0].get("robo")]
    if len(gente) < 2:
        return None
    melhor = todos[0][1]
    venceu = [j for j, chave in gente if chave == melhor and regra.valeu(m, j)]
    if len(venceu) == len(gente):  # todo mundo empatado não é vitória, a não ser a dupla que ganhou dos robôs
        lados = {regra.time(m, j) for j in venceu}
        if len(lados) > 1 or None in lados or all(chave == melhor for _, chave in todos):
            venceu = []
    return coloca(gente), venceu


# ---------- A noite ----------
def _nome(x):
    if type(x) is not str or not 0 < len(x) <= 40:
        raise ValueError
    return x


def _inteiro(x, maior=10 ** 6):
    if type(x) is not int or not 0 <= x <= maior:
        raise ValueError
    return x


def _lista(x, maior=MUITOS):
    if type(x) is not list or len(x) > maior:
        raise ValueError
    return x


class Noite:
    def __init__(self, contam, hora=time.time):
        self.contam, self.hora = list(contam), hora
        self.trava = threading.Lock()
        self.n = 0
        self.dia, self.vitorias = self._dia(), {}  # nome em minúsculas -> [nome, quantas]
        self.ultimo = None       # {"n", "jogo", "vencedores", "lugares", "valeu"}
        self.campeonato = None   # {"jogos", "rodadas": [{"jogo", "lugares"}]}
        self.roleta = None       # {"n", "jogos", "jogo", "quando"}
        self.reagiu, self.vivas = {}, deque()  # quem -> quando; (n, quando, nome, emoji)

    def _dia(self):
        return int((self.hora() - VIRA) // 86400)

    def _proximo_n(self):
        """Cresce sempre, mesmo se o site reiniciar e a sala voltar de um save."""
        self.n = max(self.n + 1, int(self.hora() * 1000))
        return self.n

    def _vira(self):
        if self._dia() != self.dia:
            self.dia, self.vitorias = self._dia(), {}

    # ---------- Partidas ----------
    def resultado(self, jogo, lugares, vencedores):
        """Uma partida acabou. lugares: [(nome, lugar)], do primeiro ao último, só com gente."""
        with self.trava:
            self._vira()
            for nome in vencedores:
                self.vitorias[nome.casefold()] = [nome, self.vitorias.get(nome.casefold(), (nome, 0))[1] + 1]
            lugares = [{"nome": nome, "lugar": lugar} for nome, lugar in lugares]
            valeu = self._proximo() == jogo
            if valeu:
                self.campeonato["rodadas"].append({"jogo": jogo, "lugares": lugares})
            self.ultimo = {"n": self._proximo_n(), "jogo": jogo, "vencedores": list(vencedores), "lugares": lugares, "valeu": valeu}

    # ---------- Campeonato ----------
    def _proximo(self):
        c = self.campeonato
        return c["jogos"][len(c["rodadas"])] if c and len(c["rodadas"]) < len(c["jogos"]) else None

    def proximo(self):
        with self.trava:
            return self._proximo()

    def comeca(self, jogos):
        if type(jogos) is not list or not 3 <= len(jogos) <= 5 or not all(type(j) is str and j in self.contam for j in jogos) or len(set(jogos)) < len(jogos):
            return False
        with self.trava:
            self.campeonato = {"jogos": list(jogos), "rodadas": []}
            if self.ultimo:
                self.ultimo["valeu"] = False
        return True

    def encerra(self):
        with self.trava:
            self.campeonato = None
            if self.ultimo:
                self.ultimo["valeu"] = False

    def pula(self):
        """Tira o próximo jogo da lista, sem pontos. Sem nenhum jogo na lista, não há campeonato."""
        with self.trava:
            if not self._proximo():
                return False
            del self.campeonato["jogos"][len(self.campeonato["rodadas"])]
            if not self.campeonato["jogos"]:
                self.campeonato = None
            return True

    def _campeonato(self):
        c = self.campeonato
        if not c:
            return None
        rodadas = [{"jogo": r["jogo"], "lugares": [{**x, "pontos": PONTOS[x["lugar"] - 1] if x["lugar"] <= len(PONTOS) else 1} for x in r["lugares"]]} for r in c["rodadas"]]
        soma = {}
        for r in rodadas:
            for x in r["lugares"]:
                soma[x["nome"].casefold()] = [x["nome"], soma.get(x["nome"].casefold(), (0, 0))[1] + x["pontos"]]
        ordem = sorted(soma.values(), key=lambda x: -x[1])
        return {"jogos": list(c["jogos"]), "feitos": len(rodadas), "proximo": self._proximo(), "acabou": self._proximo() is None,
                "tabela": [{"nome": x[0], "pontos": x[1], "lugar": lugar} for x, lugar in coloca([(x, x[1]) for x in ordem])], "rodadas": rodadas}

    # ---------- Sorteio ----------
    def sorteia(self, jogos):
        with self.trava:
            # Girar de novo não cai no mesmo jogo, se houver outros para cair
            outros = [j for j in jogos if not self.roleta or j != self.roleta["jogo"]] if len(jogos) > 2 else jogos
            self.roleta = {"n": self._proximo_n(), "jogos": list(jogos), "jogo": random.choice(outros), "quando": self.hora()}

    def abriu(self):
        with self.trava:
            self.roleta = None

    # ---------- Reações ----------
    def _limpa(self):
        agora = self.hora()
        while self.vivas and agora - self.vivas[0][1] > VIVE:
            self.vivas.popleft()
        return agora

    def reage(self, quem, nome, emoji):
        """Falso se foi rápido demais."""
        with self.trava:
            agora = self._limpa()
            self.reagiu = {q: t for q, t in self.reagiu.items() if 0 <= agora - t < ESPERA}
            if quem in self.reagiu or len(self.vivas) >= MAX_REACOES:
                return False
            self.reagiu[quem] = agora
            self.vivas.append((self._proximo_n(), agora, nome, emoji))
            return True

    def reacoes(self, desde=None):
        with self.trava:
            self._limpa()
            return {"n": self.n, "novas": [{"n": n, "nome": nome, "emoji": e} for n, _, nome, e in self.vivas if desde is not None and n > desde],
                    "resultado": self._resultado()}

    def _resultado(self):
        """O último da sala. campeonato: há um em andamento, ou esta partida foi a última dele."""
        u = self.ultimo
        if not u:
            return None
        acabou = bool(self.campeonato) and self._proximo() is None
        return {"n": u["n"], "jogo": u["jogo"], "vencedores": list(u["vencedores"]), "lugares": [dict(x) for x in u["lugares"]],
                "campeonato": bool(self.campeonato) and (not acabou or u["valeu"]), "proximo": self._proximo(), "acabou": acabou}

    # ---------- O que a sala mostra e guarda ----------
    def estado(self):
        with self.trava:
            self._vira()
            r, u = self.roleta, self.ultimo
            return {"hoje": [{"nome": nome, "vitorias": n} for nome, n in sorted(self.vitorias.values(), key=lambda x: -x[1])],
                    "ultimo": u and {"n": u["n"], "jogo": u["jogo"], "vencedores": list(u["vencedores"]), "lugares": [dict(x) for x in u["lugares"]]},
                    "campeonato": self._campeonato(),
                    "sorteio": r and {"n": r["n"], "jogos": list(r["jogos"]), "jogo": r["jogo"], "ha": round(max(0, self.hora() - r["quando"]), 2)},
                    "contam": self.contam}

    def guarda(self):
        """O que entra no save: só nomes e números. None quando ainda não aconteceu nada."""
        with self.trava:
            if not self.ultimo and not self.campeonato:
                return None
            c, u = self.campeonato, self.ultimo
            return {"n": self.n, "dia": self.dia, "vitorias": [list(x) for x in self.vitorias.values()],
                    "ultimo": u and {**u, "lugares": [dict(x) for x in u["lugares"]]},
                    "campeonato": c and {"jogos": list(c["jogos"]), "rodadas": [{"jogo": r["jogo"], "lugares": [dict(x) for x in r["lugares"]]} for r in c["rodadas"]]}}

    def le(self, d):
        """Confere a parte da noite de um save. Dá erro se ela estiver estragada, antes de mexer em qualquer coisa."""
        def partida(r):
            return {"jogo": _nome(r["jogo"]), "lugares": [{"nome": _nome(x["nome"]), "lugar": max(1, _inteiro(x["lugar"]))} for x in _lista(r["lugares"])]}
        if type(d) is not dict:
            raise ValueError
        u, c = d["ultimo"], d["campeonato"]
        if u is not None:
            u = {"n": _inteiro(u["n"], 2 ** 53), **partida(u), "vencedores": [_nome(x) for x in _lista(u["vencedores"])], "valeu": u["valeu"] is True}
        if c is not None:
            c = {"jogos": [_nome(x) for x in _lista(c["jogos"], 5)], "rodadas": [partida(r) for r in _lista(c["rodadas"], 5)]}
            if len(c["rodadas"]) > len(c["jogos"]):
                raise ValueError
            if not all(j in self.contam for j in c["jogos"]):  # um jogo que saiu do site: o campeonato não tem como seguir
                c = None
        vitorias = {_nome(nome).casefold(): [nome, _inteiro(n)] for nome, n in _lista(d["vitorias"])}
        return {"n": _inteiro(d["n"], 2 ** 53), "dia": _inteiro(d["dia"]), "vitorias": vitorias, "ultimo": u, "campeonato": c}

    def abre(self, lido):
        with self.trava:
            self.n = max(self.n, min(lido["n"], int(self.hora() * 1000)))
            self.dia, self.vitorias, self.ultimo, self.campeonato, self.roleta = lido["dia"], lido["vitorias"], lido["ultimo"], lido["campeonato"], None
