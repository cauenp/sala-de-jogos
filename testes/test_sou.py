"""O Quem Sou Eu? de longe: turnos, respostas, palpites e, acima de tudo, não contar o personagem para o dono."""
import json
import sys
import types
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parents[1]))
import sala_de_jogos as site  # noqa: E402


class TesteSou(unittest.TestCase):
    def setUp(self):
        self.m = m = types.ModuleType("sou_teste")
        exec(site.compilado("sou"), m.__dict__)
        self.hora = 1000.0
        m.agora = lambda: self.hora
        m.zera()
        self.gente = [m.jogadores[m.novo_jogador(n)] for n in ("Ana", "Bia", "Caio")]
        m.acao_host({"acao": "comecar", "modo": "online", "tema": "herois"})
        for j, nome in zip(self.gente, ("Thor", "Hulk", "Homem-Aranha")):
            j["quem"] = nome

    def passa(self, segundos):
        """O tempo anda com todo mundo de tela aberta."""
        for _ in range(int(segundos)):
            self.hora += 1
            for j in self.gente:
                self.m.ve(j)
            self.m.anda()

    def da_vez(self):
        return self.m.quem(self.m.jogo["vez"])

    def outros(self):
        return [j for j in self.gente if j is not self.da_vez()]

    def responde(self, *votos):
        for j, v in zip(self.outros(), votos):
            self.m.acao(j, {"tipo": "responde", "v": v})
        self.passa(2)

    def test_ninguem_recebe_o_proprio_personagem(self):
        for j in self.gente:
            self.assertNotIn(f'"{j["quem"]}"', json.dumps(self.m.estado(j, False), ensure_ascii=False))
            self.assertEqual(sum(x[1] is not None for x in self.m.ve(j)["mesa"]), 2)
        self.assertTrue(all(x[1] is None for x in self.m.ve(None)["mesa"]))

    def test_sim_pergunta_de_novo_ate_tres_vezes(self):
        j = self.da_vez()
        for _ in range(3):
            self.assertIs(self.da_vez(), j)
            self.m.acao(j, {"tipo": "pergunta", "v": "Eu sei voar?"})
            self.responde("sim", "sim")
            self.assertEqual(self.m.jogo["perg"]["r"], "sim")
            self.passa(5)
        self.assertIsNot(self.da_vez(), j)

    def test_nao_passa_a_vez_e_empate_depende(self):
        j = self.da_vez()
        self.m.acao(j, {"tipo": "pergunta", "v": "Sou vilão?"})
        self.responde("nao", "nao")
        self.passa(5)
        self.assertIsNot(self.da_vez(), j)
        self.m.acao(self.da_vez(), {"tipo": "pergunta", "v": "Sou forte?"})
        self.responde("sim", "nao")
        self.assertEqual(self.m.jogo["perg"]["r"], "depende")

    def test_palpites(self):
        j = self.da_vez()
        errado = next(n for n in ("Batman", "Coringa", "Flash") if self.m.simples(n) in {self.m.simples(x[0]) for x in self.m.TEMAS["herois"][1]})
        self.m.acao(j, {"tipo": "palpite", "v": errado})       # outro nome do tema: nem precisa votar
        self.assertEqual((self.m.jogo["fase"], self.m.jogo["perg"]["r"], j["erros"]), ("mostra", "errado", 1))
        self.passa(5)
        k = self.da_vez()
        self.m.acao(k, {"tipo": "palpite", "v": "aquele lá"})    # escrito de outro jeito: a turma decide
        self.assertEqual(self.m.jogo["fase"], "responde")
        self.responde("certo", "certo")
        self.assertEqual(k["pos"], 1)
        self.passa(7)
        u = self.da_vez()
        self.m.acao(u, {"tipo": "palpite", "v": " o " + u["quem"].upper().replace("-", " ") + "!"})
        self.assertEqual((self.m.jogo["perg"]["r"], u["pos"]), ("certo", 2))
        self.passa(7)
        self.assertEqual(self.m.jogo["fase"], "resultado")
        self.assertEqual(sorted(x["pontos"] for x in self.gente), [0, 1, 2])

    def test_quem_saiu_nao_trava_a_turma(self):
        some = self.da_vez()
        self.gente.remove(some)
        self.passa(75)
        self.assertIsNot(self.da_vez(), some)
        self.m.acao(self.da_vez(), {"tipo": "pergunta", "v": "Sou humano?"})
        self.m.acao(self.outros()[0], {"tipo": "responde", "v": "nao"})
        self.passa(2)
        self.assertEqual(self.m.jogo["fase"], "mostra")     # não esperou quem saiu

    def test_desistencia_chegada_no_meio_e_fim(self):
        novo = self.m.jogadores[self.m.novo_jogador("Duda")]
        self.gente.append(novo)
        self.assertTrue(novo["quem"])
        self.assertIn(novo["id"], self.m.jogo["ordem"])
        for j in self.gente[:3]:
            self.m.acao(j, {"tipo": "desisto"})
        self.assertEqual(self.m.jogo["fase"], "resultado")
        self.m.acao_host({"acao": "outra", "tema": "animais"})
        self.assertEqual((self.m.jogo["fase"], self.m.jogo["rodada"]), ("vez", 2))

    def test_no_mesmo_lugar_continua_igual(self):
        self.m.volta_para_sala()
        self.m.acao_host({"acao": "comecar", "modo": "junto", "tema": "herois"})
        self.assertEqual(self.m.jogo["fase"], "vira")
        self.assertNotIn("meu", self.m.ve(self.gente[0]))
        self.passa(6)
        self.assertEqual(self.m.jogo["fase"], "joga")
        self.m.acao(self.gente[0], {"tipo": "acertou"})
        self.m.acao(self.gente[1], {"tipo": "desisto"})
        self.passa(9)
        self.assertEqual(self.m.jogo["fase"], "resultado")


if __name__ == "__main__":
    unittest.main()
