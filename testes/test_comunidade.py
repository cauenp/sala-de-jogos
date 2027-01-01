"""A contagem da turma: repetir não soma, nota só de quem jogou, limites e o arquivo."""
import io
import json
import os
import sqlite3
import sys
import tempfile
import threading
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).parents[1]))
import comunidade

A, B = "a" * 32, "b" * 32


def pedido(aparelho=A, **jogos):
    return {"aparelho": aparelho, "jogos": jogos}


class Visita:
    """Um pedido de mentira, com só o que atende() usa."""
    def __init__(self, corpo=b"", metodo="POST", **cabecalhos):
        self.command, self.rfile, self.client_address = metodo, io.BytesIO(corpo), ("9.9.9.9", 1)
        self.headers = {"Content-Type": "application/json", "Content-Length": str(len(corpo)), **{k.replace("_", "-"): v for k, v in cabecalhos.items()}}

    def envia(self, corpo, codigo=200):
        self.corpo, self.codigo = corpo, codigo


class TesteComunidade(unittest.TestCase):
    def setUp(self):
        pasta = tempfile.TemporaryDirectory()
        self.addCleanup(pasta.cleanup)
        self.arquivo = os.path.join(pasta.name, "nova", "vitrine.db")
        self.c = self.abre()

    def abre(self, arquivo=None):
        c = comunidade.Comunidade(arquivo or self.arquivo, {"truco", "ludo"})
        self.addCleanup(c.banco.close)
        return c

    def atende(self, *a, **k):
        v = Visita(*a, **k)
        self.c.atende(v)
        return v

    def test_repetir_nao_soma_em_dobro(self):
        for _ in range(3):
            self.assertEqual(self.c.recebe(pedido(truco=[2, 4]), "x")[1], 200)
        self.c.recebe(pedido(B, truco=[3, 5]), "x")
        self.assertEqual(self.c.resumo(), {"jogos": {"truco": {"pessoas": 2, "vezes": 5, "nota": 4.5, "notas": 2}}})

    def test_resumo_novo_toma_o_lugar_do_velho(self):
        self.c.recebe(pedido(truco=[2, 4], ludo=[1, 0]), "x")
        self.c.recebe(pedido(ludo=[2, 0]), "x")
        self.assertEqual(self.c.resumo(), {"jogos": {"ludo": {"pessoas": 1, "vezes": 2, "nota": None, "notas": 0}}})

    def test_nota_so_de_quem_jogou(self):
        self.c.recebe(pedido(truco=[0, 5], ludo=[1, 3]), "x")
        self.assertEqual(list(self.c.resumo()["jogos"]), ["ludo"])

    def test_jogo_desconhecido_e_ignorado(self):
        self.c.recebe(pedido(nada=[3, 5], truco=[1, 0]), "x")
        self.assertEqual(list(self.c.resumo()["jogos"]), ["truco"])

    def test_vezes_tem_maximo(self):
        self.c.recebe(pedido(truco=[10 ** 300, 0]), "x")
        self.assertEqual(self.c.resumo()["jogos"]["truco"]["vezes"], comunidade.MAX_VEZES)

    def test_aparelhos_novos_por_endereco(self):
        with mock.patch.object(comunidade, "NOVOS_POR_HORA", 1):
            self.assertEqual(self.c.recebe(pedido(truco=[1, 0]), "x")[1], 200)
            self.assertEqual(self.c.recebe(pedido(B, truco=[1, 0]), "x")[1], 429)
            self.assertEqual(self.c.recebe(pedido(truco=[2, 0]), "x")[1], 200)  # quem já era conhecido continua
            self.assertEqual(self.c.recebe(pedido(B, truco=[1, 0]), "y")[1], 200)

    def test_endereco_forjado_nao_fura_o_limite(self):
        corpos = [json.dumps(pedido(f"{i:032x}", truco=[1, 0])).encode() for i in range(2)]
        with mock.patch.object(comunidade, "NOVOS_POR_HORA", 1):
            codigos = [self.atende(c, X_Forwarded_For=f"1.1.1.{i}, 7.7.7.7", Cf_Connecting_Ip="7.7.7.7").codigo for i, c in enumerate(corpos)]
        self.assertEqual(codigos, [200, 429])

    def test_cheio_sai_o_mais_antigo_com_o_uso_dele(self):
        with mock.patch.object(comunidade, "MAX_APARELHOS", 1), mock.patch.object(comunidade.time, "time", side_effect=[1, 2]):
            self.c.recebe(pedido(truco=[9, 0]), "x")
            self.c.recebe(pedido(B, truco=[1, 0]), "x")
        self.assertEqual(self.c.resumo()["jogos"]["truco"]["vezes"], 1)

    def test_fica_no_arquivo(self):
        self.c.recebe(pedido(truco=[2, 4]), "x")
        self.assertEqual(self.abre().resumo(), self.c.resumo())

    def test_varios_ao_mesmo_tempo(self):
        erros = []

        def manda(i):
            try:
                for _ in range(3):
                    self.c.recebe(pedido(f"{i:032x}", truco=[2, 4]), i)
                    self.c.resumo()
            except Exception as x:
                erros.append(x)
        fios = [threading.Thread(target=manda, args=(i,)) for i in range(12)]
        for f in fios:
            f.start()
        for f in fios:
            f.join()
        self.assertEqual(erros, [])
        self.assertEqual(self.c.resumo()["jogos"]["truco"], {"pessoas": 12, "vezes": 24, "nota": 4.0, "notas": 12})

    def test_corpo_malicioso_da_400(self):
        certo = json.dumps(pedido(truco=[1, 0])).encode()
        for corpo in (b"", b"[]", b"null", b"1", b'"x"', b"{}", b"\xff\xfe", b"[" * 7990, b"[" * 3900 + b"]" * 3900, certo + b" " * comunidade.MAIOR_PEDIDO,
                      *(json.dumps(d).encode() for d in (
                          {"aparelho": [A], "jogos": {}}, {"aparelho": A + "\n", "jogos": {}}, {"aparelho": A.upper(), "jogos": {}}, {"aparelho": A, "jogos": []},
                          pedido(truco=None), pedido(truco=1), pedido(truco="ab"), pedido(truco=[1]), pedido(truco=[1, 2, 3]), pedido(truco=[True, 0]),
                          pedido(truco=[1, True]), pedido(truco=[1.5, 0]), pedido(truco=[float("nan"), 0]), pedido(truco=[-1, 0]), pedido(truco=[1, 6]), pedido(truco=[1, -1]))),
                      b'{"aparelho":"' + A.encode() + b'","jogos":{"truco":[' + b"9" * 5000 + b",0]}}"):
            with self.subTest(corpo[:60]):
                self.assertEqual(self.atende(corpo).codigo, 400)
        self.assertEqual(self.atende(certo, Content_Length="abc").codigo, 400)
        self.assertEqual(self.atende(certo, Content_Length="-1").codigo, 400)
        self.assertEqual(self.atende(certo, Content_Type="text/plain").codigo, 400)  # outro site não consegue mandar em nome do visitante
        self.assertEqual(self.c.resumo(), {"jogos": {}})

    def test_arquivo_estragado_ou_pasta_impossivel_usa_a_memoria(self):
        estragado = self.arquivo + ".ruim"
        Path(estragado).write_bytes(b"isto nao e um banco de dados" * 100)
        for arquivo in (estragado, os.path.join(estragado, "dentro", "x.db"), os.path.dirname(self.arquivo)):
            with self.subTest(arquivo), redirect_stdout(io.StringIO()) as saida:
                c = self.abre(arquivo)
                c.recebe(pedido(truco=[1, 0]), "x")
                self.assertEqual(c.resumo()["jogos"]["truco"]["vezes"], 1)
                self.assertIn("memória", saida.getvalue())

    def test_banco_travado_responde_503_e_depois_volta(self):
        self.c.banco.execute("PRAGMA busy_timeout=10")
        outro = sqlite3.connect(self.arquivo, isolation_level=None)
        self.addCleanup(outro.close)
        outro.execute("BEGIN EXCLUSIVE")
        corpo = json.dumps(pedido(truco=[1, 0])).encode()
        self.assertEqual(self.atende(corpo).codigo, 503)
        self.assertEqual(self.atende(metodo="GET").codigo, 503)
        outro.execute("COMMIT")
        self.assertEqual(self.atende(corpo).codigo, 200)
        self.assertEqual(self.atende(metodo="GET").corpo["jogos"]["truco"]["vezes"], 1)


if __name__ == "__main__":
    unittest.main()
