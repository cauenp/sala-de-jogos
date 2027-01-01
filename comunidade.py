"""O que a turma toda joga e a nota de cada jogo, sem cadastro e sem inventar número.

Cada aparelho guarda o próprio perfil no navegador e manda um resumo para cá: quantas vezes abriu cada jogo e a nota
que deu. O resumo é sempre o total, e não a diferença: mandar duas vezes não conta em dobro, e se a hospedagem apagar
o arquivo (o plano grátis do Render apaga a cada reinício), os números voltam conforme as pessoas visitam o site.
Para não depender disso, basta apontar a variável DADOS_VITRINE para um disco que não se apaga.
"""
import json
import os
import re
import sqlite3
import threading
import time

MAIOR_PEDIDO = 8000
MAX_APARELHOS = 50_000
MAX_VEZES = 500          # o máximo que um aparelho soma em um jogo
NOVOS_POR_HORA = 40      # aparelhos novos por endereço de internet; uma escola ou família inteira cabe aqui
VALE = 20                # segundos em que o resultado somado é reaproveitado


class Comunidade:
    def __init__(self, arquivo, jogos):
        self.jogos, self.trava = frozenset(jogos), threading.Lock()
        self.novos = {}          # endereço de internet -> horários dos aparelhos novos
        self.somado = (0.0, None)
        try:
            os.makedirs(os.path.dirname(os.path.abspath(arquivo)), exist_ok=True)
            self._abre(arquivo)
        except (OSError, sqlite3.Error) as x:  # pasta sem permissão ou arquivo estragado: os jogos não dependem disto
            print(f"Não consegui abrir {arquivo} ({x}). Os números da turma ficam só na memória.", flush=True)
            self._abre(":memory:")

    def _abre(self, arquivo):
        self.banco = sqlite3.connect(arquivo, check_same_thread=False)
        self.banco.executescript("""
            CREATE TABLE IF NOT EXISTS aparelho(id TEXT PRIMARY KEY, visto INTEGER NOT NULL);
            CREATE TABLE IF NOT EXISTS uso(aparelho TEXT NOT NULL REFERENCES aparelho(id) ON DELETE CASCADE, jogo TEXT NOT NULL,
                vezes INTEGER NOT NULL, nota INTEGER NOT NULL, PRIMARY KEY(aparelho, jogo)) WITHOUT ROWID;
            CREATE INDEX IF NOT EXISTS visto ON aparelho(visto);
        """)
        self.banco.execute("PRAGMA foreign_keys=ON")

    def resumo(self):
        """Por jogo: quantos aparelhos jogaram, quantas vezes no total, a nota média e quantas notas."""
        with self.trava:
            quando, pronto = self.somado
            if pronto is None or time.monotonic() - quando > VALE:
                linhas = self.banco.execute("SELECT jogo, SUM(vezes>0), SUM(vezes), AVG(NULLIF(nota,0)), SUM(nota>0) FROM uso GROUP BY jogo").fetchall()
                pronto = {"jogos": {j: {"pessoas": p, "vezes": v, "nota": round(n, 1) if n else None, "notas": q} for j, p, v, n, q in linhas if j in self.jogos}}
                self.somado = time.monotonic(), pronto
            return pronto

    def _confere(self, d):
        aparelho, jogos = d["aparelho"], d["jogos"]
        if not isinstance(aparelho, str) or not re.fullmatch(r"[0-9a-f]{32}", aparelho) or not isinstance(jogos, dict):
            raise ValueError
        uso = {}
        for jogo, (vezes, nota) in jogos.items():
            if type(vezes) is not int or type(nota) is not int or vezes < 0 or not 0 <= nota <= 5:
                raise ValueError
            if jogo in self.jogos and vezes:  # só dá nota quem jogou
                uso[jogo] = min(vezes, MAX_VEZES), nota
        return aparelho, uso

    def recebe(self, d, de_onde):
        """Troca o resumo guardado deste aparelho pelo que chegou. Devolve (resposta, código)."""
        aparelho, uso = self._confere(d)
        with self.trava, self.banco:
            agora = time.monotonic()
            if not self.banco.execute("SELECT 1 FROM aparelho WHERE id=?", (aparelho,)).fetchone():
                if not uso:
                    return {"ok": True}, 200
                self.novos = {q: h for q, h in self.novos.items() if agora - h[-1] < 3600}
                horas = [x for x in self.novos.get(de_onde, []) if agora - x < 3600]
                if len(horas) >= NOVOS_POR_HORA:
                    return {"erro": "Muitos aparelhos novos neste endereço. Tente mais tarde."}, 429
                self.novos[de_onde] = horas + [agora]
                cheio = self.banco.execute("SELECT COUNT(*) FROM aparelho").fetchone()[0] - MAX_APARELHOS + 1
                if cheio > 0:  # sai quem não aparece há mais tempo
                    self.banco.execute("DELETE FROM aparelho WHERE id IN (SELECT id FROM aparelho ORDER BY visto LIMIT ?)", (cheio,))
            self.banco.execute("INSERT INTO aparelho VALUES(?,?) ON CONFLICT(id) DO UPDATE SET visto=excluded.visto", (aparelho, int(time.time())))
            self.banco.execute("DELETE FROM uso WHERE aparelho=?", (aparelho,))
            self.banco.executemany("INSERT INTO uso VALUES(?,?,?,?)", [(aparelho, j, v, n) for j, (v, n) in uso.items()])
            self.somado = (0.0, None)
        return {"ok": True}, 200

    def atende(self, h):
        """GET /comunidade devolve o resumo; POST /comunidade guarda o deste aparelho."""
        try:
            if h.command != "POST":
                return h.envia(self.resumo())
            tamanho = int(h.headers.get("Content-Length", 0))
            if not 0 < tamanho <= MAIOR_PEDIDO or h.headers.get("Content-Type") != "application/json":
                raise ValueError
            d = json.loads(h.rfile.read(tamanho))
            # O começo do X-Forwarded-For é o que o visitante quiser escrever; o Cf-Connecting-Ip é a Cloudflare, na frente do Render e do link da sala, que escreve
            de_onde = h.headers.get("Cf-Connecting-Ip") or h.headers.get("X-Forwarded-For", h.client_address[0]).split(",")[0].strip()
            resposta, codigo = self.recebe(d, de_onde)
        except (ValueError, KeyError, TypeError, RecursionError):
            resposta, codigo = {"erro": "Pedido inválido"}, 400
        except sqlite3.Error:
            resposta, codigo = {"erro": "Os números da turma estão fora do ar agora."}, 503
        h.envia(resposta, codigo)
