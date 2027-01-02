"""As fichas dos jogos, as imagens delas e a combinação com a lista de jogos do servidor."""
import ast
import datetime
import json
import re
import sys
import unittest
from pathlib import Path

RAIZ = Path(__file__).parents[1]
sys.path.insert(0, str(RAIZ))
import vitrine

FICHAS = {a.stem: json.loads(a.read_text(encoding="utf-8")) for a in sorted((RAIZ / "vitrine/jogos").glob("*.json"))}
CAMPOS = {"id", "nome", "titulo", "cor", "ordem", "resumo", "descricao", "comoJogar", "destaques", "categorias", "jogadores", "modos", "abre", "rota", "adicionado", "telas", "apelidos"}
PROPRIAS = {"rabisco", "vigilia"}  # têm página própria e não estão em NOMES nem em DE_FORA


def do_servidor(*nomes):
    """Lê as listas direto do código: importar o servidor ligaria o site inteiro."""
    achados = {}
    for no in ast.parse((RAIZ / "sala_de_jogos.py").read_text(encoding="utf-8")).body:
        if isinstance(no, ast.Assign) and isinstance(no.targets[0], ast.Name) and no.targets[0].id in nomes:
            achados[no.targets[0].id] = ast.literal_eval(no.value)
    return [achados[n] for n in nomes]


NOMES, DE_FORA, GUARDADOS = do_servidor("NOMES", "DE_FORA", "GUARDADOS")


class TesteFichas(unittest.TestCase):
    def test_campos(self):
        for nome, f in FICHAS.items():
            with self.subTest(nome):
                self.assertEqual(set(f), CAMPOS)
                self.assertEqual(f["id"], nome)
                for campo in ("nome", "resumo", "descricao"):
                    self.assertIsInstance(f[campo], str)
                    self.assertTrue(f[campo].strip(), campo)
                for campo in ("titulo", "comoJogar", "destaques"):
                    self.assertTrue(f[campo] and all(isinstance(x, str) and x.strip() for x in f[campo]), campo)
                self.assertIs(type(f["ordem"]), int)
                self.assertRegex(f["cor"], r"\A#[0-9a-fA-F]{6}\Z")
                datetime.date.fromisoformat(f["adicionado"])

    def test_ordem_nao_repete(self):
        self.assertEqual(len({f["ordem"] for f in FICHAS.values()}), len(FICHAS))

    def test_categorias(self):
        for nome, f in FICHAS.items():
            with self.subTest(nome):
                self.assertTrue(f["categorias"])
                self.assertLessEqual(set(f["categorias"]), set(vitrine.CATEGORIAS))

    def test_jogadores(self):
        for nome, f in FICHAS.items():
            with self.subTest(nome):
                j = f["jogadores"]
                self.assertTrue(type(j["min"]) is type(j["max"]) is int)
                self.assertTrue(1 <= j["min"] <= j["max"], j)
                self.assertTrue(j["texto"].strip(), "falta o texto de jogadores")

    def test_como_abre(self):
        for nome, f in FICHAS.items():
            with self.subTest(nome):
                self.assertTrue(f["modos"])
                self.assertLessEqual(set(f["modos"]), {"sozinho", "amigos", "presencial"})
                self.assertIn(f["abre"], ("sala", "rota", "presencial"))
                self.assertEqual(f["abre"] == "sala", nome in NOMES)
                self.assertEqual(f["abre"] != "sala", isinstance(f["rota"], str) and f["rota"].startswith("/"))

    def test_capas(self):
        for nome, f in FICHAS.items():
            with self.subTest(nome):
                for arquivo in (f"{nome}.webp", f"{nome}-g.webp"):
                    self.confere_webp("capas", arquivo)

    def test_telas(self):
        for nome, f in FICHAS.items():
            with self.subTest(nome):
                if nome not in GUARDADOS:
                    self.assertTrue(f["telas"], "sem nenhuma tela")
                for t in f["telas"]:
                    self.assertTrue(t["alt"].strip())
                    self.confere_webp("telas", t["arquivo"])

    def confere_webp(self, pasta, arquivo):
        caminho = RAIZ / "vitrine" / pasta / arquivo
        self.assertTrue(caminho.is_file(), f"falta {pasta}/{arquivo}")
        dados = caminho.read_bytes()
        self.assertEqual((dados[:4], dados[8:12]), (b"RIFF", b"WEBP"), arquivo)

    def test_servidor_e_fichas_combinam(self):
        self.assertEqual(set(FICHAS), set(NOMES) | set(DE_FORA) | PROPRIAS)

    def test_destaques_existem(self):
        self.assertLessEqual(set(vitrine.DESTAQUES), set(FICHAS))


class TesteMontagem(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.v = vitrine.Vitrine(GUARDADOS)

    def test_escondido_nao_aparece(self):
        catalogo = json.loads(self.v.arquivos["js/catalogo.js"][1].decode().removeprefix("export default "))
        self.assertEqual({j["id"] for j in catalogo["jogos"]}, set(FICHAS) - set(GUARDADOS))
        for escondido in GUARDADOS:
            self.assertEqual(self.v.acompanha(escondido), "")

    def test_moldes_sem_sobra(self):
        pagina = self.v.pagina("index", SALA="AB234", MINHA="sim", CONTA="sim")
        self.assertNotRegex(pagina, r"%[A-Z]+%")
        self.assertIn('data-sala="AB234"', pagina)

    def test_amigos_no_menu(self):
        """A aba da turma virou Amigos, no topo e na barra de baixo, e todo arquivo que a página adianta existe."""
        pagina = self.v.pagina("index", SALA="", MINHA="", CONTA="")
        self.assertEqual(pagina.count('href="#/amigos" data-para="amigos"'), 2)
        self.assertNotIn("#/turma", pagina)
        for nome in re.findall(r'href="/vitrine/\w+/(js/[\w.]+)"', pagina):
            self.assertIn(nome, self.v.arquivos)

    def test_versao_muda_com_o_conteudo_e_so_com_ele(self):
        outra = vitrine.Vitrine((*GUARDADOS, "truco"))
        self.assertNotEqual(outra.versao, self.v.versao)
        self.assertEqual(outra.versao_imagens, self.v.versao_imagens)
        self.assertEqual(vitrine.Vitrine(GUARDADOS).versao, self.v.versao)


if __name__ == "__main__":
    unittest.main()
