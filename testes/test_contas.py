"""Entrar com o Google: a ida e a volta, quem não pode entrar, a gravação sem atropelo e a junção dos aparelhos."""
import io
import json
import shutil
import subprocess
import sys
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest import mock
from urllib.parse import parse_qs, urlsplit

sys.path[:0] = [str(Path(__file__).parents[1]), str(Path(__file__).parent)]
import contas
from falsos import Falsos

SITE = "https://jogos.exemplo"


class Visita:
    """Um navegador de mentira, que guarda os biscoitos."""
    def __init__(self, c):
        self.c, self.potes, self.client_address = c, {}, ("9.9.9.9", 1)

    def pede(self, rota, corpo=None, **cabecalhos):
        rota, _, busca = rota.partition("?")
        bruto = corpo if isinstance(corpo, bytes) else json.dumps(corpo).encode() if corpo is not None else b""
        self.command, self.rfile, self.biscoito, self.vao = "GET" if corpo is None else "POST", io.BytesIO(bruto), "", []
        self.headers = {"Host": "jogos.exemplo", "Cookie": "; ".join(f"{k}={v}" for k, v in self.potes.items()), "Content-Type": "application/json", "Content-Length": str(len(bruto)),
                        **{k.replace("_", "-"): v for k, v in cabecalhos.items()}}
        with redirect_stdout(io.StringIO()) as self.diario:
            self.c.atende(self, rota, busca)
        for b in [v for k, v in self.vao if k == "Set-Cookie"] + [self.biscoito] * bool(self.biscoito):
            nome, _, valor = b.partition(";")[0].partition("=")
            self.atributos = b
            if valor:
                self.potes[nome] = valor
            else:
                self.potes.pop(nome, None)
        return self

    def envia(self, corpo, codigo=200):
        self.corpo, self.codigo = corpo, codigo

    def send_response(self, codigo):
        self.codigo = codigo

    def send_header(self, k, v):
        self.vao.append((k, v))

    def end_headers(self):
        self.para = dict(self.vao).get("Location")


class TesteContas(unittest.TestCase):
    def setUp(self):
        self.f = Falsos()
        self.addCleanup(self.f.fecha)
        for nome, rota in (("GOOGLE_ENTRADA", "/entrada"), ("GOOGLE_TROCA", "/troca")):
            m = mock.patch.object(contas, nome, self.f.casa + rota)
            m.start()
            self.addCleanup(m.stop)
        self.c = contas.Contas(self.f.ambiente(SITE))

    def google(self, v):
        """Vai até o Google e devolve o endereço de volta, como /conta/volta?..."""
        import http.client
        u = urlsplit(v.pede("/conta/entrar").para)
        h = http.client.HTTPConnection(u.netloc)
        h.request("GET", u.path + "?" + u.query)
        volta = h.getresponse().getheader("Location")
        h.close()
        return volta.removeprefix(SITE)

    def entra(self):
        v = Visita(self.c)
        self.assertEqual(v.pede(self.google(v)).para, "/#/perfil?conta=entrou")
        return v

    def perfil(self, **k):
        return {"versao": 0, "marca": "a" * 32, "nome": "Ana", "perfil": {"jogos": {}}, **k}

    def test_entra_guarda_e_le(self):
        v = self.entra()
        for parte in ("HttpOnly", "Secure", "SameSite=Lax", "Path=/conta"):
            self.assertIn(parte, v.atributos)
        self.assertNotIn("entrada", v.potes)
        self.assertEqual(v.pede("/conta", self.perfil()).corpo, {"versao": 1})
        d = self.entra().pede("/conta").corpo  # outro aparelho, mesma pessoa
        self.assertEqual((d["nome"], d["versao"], d["perfil"]), ("Ana", 1, {"jogos": {}}))
        self.assertNotIn("alguem@exemplo.com", json.dumps(self.f.linhas))
        self.assertNotIn("pessoa-1", json.dumps(self.f.linhas))

    def test_pedido_ao_google(self):
        q = parse_qs(urlsplit(Visita(self.c).pede("/conta/entrar").para).query)
        self.assertEqual((q["redirect_uri"], q["code_challenge_method"], q["scope"]), ([SITE + "/conta/volta"], ["S256"], ["openid email"]))
        self.assertEqual(Visita(self.c).pede("/conta/entrar", Host="outro.site").para, SITE + "/conta/entrar")

    def test_volta_que_nao_vale(self):
        v, outro = Visita(self.c), Visita(self.c)
        volta = self.google(v)
        self.assertIn("venceu", outro.pede(volta).para)                       # link mandado para outra pessoa
        self.assertIn("venceu", v.pede(volta.partition("state=")[0] + "state=x").para)
        self.assertIn("venceu", v.pede(volta).para)                           # a tentativa errada gastou o pedido
        self.assertEqual(v.pede("/conta/volta?error=access_denied").para, "/#/perfil")
        for mexe in ({"aud": "outro"}, {"iss": "https://outro"}, {"exp": 1}, {"nonce": "x"}, {"sub": None}):
            with self.subTest(mexe):
                self.f.mexe, v = mexe, Visita(self.c)
                self.assertIn("falhou", v.pede(self.google(v)).para)
                self.assertNotIn("conta", v.potes)
        self.assertEqual(self.f.linhas, {})

    def test_biscoito_forjado_ou_vencido(self):
        v = self.entra()
        bom = v.potes["conta"]
        validade, quem, prova = bom.split(".")
        for ruim in (f"{validade}.{'0' * 64}.{prova}", f"{int(validade) + 9}.{quem}.{prova}", quem, "", "a.b.c", "..", self.c._assina("entrada", validade, quem), self.c._assina("conta", "1", quem)):
            with self.subTest(ruim):
                v.potes["conta"] = ruim
                self.assertEqual(v.pede("/conta").codigo, 401)

    def test_nao_grava_por_cima_de_outro_aparelho(self):
        a, b = self.entra(), self.entra()
        a.pede("/conta", self.perfil())
        self.assertEqual(b.pede("/conta", self.perfil(nome="Bia")).codigo, 409)
        self.assertEqual(b.pede("/conta", self.perfil(nome="Bia", versao=1)).corpo, {"versao": 2})

    def test_cada_pessoa_ve_so_a_dela(self):
        self.entra().pede("/conta", self.perfil())
        self.f.pessoa = "pessoa-2"
        self.assertIsNone(self.entra().pede("/conta").corpo["perfil"])

    def test_sai_e_apaga(self):
        a, b = self.entra(), self.entra()
        a.pede("/conta/sair", {})
        self.assertEqual((a.pede("/conta").codigo, b.pede("/conta").codigo), (401, 200))
        b.pede("/conta/apagar", {})
        self.assertEqual(self.f.linhas, {})
        c = self.entra()
        c.pede("/conta/apagar", {})
        a.potes["conta"] = self.c._assina("conta", "9999999999", "0" * 64)
        self.assertEqual(a.pede("/conta", self.perfil()).codigo, 401)  # conta apagada não volta sozinha
        self.assertEqual(self.f.linhas, {})

    def test_pedido_ruim(self):
        v = self.entra()
        ruins = [b"", b"[]", b"null", b"\xff", b"[" * 5000, b" " * (contas.MAIOR_PERFIL + 1), *(self.perfil(**k) for k in (
            {"versao": True}, {"versao": -1}, {"versao": "0"}, {"marca": "x"}, {"marca": None}, {"nome": "a" * 15}, {"nome": None}, {"perfil": []}, {"perfil": {"a": "\0"}}))]
        for r in ruins:
            with self.subTest(str(r)[:60]):
                self.assertEqual(v.pede("/conta", r).codigo, 400)
        self.assertEqual(v.pede("/conta/apagar", {}, Content_Type="text/plain").codigo, 400)  # outro site não apaga a conta de ninguém
        self.assertEqual(v.pede("/conta/apagar").codigo, 404)
        self.assertEqual(len(self.f.linhas), 1)

    def test_banco_fora_do_ar(self):
        v = self.entra()
        self.f.caiu = True
        self.assertEqual(v.pede("/conta").codigo, 503)
        self.assertIn("conta", v.potes)  # continua dentro
        self.assertNotIn("sb_secret", v.diario.getvalue())
        w = Visita(self.c)
        self.assertIn("falhou", w.pede(self.google(w)).para)

    def test_sem_as_chaves_nao_liga(self):
        certo = self.f.ambiente(SITE)
        for falta in certo:
            with self.subTest(falta):
                c = contas.Contas({**certo, falta: " "})
                self.assertFalse(c.ligada)
                self.assertEqual(Visita(c).pede("/conta/entrar").codigo, 404)


@unittest.skipUnless(shutil.which("node"), "precisa do Node")
class TesteJuncao(unittest.TestCase):
    def test_juncao(self):
        r = subprocess.run(["node", "--input-type=module", "-e", PROVA.replace("ARQUIVO", (Path(__file__).parents[1] / "vitrine/js/juncao.js").as_uri())], capture_output=True, text=True, timeout=30)
        self.assertEqual(r.returncode, 0, r.stderr)


PROVA = """
import fs from "fs"; import { fileURLToPath } from "url"; import assert from "assert/strict";
const { junta, igual } = await import("data:text/javascript," + encodeURIComponent(fs.readFileSync(fileURLToPath("ARQUIVO"), "utf8")));
const j = (vezes, segundos, ultima = 5, turma = 0) => ({ vezes, segundos, ultima, turma });
const p = (m = {}, nome = "Ana") => ({ nome, perfil: { v: 1, aparelho: "a", desde: 9, emblema: "ficha", cor: "x", favoritos: {}, jogos: {}, notas: {}, dias: [], conquistas: {}, ...m } });
const J = (...l) => junta(...l).perfil;
// primeira vez: soma, e o número do aparelho passa a ser o da conta
let r = junta(null, p({ jogos: { truco: j(2, 60), ludo: j(1, 30) }, favoritos: { ludo: 1 }, dias: ["2027-01-02"], conquistas: { a: 5 } }, "Novo"), p({ aparelho: "b", desde: 3, jogos: { truco: j(3, 90, 8) }, favoritos: { truco: 2 }, dias: ["2027-01-01"], conquistas: { a: 2, b: 7 } }));
assert.equal(r.nome, "Ana");
assert.deepEqual(r.perfil.jogos, { truco: j(5, 150, 8), ludo: j(1, 30) });
assert.deepEqual([r.perfil.aparelho, r.perfil.desde, r.perfil.dias, r.perfil.conquistas, r.perfil.favoritos], ["b", 3, ["2027-01-01", "2027-01-02"], { a: 2, b: 7 }, { truco: 2, ludo: 1 }]);
// dois aparelhos jogaram depois da última vez: soma só a diferença de cada um
const b = p({ jogos: { truco: j(5, 150) }, favoritos: { truco: 1, ludo: 1 }, notas: { truco: 3 } });
assert.deepEqual(J(b, p({ jogos: { truco: j(6, 200, 9) } }), p({ jogos: { truco: j(7, 250, 7) } })).jogos, { truco: j(8, 300, 9) });
// repetir não muda nada
assert.ok(igual(junta(b, b, b), b));
// tirar e pôr, de um lado e do outro
r = J(b, p({ favoritos: { truco: 1, poker: 4 }, notas: { truco: 5 } }), p({ favoritos: { ludo: 1, uno: 2 }, notas: { truco: 3, ludo: 2 } }));
assert.deepEqual([r.favoritos, r.notas], [{ poker: 4, uno: 2 }, { truco: 5, ludo: 2 }]);
// tirou do histórico aqui; tirou lá
assert.deepEqual(J(b, p(), b).jogos, {});
assert.deepEqual(J(b, b, p()).jogos, {});
// nome e visual: vale quem mudou
r = junta(b, p({ cor: "y" }, "Bia"), p({ cor: "x", emblema: "raio" }));
assert.deepEqual([r.nome, r.perfil.cor, r.perfil.emblema], ["Bia", "y", "raio"]);
assert.ok(igual({ a: 1, b: [{ c: 2, d: 3 }] }, { b: [{ d: 3, c: 2 }], a: 1 }) && !igual({ a: 1 }, { a: 2 }));
"""


if __name__ == "__main__":
    unittest.main()
