"""De ponta a ponta: liga o site como na hospedagem, em uma porta livre, e confere as rotas."""
import gzip
import http.client
import json
import os
import re
import shutil
import signal
import socket
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path

RAIZ = Path(__file__).parents[1]
IMUTAVEL = "public, max-age=31536000, immutable"


class TesteSite(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        pasta = tempfile.TemporaryDirectory()
        cls.addClassCleanup(pasta.cleanup)
        with socket.socket() as s:
            s.bind(("127.0.0.1", 0))
            cls.porta = s.getsockname()[1]
        ambiente = {**os.environ, "PORT": str(cls.porta), "DATA_DIR": pasta.name, "TMPDIR": pasta.name, "DADOS_VITRINE": os.path.join(pasta.name, "vitrine.db"), "PYTHONDONTWRITEBYTECODE": "1"}
        ambiente.pop("RENDER_EXTERNAL_URL", None)
        cls.diario = open(os.path.join(pasta.name, "diario.txt"), "w+", encoding="utf-8")
        cls.addClassCleanup(cls.diario.close)
        cls.site = subprocess.Popen([sys.executable, str(RAIZ / "sala_de_jogos.py")], env=ambiente, cwd=pasta.name, stdout=cls.diario, stderr=subprocess.STDOUT, start_new_session=True)
        cls.addClassCleanup(cls.desliga)
        for _ in range(300):
            try:
                if cls.pede("/saude")[0] == 200:
                    return
            except OSError:
                pass
            if cls.site.poll() is not None:
                break
            time.sleep(.05)
        cls.diario.seek(0)
        raise AssertionError("o site não ligou:\n" + cls.diario.read())

    @classmethod
    def desliga(cls):
        try:
            os.killpg(cls.site.pid, signal.SIGKILL)  # o grupo inteiro: alguns jogos ligam um servidor em Node
        except ProcessLookupError:
            pass
        cls.site.wait()

    @classmethod
    def pede(cls, rota, corpo=None, metodo=None, **cabecalhos):
        """Devolve (código, cabeçalhos, conteúdo)."""
        c = http.client.HTTPConnection("127.0.0.1", cls.porta, timeout=15)
        cabecalhos = {k.replace("_", "-"): v for k, v in cabecalhos.items()}
        if corpo is not None:
            corpo = json.dumps(corpo)
            cabecalhos["Content-Type"] = "application/json"
        try:
            c.request(metodo or ("GET" if corpo is None else "POST"), rota, corpo, cabecalhos)
            r = c.getresponse()
            return r.status, r.headers, r.read()
        finally:
            c.close()

    def pagina(self, rota, **cabecalhos):
        codigo, cab, dados = self.pede(rota, **cabecalhos)
        self.assertEqual(codigo, 200, rota)
        self.assertTrue(cab["Content-Type"].startswith("text/html"), rota)
        self.assertEqual(cab["Cache-Control"], "no-store")
        return dados.decode()

    def confere_linha(self, pagina, jogo):
        linhas = re.findall(r'<script type="module" src="(/vitrine/\w+/js/jogador\.js)\?jogo=(\w+)"></script>', pagina)
        self.assertEqual([j for _, j in linhas], [jogo])
        self.assertEqual(self.pede(f"{linhas[0][0]}?jogo={jogo}")[1]["Cache-Control"], IMUTAVEL)

    def test_saude(self):
        codigo, _, dados = self.pede("/saude")
        self.assertEqual((codigo, json.loads(dados)), (200, {"ok": True}))

    def test_inicio_e_tudo_o_que_ele_carrega(self):
        inicio = self.pagina("/")
        arquivos = set(re.findall(r'(?:href|src)="(/vitrine/[^"]+)"', inicio))
        self.assertGreater(len(arquivos), 5)
        for a in arquivos:
            with self.subTest(a):
                codigo, cab, dados = self.pede(a)
                self.assertEqual((codigo, cab["Cache-Control"]), (200, IMUTAVEL))
                self.assertEqual(int(cab["Content-Length"]), len(dados))
                self.assertEqual(cab["X-Content-Type-Options"], "nosniff")
        imagens = re.search(r'data-imagens="([^"]+)"', inicio)[1]
        codigo, cab, dados = self.pede(imagens + "/capas/truco.webp", Accept_Encoding="gzip")
        self.assertEqual((codigo, cab["Content-Type"], cab["Cache-Control"], cab["Content-Encoding"]), (200, "image/webp", IMUTAVEL, None))
        self.assertEqual(dados, (RAIZ / "vitrine/capas/truco.webp").read_bytes())

    def test_gzip(self):
        for rota in ("/", re.search(r'href="(/vitrine/\w+/estilo\.css)"', self.pagina("/"))[1]):
            with self.subTest(rota):
                codigo, cab, menor = self.pede(rota, Accept_Encoding="gzip, br")
                self.assertEqual((codigo, cab["Content-Encoding"]), (200, "gzip"))
                self.assertEqual(gzip.decompress(menor), self.pede(rota)[2])
                if rota != "/":
                    self.assertEqual(cab["Vary"], "Accept-Encoding")

    def test_versao_velha_nao_fica_guardada(self):
        codigo, cab, _ = self.pede("/vitrine/0123456789/js/app.js")
        self.assertEqual((codigo, cab["Cache-Control"]), (200, "no-cache"))

    def test_arquivo_que_nao_existe(self):
        for nome in ("", "x", "x/nada.js", "x/../vitrine.py", "x/%2e%2e/vitrine.py", "x/js/../../comunidade.py", "x//etc/passwd", "x/jogos/truco.json"):
            with self.subTest(nome):
                self.assertEqual(self.pede("/vitrine/" + nome)[0], 404)

    def test_codigo_da_sala_nao_injeta(self):
        self.assertIn('data-sala="AB234"', self.pagina("/ab234"))
        for rota in ('/%22%3E%3Cscript%3E', '/"><b>', "/%SALA%", "/%MINHA%", "/ABCDEF"):
            with self.subTest(rota):
                self.assertIn('data-sala="" data-minha=""', self.pagina(rota))

    def test_head(self):
        codigo, _, dados = self.pede("/", metodo="HEAD")
        self.assertEqual((codigo, dados), (200, b""))

    def test_comunidade(self):
        meu = {"aparelho": "c" * 32, "jogos": {"truco": [2, 4], "dubla": [5, 5]}}
        for _ in range(2):
            self.assertEqual(self.pede("/comunidade", meu)[0], 200)
        codigo, cab, dados = self.pede("/comunidade?x=1")
        self.assertEqual((codigo, cab["Cache-Control"]), (200, "no-store"))
        self.assertEqual(json.loads(dados), {"jogos": {"truco": {"pessoas": 1, "vezes": 2, "nota": 4.0, "notas": 1}}})
        self.assertEqual(self.pede("/comunidade", ["nada"])[0], 400)

    def test_paginas_proprias_contam_a_partida(self):
        for rota, jogo in (("/desenho", "rabisco"), ("/vigilia/", "vigilia"), ("/top100", "top100")):
            with self.subTest(rota):
                self.confere_linha(self.pagina(rota), jogo)

    @unittest.skipUnless(shutil.which("node"), "precisa do Node")
    def test_jogos_em_node_contam_a_partida(self):
        for rota, jogo in (("/vida-em-sociedade/", "vida"), ("/donos-da-bola/", "donos")):
            with self.subTest(rota):
                self.confere_linha(self.pagina(rota), jogo)

    def test_partida_sozinho(self):
        codigo, cab, dados = self.pede("/sozinho", {"jogo": "truco"})
        self.assertEqual(codigo, 200)
        sala, biscoito = json.loads(dados)["sala"], cab["Set-Cookie"].split(";")[0]
        self.confere_linha(self.pagina("/" + sala, Cookie=biscoito), "truco")
        self.assertIn("url=/'", self.pagina("/" + sala))  # sem a prova de dono, volta para o início
        self.assertEqual(self.pede("/sozinho", {"jogo": "dubla"})[0], 400)


if __name__ == "__main__":
    unittest.main()
