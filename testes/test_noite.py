"""A noite de jogos: placar do dia, campeonato, reações, sorteio, save e crachá. Sem rede, e depois pelo site de verdade."""
import json
import sys
import threading
import time
import types
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from unittest import mock

sys.path[:0] = [str(Path(__file__).parents[1]), str(Path(__file__).parent)]
import noite  # noqa: E402
import sala_de_jogos as site  # noqa: E402
import test_site  # noqa: E402

MEIO_DIA = 1_800_000_000 // 86400 * 86400 + 15 * 3600  # 12h em Brasília


class TesteRegras(unittest.TestCase):
    def setUp(self):
        self.hora = MEIO_DIA
        self.n = noite.Noite(["truco", "ludo", "quiz", "bar"], lambda: self.hora)

    def fim(self, jogo, *nomes, ganhou=None):
        self.n.resultado(jogo, [(x, i + 1) for i, x in enumerate(nomes)], nomes[:1] if ganhou is None else ganhou)

    def test_empate_divide_o_lugar(self):
        self.assertEqual(noite.coloca([("a", 9), ("b", 9), ("c", 5), ("d", 5), ("e", 1)]), [("a", 1), ("b", 1), ("c", 3), ("d", 3), ("e", 5)])

    def test_placar_do_dia_vira_as_seis_de_brasilia(self):
        self.fim("truco", "Ana", "Bia")
        self.fim("ludo", "ana", "Bia")
        self.fim("ludo", "Bia", "Ana")
        self.assertEqual(self.n.estado()["hoje"], [{"nome": "ana", "vitorias": 2}, {"nome": "Bia", "vitorias": 1}])
        self.hora = MEIO_DIA + 18 * 3600 - 1  # 5h59m59 da manhã seguinte
        self.assertEqual(len(self.n.estado()["hoje"]), 2)
        self.hora += 1
        self.assertEqual(self.n.estado()["hoje"], [])

    def test_campeonato(self):
        for errado in (None, "truco", ["truco", "ludo"], ["truco", "ludo", "ludo"], ["truco", "ludo", "vida"], ["truco", "ludo", 3], ["truco", "ludo", []]):
            self.assertFalse(self.n.comeca(errado), errado)
        self.assertTrue(self.n.comeca(["truco", "ludo", "quiz"]))
        self.fim("ludo", "Bia", "Ana")  # não é a vez dele: só vale para o dia
        self.assertEqual(self.n.estado()["campeonato"]["feitos"], 0)
        self.n.resultado("truco", [("Ana", 1), ("Bia", 1), ("Caio", 3), ("Duda", 4)], ["Ana", "Bia"])
        self.fim("truco", "Caio", "Ana")  # a revanche também não
        c = self.n.estado()["campeonato"]
        self.assertEqual((c["feitos"], c["proximo"], c["acabou"]), (1, "ludo", False))
        self.assertEqual(c["tabela"], [{"nome": "Ana", "pontos": 5, "lugar": 1}, {"nome": "Bia", "pontos": 5, "lugar": 1},
                                       {"nome": "Caio", "pontos": 2, "lugar": 3}, {"nome": "Duda", "pontos": 1, "lugar": 4}])
        self.assertTrue(self.n.pula())
        self.fim("quiz", "Bia", "Caio")
        r = self.n.reacoes()["resultado"]
        self.assertEqual((r["campeonato"], r["proximo"], r["acabou"]), (True, None, True))
        self.assertEqual(self.n.estado()["campeonato"]["tabela"][0], {"nome": "Bia", "pontos": 10, "lugar": 1})
        self.assertFalse(self.n.pula())
        self.fim("bar", "Bia", "Caio")  # depois do fim, a partida avulsa não chama o pódio de novo
        self.assertFalse(self.n.reacoes()["resultado"]["campeonato"])
        self.n.encerra()
        self.assertIsNone(self.n.estado()["campeonato"])

    def test_pular_todos_acaba_com_o_campeonato(self):
        self.n.comeca(["truco", "ludo", "quiz"])
        self.assertEqual([self.n.pula() for _ in range(4)], [True, True, True, False])
        self.assertIsNone(self.n.estado()["campeonato"])

    def test_reacoes(self):
        antes = self.n.reacoes()
        self.assertEqual(antes["novas"], [])
        self.assertTrue(self.n.reage("a", "Ana", 0))
        self.assertFalse(self.n.reage("a", "Ana", 1))
        self.assertTrue(self.n.reage("b", "Bia", 2))
        self.hora += .5
        self.assertTrue(self.n.reage("a", "Ana", 3))
        r = self.n.reacoes(antes["n"])
        self.assertEqual([(x["nome"], x["emoji"]) for x in r["novas"]], [("Ana", 0), ("Bia", 2), ("Ana", 3)])
        self.assertEqual(self.n.reacoes(r["n"])["novas"], [])
        self.assertEqual(self.n.reacoes()["novas"], [])
        self.hora += 9.8
        self.assertEqual([x["emoji"] for x in self.n.reacoes(antes["n"])["novas"]], [3])
        self.assertLessEqual(sum(self.n.reage(str(i), "x", 1) for i in range(999)), noite.MAX_REACOES)

    def test_girar_de_novo_muda_de_jogo(self):
        for _ in range(30):
            antes = self.n.roleta and self.n.roleta["jogo"]
            self.n.sorteia(["truco", "ludo", "quiz"])
            self.assertNotEqual(self.n.roleta["jogo"], antes)
        self.hora += 2
        self.assertEqual(self.n.estado()["sorteio"]["ha"], 2)
        self.n.abriu()
        self.assertIsNone(self.n.estado()["sorteio"])

    def test_guarda_e_abre(self):
        self.assertIsNone(self.n.guarda())
        self.n.comeca(["truco", "ludo", "quiz"])
        self.fim("truco", "Ana", "Bia")
        d = json.loads(json.dumps(self.n.guarda()))
        outra = noite.Noite(self.n.contam, lambda: self.hora)
        outra.abre(outra.le(d))
        self.assertEqual(outra.estado(), self.n.estado())
        self.assertEqual(outra.guarda(), d)
        outra.resultado("ludo", [("Ana", 1), ("Bia", 2)], ["Ana"])
        self.assertGreater(outra.ultimo["n"], self.n.ultimo["n"])
        for estraga in ({"vitorias": [["Ana", "x"]]}, {"ultimo": {}}, {"campeonato": {"jogos": [1], "rodadas": []}}, {"dia": None}, {"vitorias": [["", 1]]}, {"n": True}):
            with self.subTest(estraga), self.assertRaises((ValueError, KeyError, TypeError)):
                outra.le({**d, **estraga})


class TesteSala(unittest.TestCase):
    def setUp(self):
        self.s = site.Sala("NOITE")
        self.addCleanup(self.s.fecha)
        self.contas = mock.patch.object(site, "CONTAS", types.SimpleNamespace(le_cracha=lambda t: t[2:] if t.startswith("c:") else None, soma_vitoria=mock.Mock())).start()
        self.addCleanup(mock.patch.stopall)

    def pede(self, rota, manda=True, **d):
        r, codigo = self.s.trata(rota, d, manda)
        return r if codigo == 200 else codigo

    def joga(self, rota, cracha=None, **d):
        m = self.s.abertos[self.s.ativo]
        pedido = m.Atendente.__new__(m.Atendente)
        pedido.path, pedido.manda, pedido.headers = "/api/" + rota, True, {"X-Cracha": cracha} if cracha else {}
        with m.trava:
            r, codigo = pedido.trata(d)
        self.assertEqual(codigo, 200, r)
        return r

    def abre(self, jogo, *nomes):
        self.s.escolhe(jogo, True)
        return self.s.abertos[jogo], [self.joga("entrar", nome=n)["senha"] for n in nomes]

    def quiz(self, **pontos):
        """Uma partida de quiz do começo ao fim, com os pontos arrumados."""
        m = self.s.abertos["quiz"]
        self.joga("host", acao="comecar", qtd=3, nivel=0, tempo=20)
        for j in m.jogadores.values():
            j["pontos"] = pontos[j["nome"]]
        self.joga("host", acao="encerrar")

    def noite(self):
        return self.pede("estado")["noite"]

    def test_partida_conta_uma_vez(self):
        _, (ana, _) = self.abre("quiz", "Ana", "Bia")
        self.quiz(Ana=5, Bia=9)
        for _ in range(3):
            self.joga("estado", senha=ana)
        self.assertEqual(self.noite()["hoje"], [{"nome": "Bia", "vitorias": 1}])
        self.quiz(Ana=5, Bia=9)  # o quiz recomeça direto do fim
        self.assertEqual(self.noite()["hoje"], [{"nome": "Bia", "vitorias": 2}])

    def test_cracha_soma_no_total_de_quem_venceu(self):
        a, b, soma = "c:conta-a", "c:conta-b", self.contas.soma_vitoria
        _, (ana, bia) = self.abre("quiz", "Ana", "Bia")
        self.joga("estado", a, senha=ana)
        self.quiz(Ana=5, Bia=9)
        soma.assert_not_called()  # quem ganhou não tem conta
        self.quiz(Ana=9, Bia=5)
        soma.assert_called_once_with({"conta-a"})
        self.joga("estado", a, senha=bia)  # os dois na mesma conta
        self.quiz(Ana=9, Bia=5)
        soma.assert_called_once()
        self.joga("estado", b, senha=bia)
        self.quiz(Ana=5, Bia=9)
        soma.assert_called_with({"conta-b"})
        self.joga("estado", senha=bia)  # saiu da conta
        self.quiz(Ana=5, Bia=9)
        self.joga("estado", "forjado", senha=bia)
        self.quiz(Ana=5, Bia=9)
        self.assertEqual(soma.call_count, 2)
        self.assertNotIn("conta-a", json.dumps(site.le_save(self.s.faz_save()["save"])[1]))

    def test_erro_no_placar_nao_estraga_o_jogo(self):
        m, _ = self.abre("bar", "Ana", "Bia")
        with mock.patch.object(noite, "apura", side_effect=RuntimeError), mock.patch("traceback.print_exc"):
            m.podio([(j, "") for j in m.todos()])
        self.assertEqual(m.jogo["fase"], "fim")

    def test_save_no_fim_nao_conta_de_novo(self):
        _, (ana, _) = self.abre("quiz", "Ana", "Bia")
        self.quiz(Ana=5, Bia=9)
        antes, save = self.noite(), self.s.faz_save()["save"]
        outra = site.Sala("OUTRA")
        self.addCleanup(outra.fecha)
        outra.abre_save(site.le_save(save)[1])
        self.s = outra
        self.s.escolhe("quiz")
        self.joga("estado", senha=ana)
        self.assertEqual(self.noite(), antes)

    def test_save_antigo_e_save_estragado(self):
        self.abre("quiz", "Ana", "Bia")
        self.quiz(Ana=5, Bia=9)
        conteudo = site.le_save(self.s.faz_save()["save"])[1]
        antigo = {k: v for k, v in conteudo.items() if k != "noite"}
        outra = site.Sala("OUTRA")
        self.addCleanup(outra.fecha)
        with self.assertRaises(ValueError):
            outra.abre_save({**conteudo, "noite": []})
        self.assertEqual(outra.abertos, {})
        outra.abre_save(antigo)
        self.assertEqual(outra.estado(None, True)["noite"]["hoje"], [])
        self.assertIn("quiz", outra.abertos)

    def test_proximo_abre_do_zero_e_o_toque_duplo_nao_recomeca(self):
        self.assertEqual(self.pede("proximo"), 409)
        self.assertEqual(self.pede("campeonato", jogos=["quiz", "bar"]), 400)
        self.assertEqual(self.pede("campeonato", jogos=["quiz", "bar", "carreira"]), 400)
        self.pede("campeonato", jogos=["quiz", "bar", "ludo"])
        self.assertEqual(self.pede("proximo")["ativo"], "quiz")
        m, vez = self.s.abertos["quiz"], self.s.vez
        self.pede("proximo")
        self.assertEqual((self.s.abertos["quiz"], self.s.vez), (m, vez))
        for n in ("Ana", "Bia"):
            self.joga("entrar", nome=n)
        self.quiz(Ana=5, Bia=9)
        self.assertEqual(self.pede("proximo")["ativo"], "bar")
        self.assertEqual(self.pede("proximo", pula=True)["noite"]["campeonato"]["proximo"], "ludo")
        self.assertIsNone(self.pede("campeonato", fim=True)["noite"]["campeonato"])

    def test_sortear(self):
        def chega(nome, voto=None):
            c = self.pede("entrar", False, nome=nome)["chave"]
            return voto and self.pede("votar", False, chave=c, jogo=voto)
        chega("Ana", "truco")
        chega("Bia")
        s = self.pede("sortear")["noite"]["sorteio"]
        self.assertIn(s["jogo"], s["jogos"])
        self.assertIn("ludo", s["jogos"])
        self.assertNotIn("turma", s["jogos"])  # precisa de 3
        chega("Caio", "vida")
        self.assertEqual(self.pede("sortear")["noite"]["sorteio"]["jogos"], ["truco", "vida"])
        chega("Duda"), chega("Edu"), chega("Gil"), chega("Hugo")
        self.pede("escolher", jogo="quiz")
        self.assertIsNone(self.noite()["sorteio"])
        self.assertEqual(self.pede("sortear"), 409)
        self.pede("escolher", jogo=None)
        self.assertNotIn("ludo", self.pede("sortear")["noite"]["sorteio"]["jogos"])  # 7 não cabem
        self.pede("escolher", jogo="vida")
        self.assertIsNone(self.noite()["sorteio"])

    def test_quem_pode(self):
        for rota in ("campeonato", "proximo", "sortear"):
            self.assertEqual(self.pede(rota, False), 403)
        for d in ({"emoji": 8}, {"emoji": -1}, {"emoji": True}, {"emoji": "1"}, {}):
            with self.assertRaises(ValueError):
                self.pede("reagir", False, nome="Ana", **d)
        self.assertEqual(self.pede("reagir", False, emoji=1), 400)
        self.assertEqual(self.pede("reagir", False, emoji=1, nome="Ana"), {"ok": True})
        self.assertEqual(self.pede("reagir", False, emoji=1, nome="ana"), 429)
        self.assertEqual((self.pede("reacoes")["manda"], self.pede("reacoes", False)["manda"]), (True, False))

    def test_sozinho_nao_tem_noite(self):
        self.s = site.Sala("SOZIN", True)
        self.assertNotIn("noite", self.pede("estado"))
        with self.assertRaises(ValueError):
            self.pede("reacoes")

    def test_resultado_nao_espera_a_trava_da_sala(self):
        """O save prende a sala e depois o jogo. O fim da partida, que roda com o jogo preso, não pode esperar pela sala."""
        m, _ = self.abre("bar", "Ana", "Bia")
        with self.s.trava:
            def acaba():
                with m.trava:
                    for j in m.todos():
                        j.update(vivo=j["nome"] == "Ana", caiu=1)
                    m.podio([(j, "") for j in m.todos()])
            t = threading.Thread(target=acaba, daemon=True)
            t.start()
            t.join(5)
            self.assertFalse(t.is_alive())
        self.assertEqual(self.noite()["hoje"], [{"nome": "Ana", "vitorias": 1}])


class TesteNoiteNoSite(unittest.TestCase):
    """O site ligado como na hospedagem, com muita gente pedindo ao mesmo tempo."""
    pede, desliga = (classmethod(getattr(test_site.TesteSite, x).__func__) for x in ("pede", "desliga"))

    @classmethod
    def setUpClass(cls):
        test_site.TesteSite.setUpClass.__func__(cls)

    def post(self, rota, corpo, **cab):
        codigo, cab, dados = self.pede(rota, corpo, **cab)
        return codigo, json.loads(dados), cab

    def test_noite_inteira_com_pedidos_ao_mesmo_tempo(self):
        _, _, cab = self.post("/criar", {}, Cf_Connecting_Ip="10.9.0.1")
        dono = {"Cookie": cab["Set-Cookie"].split(";")[0]}
        base = "/" + dono["Cookie"].split("=")[0][-5:]
        central = lambda rota, d=None, **c: self.post(f"{base}/central/{rota}", d or {"v": 1}, **c)
        self.assertEqual(central("campeonato", {"jogos": ["quiz", "ludo", "bar"]})[0], 403)
        self.assertEqual(central("campeonato", {"jogos": ["quiz", "ludo", "bar"]}, **dono)[0], 200)
        e = central("proximo", **dono)[1]
        self.assertEqual(e["ativo"], "quiz")
        api = lambda rota, d, **c: self.post(f"{base}/api/{rota}?vez={e['vez']}", d, **c)
        senhas = [api("entrar", {"nome": n})[1]["senha"] for n in ("Ana", "Bia", "Caio")]
        parar, ruins, contas = time.monotonic() + 4, [], [0] * 5

        def insiste(i, faz):
            while time.monotonic() < parar:
                codigo = faz()
                contas[i] += 1
                if codigo not in (200, 429):
                    ruins.append((i, codigo))

        def partida():
            for d in ({"acao": "comecar", "qtd": 1, "nivel": 1, "tempo": 20}, {"acao": "encerrar"}):
                codigo = api("host", d, **dono)[0]
            return codigo
        tarefas = [partida, lambda: central("guardar", **dono)[0], lambda: central("estado")[0], lambda: central("reacoes", {"desde": 0})[0],
                   lambda: max(central("reagir", {"emoji": 1, "nome": f"N{time.monotonic()}"[:14]})[0], api("estado", {"senha": senhas[0]}, X_Cracha="forjado")[0])]
        with ThreadPoolExecutor(20) as fila:
            for f in [fila.submit(insiste, i % 5, t) for i, t in enumerate(tarefas * 4)]:
                f.result(30)
        self.assertEqual(ruins, [])
        self.assertTrue(all(n > 5 for n in contas), contas)
        # Com tudo calmo, mais uma partida, agora com alguém ganhando
        api("host", {"acao": "encerrar"}, **dono)
        ana = next(j["id"] for j in json.loads(self.pede(f"{base}/api/host?vez={e['vez']}", **dono)[2])["jogadores"] if j["nome"] == "Ana")
        api("host", {"acao": "comecar", "qtd": 1, "nivel": 1, "tempo": 20}, **dono)
        api("host", {"acao": "ajustar", "id": ana, "pontos": 50}, **dono)
        api("host", {"acao": "encerrar"}, **dono)
        n = central("estado")[1]["noite"]
        self.assertEqual((n["hoje"], n["ultimo"]["vencedores"]), ([{"nome": "Ana", "vitorias": 1}], ["Ana"]))
        self.assertEqual((n["campeonato"]["feitos"], n["campeonato"]["proximo"]), (1, "ludo"))
        r = central("reacoes")[1]
        self.assertEqual((r["novas"], r["manda"], r["resultado"]["vencedores"]), ([], False, ["Ana"]))
        # O save leva a noite, e a sala reaberta com ele continua de onde estava
        save = central("guardar", **dono)[1]["save"]
        self.assertEqual(central("restaurar", {"save": save}, **dono)[1], {"ok": True})
        self.assertEqual(central("estado")[1]["noite"]["campeonato"], n["campeonato"])

    def test_sozinho_recusa_a_noite(self):
        _, r, cab = self.post("/sozinho", {"jogo": "ludo"}, Cf_Connecting_Ip="10.9.0.2")
        dono = {"Cookie": cab["Set-Cookie"].split(";")[0]}
        base = "/" + dono["Cookie"].split("=")[0][-5:]
        self.assertNotIn("noite", self.post(base + "/central/estado", {"v": 1}, **dono)[1])
        self.assertEqual(self.post(base + "/central/reacoes", {"v": 1}, **dono)[0], 400)


if __name__ == "__main__":
    unittest.main()
