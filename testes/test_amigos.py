"""Amigos, convites, crachá e total de vitórias: quem pode o quê, pedidos ao mesmo tempo, resposta perdida e banco fora do ar."""
import io
import json
import sys
import threading
import time
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest import mock

sys.path[:0] = [str(Path(__file__).parents[1]), str(Path(__file__).parent)]
import amigos
import contas
import test_contas
from test_contas import SITE, Visita

MARCA = "a" * 32


def juntos(*tarefas):
    """Roda tudo ao mesmo tempo e espera."""
    larga, erros = threading.Barrier(len(tarefas)), []

    def faz(t):
        larga.wait()
        try:
            t()
        except Exception as x:
            erros.append(x)
    fios = [threading.Thread(target=faz, args=(t,)) for t in tarefas]
    for f in fios:
        f.start()
    for f in fios:
        f.join()
    if erros:
        raise erros[0]


class TesteAmigos(unittest.TestCase):
    google, entra = test_contas.TesteContas.google, test_contas.TesteContas.entra

    def setUp(self):
        test_contas.TesteContas.setUp(self)
        self.c.sala_aberta = lambda codigo: codigo in ("ABCDE", "FGHJK")
        m = mock.patch.object(amigos, "PAUSA", .02)
        m.start()
        self.addCleanup(m.stop)

    def pessoa(self, nome, **perfil):
        self.f.pessoa = nome
        v = self.entra()
        v.quem = v.potes["conta"].split(".")[1]
        v.id = v.quem[:16]
        self.assertEqual(v.pede("/conta", {"versao": 0, "marca": MARCA, "nome": nome, "perfil": perfil}).codigo, 200)
        return v

    def codigo(self, v):
        return v.pede("/conta/amigos").corpo["codigo"]

    def social(self, v):
        return self.f.linhas["social:" + v.quem]["perfil"]

    def dupla(self):
        a, b = self.pessoa("Ana"), self.pessoa("Bia")
        self.assertEqual(a.pede("/conta/amigos/pedir", {"codigo": self.codigo(b)}).corpo, {"ok": True, "nome": "Bia", "amigos": False})
        self.assertEqual(b.pede("/conta/amigos/aceitar", {"id": a.id}).corpo, {"ok": True})
        return a, b

    def nomes(self, v, campo="amigos"):
        return [x["nome"] for x in v.pede("/conta/amigos").corpo[campo]]

    def soma(self, *ids):
        with redirect_stdout(io.StringIO()) as diario:
            self.c.soma_vitoria(ids)
            self.assertTrue(self.c.amigos.espera())
        return diario.getvalue()

    # ---------- O crachá ----------
    def test_cracha(self):
        a = self.pessoa("Ana")
        d = a.pede("/conta/cracha").corpo
        self.assertEqual(self.c.le_cracha(d["cracha"]), a.quem)
        self.assertAlmostEqual(d["ate"] / 1000, time.time() + 12 * 3600, delta=5)
        self.assertEqual(Visita(self.c).pede("/conta/cracha").codigo, 401)
        validade, quem, prova = d["cracha"].split(".")
        vencido = self.c._assina("cracha", str(int(time.time()) - 1), quem)
        for ruim in (None, "", 5, b"x", "a.b.c", "é" * 10, "\udcff", d["cracha"] + "0", d["cracha"] + "\n", f"{int(validade) + 1}.{quem}.{prova}", f"{validade}.{'0' * 64}.{prova}", vencido, a.potes["conta"]):
            with self.subTest(ruim):
                self.assertIsNone(self.c.le_cracha(ruim))
        a.potes["conta"] = d["cracha"]  # o crachá não abre a conta
        self.assertEqual(a.pede("/conta").codigo, 401)

    def test_cracha_com_o_banco_fora_e_conta_apagada(self):
        a = self.pessoa("Ana")
        self.f.caiu = True
        self.assertEqual(a.pede("/conta/cracha").codigo, 200)
        self.f.caiu, conta = False, a.potes["conta"]
        a.pede("/conta/apagar", {})
        a.potes["conta"] = conta
        self.assertEqual(a.pede("/conta/cracha").codigo, 401)

    def test_sem_contas_nada_acontece(self):
        c = contas.Contas({})
        cracha = c._assina("cracha", "9999999999", "0" * 64)  # assinado com o segredo vazio
        self.assertIsNone(c.le_cracha(cracha))
        c.soma_vitoria(["0" * 64])
        self.assertIsNone(c.amigos.operario)
        self.assertEqual(Visita(c).pede("/conta/amigos").codigo, 404)

    # ---------- As vitórias ----------
    def test_soma_vitoria(self):
        a, b = self.dupla()
        self.soma(a.quem, a.quem, b.quem)  # a mesma conta conta uma vez
        self.soma(a.quem)
        d = b.pede("/conta/amigos").corpo
        self.assertEqual((d["eu"]["vitorias"], d["amigos"][0]["vitorias"]), (1, 2))
        self.soma("x", None, "0" * 64)  # o que não é conta não cria nada
        self.assertNotIn("social:" + "0" * 64, self.f.linhas)

    def test_vitoria_faz_nascer_a_linha_de_uma_conta_antiga(self):
        a = self.pessoa("Ana")
        self.assertNotIn("social:" + a.quem, self.f.linhas)
        self.soma(a.quem)
        self.assertEqual(self.social(a)["vitorias"], 1)
        self.assertEqual(self.f.linhas["codigo:" + self.codigo(a)]["perfil"], {"conta": a.quem})

    def test_vitorias_ao_mesmo_tempo(self):
        a, outro = self.pessoa("Ana"), contas.Contas(self.f.ambiente(SITE))  # dois servidores durante uma publicação
        self.codigo(a)
        juntos(*[lambda c=c: c.soma_vitoria([a.quem]) for c in (self.c, outro) for _ in range(8)])
        self.assertTrue(self.c.amigos.espera(20) and outro.amigos.espera(20))
        self.assertEqual(self.social(a)["vitorias"], 16)

    def test_resposta_perdida_nao_soma_duas_vezes(self):
        a, b = self.dupla()
        self.f.perde = 1
        diario = self.soma(a.quem)
        self.assertEqual(self.social(a)["vitorias"], 1)
        self.assertNotIn(a.quem[:8], diario)
        # entre a gravação e a nova tentativa, outra mudança na mesma linha não apaga a marca
        marca = "f" * 32
        self.c.amigos._vitoria(a.quem, marca)
        b.pede("/conta/amigos/tirar", {"id": a.id})
        self.c.amigos._vitoria(a.quem, marca)
        self.assertEqual(self.social(a)["vitorias"], 2)

    def test_banco_fora_guarda_a_vitoria(self):
        a = self.pessoa("Ana")
        self.codigo(a)
        self.f.caiu = True
        with redirect_stdout(io.StringIO()):
            inicio = time.monotonic()
            self.c.soma_vitoria([a.quem])
            self.assertLess(time.monotonic() - inicio, .1)
            self.assertFalse(self.c.amigos.espera(.2))
            for rota in ("/conta/amigos", "/conta/novidades"):
                self.assertEqual(a.pede(rota).codigo, 503 if rota == "/conta/amigos" else 200)
            self.assertEqual(a.pede("/conta/amigos/pedir", {"codigo": "ABCDEFGH"}).codigo, 503)
            self.assertIn("conta", a.potes)
            self.f.caiu = False
            self.assertTrue(self.c.amigos.espera(10))
        self.assertEqual(self.social(a)["vitorias"], 1)

    def test_fila_tem_limite(self):
        self.f.caiu = True
        with mock.patch.object(amigos, "MAX_FILA", 5), redirect_stdout(io.StringIO()) as diario:
            for n in range(9):
                self.c.soma_vitoria([f"{n:064x}"])
            self.assertEqual(self.c.amigos.total, 5)
            self.assertIn("fila cheia", diario.getvalue())
            self.f.caiu = False
            self.assertTrue(self.c.amigos.espera(10))
        self.assertEqual((self.c.amigos.total, self.f.linhas), (0, {}))

    def test_o_navegador_nao_alcanca_as_linhas_do_servidor(self):
        a = self.pessoa("Ana", vitorias=999, amigos=["0" * 64])
        cod = self.codigo(a)
        for quem in ("social:" + a.quem, "codigo:" + cod):
            falso = Visita(self.c)
            falso.potes["conta"] = self.c._assina("conta", "9999999999", quem)
            self.assertEqual(falso.pede("/conta", {"versao": 0, "marca": MARCA, "nome": "", "perfil": {"vitorias": 9}}).codigo, 401)
        a.pede("/conta", {"versao": 1, "marca": MARCA, "nome": "Ana", "perfil": {"vitorias": 999}, "id": "social:" + a.quem})
        self.assertEqual(a.pede("/conta/amigos").corpo["eu"]["vitorias"], 0)

    # ---------- Os amigos ----------
    def test_pede_aceita_e_tira(self):
        a, b = self.pessoa("Ana", emblema="raio", cor="#5be3ff"), self.pessoa("Bia")
        cod = self.codigo(b)
        self.assertRegex(cod, f"^[{amigos.LETRAS}]{{8}}$")
        self.assertEqual(a.pede("/conta/amigos/pedir", {"codigo": f" {cod.lower()} "}).corpo, {"ok": True, "nome": "Bia", "amigos": False})
        d = b.pede("/conta/amigos").corpo
        self.assertEqual(d["pedidos"], [{"id": a.id, "nome": "Ana", "emblema": "raio", "cor": "#5be3ff"}])
        self.assertEqual((d["amigos"], self.nomes(a)), ([], []))
        self.assertEqual(b.pede("/conta/novidades").corpo, {"convites": [], "pedidos": 1})
        a.pede("/conta/amigos/pedir", {"codigo": cod})  # repetido
        self.assertEqual(self.social(b)["pedidos"], [a.quem])
        for _ in range(2):  # tocar duas vezes também
            self.assertEqual(b.pede("/conta/amigos/aceitar", {"id": a.id}).corpo, {"ok": True})
        self.assertEqual(b.pede("/conta/novidades").corpo["pedidos"], 0)
        self.assertEqual((self.nomes(a), self.nomes(b), self.nomes(b, "pedidos")), (["Bia"], ["Ana"], []))
        self.assertEqual(a.pede("/conta/amigos").corpo["amigos"], [{"id": b.id, "nome": "Bia", "emblema": "ficha", "cor": "#ffd45c", "vitorias": 0, "aqui": True}])
        self.assertEqual(a.pede("/conta/amigos/pedir", {"codigo": cod}).corpo["amigos"], True)
        self.assertEqual(a.pede("/conta/amigos/tirar", {"id": b.id}).corpo, {"ok": True})
        self.assertEqual((self.nomes(a), self.nomes(b)), ([], []))

    def test_recusa_e_aceita_sem_pedido(self):
        a, b = self.pessoa("Ana"), self.pessoa("Bia")
        self.assertEqual(b.pede("/conta/amigos/aceitar", {"id": a.id}).codigo, 404)
        a.pede("/conta/amigos/pedir", {"codigo": self.codigo(b)})
        self.assertEqual(a.pede("/conta/amigos/aceitar", {"id": b.id}).codigo, 404)  # quem pediu não aceita pelo outro
        self.assertEqual(b.pede("/conta/amigos/recusar", {"id": a.id}).corpo, {"ok": True})
        self.assertEqual(b.pede("/conta/amigos/aceitar", {"id": a.id}).codigo, 404)
        self.assertEqual((self.nomes(a), self.nomes(b)), ([], []))

    def test_codigo_errado_proprio_e_muitas_tentativas(self):
        a = self.pessoa("Ana")
        self.assertEqual(a.pede("/conta/amigos/pedir", {"codigo": self.codigo(a)}).codigo, 400)
        codigos = [a.pede("/conta/amigos/pedir", {"codigo": c}).codigo for c in ["ZZZZZZZZ", "x", "", '"),id.in.("'] + ["ZZZZZZZZ"] * 20]
        self.assertEqual(codigos, [404] * 19 + [429] * 5)
        b = self.pessoa("Bia")
        self.assertEqual(b.pede("/conta/amigos/pedir", {"codigo": self.codigo(a)}).codigo, 200)  # o limite é de cada conta

    def test_pedidos_cruzados(self):
        a, b = self.pessoa("Ana"), self.pessoa("Bia")
        a.pede("/conta/amigos/pedir", {"codigo": self.codigo(b)})
        self.assertEqual(b.pede("/conta/amigos/pedir", {"codigo": self.codigo(a)}).corpo, {"ok": True, "nome": "Ana", "amigos": True})
        self.assertEqual((self.nomes(a), self.nomes(b), self.social(a)["pedidos"], self.social(b)["pedidos"]), (["Bia"], ["Ana"], [], []))

    def test_pedidos_cruzados_ao_mesmo_tempo(self):
        for vez in range(8):
            a, b = self.pessoa(f"Ana{vez}"), self.pessoa(f"Bia{vez}")
            ca, cb = self.codigo(a), self.codigo(b)
            juntos(lambda: self.c.amigos.atende("amigos/pedir", a.quem, {"codigo": cb}), lambda: self.c.amigos.atende("amigos/pedir", b.quem, {"codigo": ca}))
            self.assertEqual((self.social(a)["amigos"], self.social(b)["amigos"], self.social(a)["pedidos"], self.social(b)["pedidos"]), ([b.quem], [a.quem], [], []))

    def test_primeiro_uso_ao_mesmo_tempo(self):
        a, d = self.pessoa("Ana"), []
        juntos(*[lambda: d.append(self.c.amigos.atende("amigos", a.quem)["codigo"])] * 6)
        self.assertEqual(set(d), {self.social(a)["codigo"]})
        self.assertEqual([x for x in self.f.linhas if x.startswith("codigo:")], ["codigo:" + d[0]])

    def test_aceitar_com_a_resposta_perdida(self):
        a, b = self.pessoa("Ana"), self.pessoa("Bia")
        a.pede("/conta/amigos/pedir", {"codigo": self.codigo(b)})
        self.f.perde = 1
        self.assertEqual(b.pede("/conta/amigos/aceitar", {"id": a.id}).codigo, 503)
        self.assertEqual(self.nomes(a), [])  # só um lado ainda não é amizade
        self.assertEqual(b.pede("/conta/amigos/aceitar", {"id": a.id}).codigo, 200)
        self.assertEqual((self.nomes(a), self.nomes(b)), (["Bia"], ["Ana"]))

    def test_limites_das_listas(self):
        a, b = self.pessoa("Ana"), self.pessoa("Bia")
        ca, cb = self.codigo(a), self.codigo(b)
        cheia = [f"{n:064x}" for n in range(100)]
        self.social(b)["pedidos"] = cheia[:50]
        self.assertEqual(a.pede("/conta/amigos/pedir", {"codigo": cb}).codigo, 409)
        self.social(b)["pedidos"] = []
        self.social(a)["amigos"] = cheia
        self.assertEqual(a.pede("/conta/amigos/pedir", {"codigo": cb}).codigo, 409)
        b.pede("/conta/amigos/pedir", {"codigo": ca})
        self.assertEqual(a.pede("/conta/amigos/aceitar", {"id": b.id}).codigo, 409)
        self.assertEqual(self.social(b)["amigos"], [])
        self.assertEqual(self.nomes(a), [])            # contas que não existem saem da lista
        self.assertEqual(self.social(a)["amigos"], [])
        self.assertEqual(a.pede("/conta/amigos/aceitar", {"id": b.id}).codigo, 200)

    def test_lista_cheia_cabe_no_endereco(self):
        a = self.pessoa("Ana")
        self.codigo(a)
        for n in range(100):
            x = f"{n:064x}"
            self.f.linhas[x] = {"versao": 0, "marca": "", "nome": f"N{n}", "perfil": None}
            self.f.linhas["social:" + x] = {"versao": 0, "marca": "", "nome": "", "perfil": {"codigo": "", "amigos": [a.quem], "pedidos": [], "vitorias": n}}
            self.social(a)["amigos"].append(x)
        lista = a.pede("/conta/amigos").corpo["amigos"]
        self.assertEqual((len(lista), lista[0]["nome"]), (100, "N99"))

    def test_visual_e_conferido(self):
        a, b = self.pessoa("Ana", emblema='"><img>', cor="red;x"), self.pessoa("Bia", emblema=["raio"], cor=7)
        a.pede("/conta/amigos/pedir", {"codigo": self.codigo(b)})
        b.pede("/conta/amigos/aceitar", {"id": a.id})
        for v in (a, b):
            d = v.pede("/conta/amigos").corpo
            for x in (d["eu"], d["amigos"][0]):
                self.assertEqual((x["emblema"], x["cor"]), ("ficha", "#ffd45c"))
            self.assertNotIn(a.quem, json.dumps(d))  # só o começo do código da conta sai daqui
            self.assertNotIn(b.quem, json.dumps(d))

    # ---------- Os convites ----------
    def test_chama(self):
        a, b = self.dupla()
        self.assertEqual(a.pede("/conta/amigos/chamar", {"id": b.id, "sala": "abcde"}).corpo, {"ok": True, "aqui": False})
        self.assertEqual(a.pede("/conta/amigos/chamar", {"id": b.id, "sala": "FGHJK"}).codigo, 429)
        d = b.pede("/conta/novidades").corpo
        n = d["convites"][0].pop("n")
        self.assertEqual(d, {"convites": [{"id": a.id, "nome": "Ana", "sala": "ABCDE"}], "pedidos": 0})
        self.assertEqual(b.pede("/conta/novidades").corpo["convites"], [])  # cada convite sai uma vez
        self.assertEqual(a.pede("/conta/novidades").corpo["convites"], [])
        self.c.amigos.chamadas.d.clear()
        self.assertEqual(a.pede("/conta/amigos/chamar", {"id": b.id, "sala": "ABCDE"}).corpo, {"ok": True, "aqui": True})
        self.assertGreater(b.pede("/conta/novidades").corpo["convites"][0]["n"], n)

    def test_chama_quem_nao_e_amigo_ou_sala_fechada(self):
        a, b = self.dupla()
        c = self.pessoa("Caio")
        a.pede("/conta/amigos/pedir", {"codigo": self.codigo(c)})  # pediu, mas ninguém aceitou
        self.assertEqual(a.pede("/conta/amigos/chamar", {"id": c.id, "sala": "ABCDE"}).codigo, 404)
        self.social(a)["amigos"].append(c.quem)  # só de um lado também não vale
        self.assertEqual(a.pede("/conta/amigos/chamar", {"id": c.id, "sala": "ABCDE"}).codigo, 404)
        self.assertEqual(a.pede("/conta/amigos/chamar", {"id": b.id, "sala": "ZZZZZ"}).codigo, 404)
        self.assertEqual(a.pede("/conta/amigos/chamar", {"id": b.id, "sala": "<b>"}).codigo, 404)
        self.assertEqual(a.pede("/conta/amigos/chamar", {"id": b.id, "sala": "ABCDE"}).codigo, 200)
        b.pede("/conta/amigos/tirar", {"id": a.id})
        self.assertEqual(b.pede("/conta/novidades").corpo["convites"], [])  # o convite some com a amizade

    def test_prazos(self):
        a, b = self.dupla()
        b.pede("/conta/novidades")
        t = time.monotonic()
        with mock.patch.object(amigos, "agora", lambda: t):
            a.pede("/conta/amigos/chamar", {"id": b.id, "sala": "ABCDE"})
            t += 51
            self.assertFalse(a.pede("/conta/amigos").corpo["amigos"][0]["aqui"])
            t += 250
            self.assertEqual(b.pede("/conta/novidades").corpo["convites"], [])
            self.assertTrue(a.pede("/conta/amigos").corpo["amigos"][0]["aqui"])

    def test_novidades_nao_vai_ao_banco_toda_hora(self):
        a = self.pessoa("Ana")
        a.pede("/conta/novidades")
        antes = len(self.f.pedidos)
        for _ in range(20):
            self.assertEqual(a.pede("/conta/novidades").corpo, {"convites": [], "pedidos": 0})
        self.assertEqual(len(self.f.pedidos), antes)
        self.assertEqual(Visita(self.c).pede("/conta/novidades").codigo, 401)

    def test_memoria_tem_limite(self):
        with mock.patch.object(amigos, "MAX_MEMORIA", 10):
            m = amigos.Memoria(60)
            for n in range(50):
                m.poe(n, n)
        self.assertEqual((len(m.d), m.le(49), m.le(0)), (10, 49, None))

    # ---------- Apagar a conta ----------
    def test_apaga_a_conta(self):
        a, b = self.dupla()
        c = self.pessoa("Caio")
        a.pede("/conta/amigos/pedir", {"codigo": self.codigo(c)})
        a.pede("/conta/amigos/chamar", {"id": b.id, "sala": "ABCDE"})
        codigo = self.codigo(a)
        self.assertEqual(a.pede("/conta/apagar", {}).codigo, 200)
        self.assertTrue(self.c.amigos.espera())
        self.assertNotIn(a.quem, json.dumps(self.f.linhas))
        self.assertNotIn("codigo:" + codigo, self.f.linhas)
        self.assertEqual(b.pede("/conta/novidades").corpo["convites"], [])
        self.soma(a.quem)  # a vitória que chega depois não recria nada
        self.assertNotIn(a.quem, json.dumps(self.f.linhas))
        self.assertEqual(b.pede("/conta/amigos/pedir", {"codigo": codigo}).codigo, 404)

    def test_apaga_com_o_banco_fora_nao_apaga_pela_metade(self):
        a, _ = self.dupla()
        antes = json.dumps(self.f.linhas)
        self.f.caiu = True
        self.assertEqual(a.pede("/conta/apagar", {}).codigo, 503)
        self.assertEqual(json.dumps(self.f.linhas), antes)
        self.f.caiu = False
        self.assertEqual(a.pede("/conta/apagar", {}).codigo, 200)

    def test_apaga_enquanto_a_linha_nasce(self):
        for vez in range(8):
            a = self.pessoa(f"Ana{vez}")

            def usa():
                try:
                    self.c.amigos.atende("amigos", a.quem)
                except contas.SemConta:
                    pass
            juntos(usa, lambda: self.c.amigos.apaga_conta(a.quem), lambda: self.c.soma_vitoria([a.quem]))
            self.assertTrue(self.c.amigos.espera())
            self.assertEqual(self.f.linhas, {})

    # ---------- Pedidos ruins ----------
    def test_pedido_ruim_ou_de_outro_site(self):
        a, b = self.dupla()
        bons = {"pedir": {"codigo": self.codigo(b)}, "aceitar": {"id": b.id}, "recusar": {"id": b.id}, "tirar": {"id": b.id}, "chamar": {"id": b.id, "sala": "ABCDE"}}
        for rota, corpo in bons.items():
            with self.subTest(rota):
                for tipo in ("text/plain", "application/x-www-form-urlencoded", ""):
                    self.assertEqual(a.pede("/conta/amigos/" + rota, corpo, Content_Type=tipo).codigo, 400)
                self.assertEqual(Visita(self.c).pede("/conta/amigos/" + rota, corpo).codigo, 401)
                self.assertEqual(a.pede("/conta/amigos/" + rota).codigo, 404)  # só por POST
                for ruim in ({}, [], {"id": None}, {"id": "x"}, {"id": b.quem}, {"codigo": 5}, {"codigo": "A" * 41}):
                    self.assertEqual(a.pede("/conta/amigos/" + rota, ruim).codigo, 400)
        self.assertEqual(a.pede("/conta/amigos/chamar", {"id": b.id, "sala": 5}).codigo, 400)
        self.assertEqual(a.pede("/conta/amigos/outra", {}).codigo, 404)
        self.assertEqual(self.nomes(a), ["Bia"])


if __name__ == "__main__":
    unittest.main()
