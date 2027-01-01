"""A vitrine: a página inicial do site e tudo o que ela carrega da pasta vitrine/.

Cada jogo tem a própria ficha em vitrine/jogos/NOME.json. O catálogo que o navegador recebe é montado aqui,
na hora em que o site liga, e serve à página inicial, à sala da turma e à página de quem é convidado.
"""
import gzip
import hashlib
import json
from pathlib import Path

PASTA = Path(__file__).parent / "vitrine"
TIPOS = {".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".webp": "image/webp", ".woff2": "font/woff2"}
# A ordem importa: a folha de estilo única junta estes arquivos
ESTILOS = ("base", "pecas", "paginas")
CATEGORIAS = {"cartas": "Cartas", "tabuleiro": "Tabuleiro", "rapido": "Rápidos", "leilao": "Leilões", "carreira": "Carreiras",
              "esportes": "Esportes", "sobrevivencia": "Sobrevivência", "presencial": "No mesmo lugar"}
# Os jogos do banner principal, na ordem em que aparecem
DESTAQUES = ("vigilia", "donos", "bar", "conquista", "casarao")


def _marca(partes):
    """Um nome curto que muda quando o conteúdo muda. Com ele no endereço, o navegador guarda o arquivo para sempre."""
    return hashlib.sha256(b"".join(partes)).hexdigest()[:10]


def _le_jogos():
    fichas = [json.loads(a.read_text(encoding="utf-8")) for a in (PASTA / "jogos").glob("*.json")]
    return sorted(fichas, key=lambda f: f["ordem"])


class Vitrine:
    def __init__(self, escondidos=()):
        """escondidos: jogos que existem, mas ainda não aparecem no site."""
        self.jogos = [f for f in _le_jogos() if f["id"] not in escondidos]
        self.ids = frozenset(f["id"] for f in self.jogos)
        catalogo = {"jogos": self.jogos, "categorias": CATEGORIAS, "destaques": [d for d in DESTAQUES if d in self.ids]}
        codigo = {"estilo.css": "\n".join((PASTA / "css" / f"{n}.css").read_text(encoding="utf-8") for n in ESTILOS).encode(),
                  "sala.css": (PASTA / "css" / "sala.css").read_bytes(),  # só as páginas da sala usam
                  "js/catalogo.js": ("export default " + json.dumps(catalogo, ensure_ascii=False, separators=(",", ":"))).encode()}
        for pasta in ("js", "fontes"):
            codigo.update(self._pasta(pasta))
        imagens = {**self._pasta("capas"), **self._pasta("telas")}
        self.versao, self.versao_imagens = (_marca(d[n] for n in sorted(d)) for d in (codigo, imagens))
        self.arquivos = {n: (TIPOS[Path(n).suffix], dados, gzip.compress(dados, 9) if n.endswith((".css", ".js")) else None)
                         for n, dados in {**codigo, **imagens}.items()}
        self.capa = catalogo["destaques"][0]
        self.paginas = {a.stem: self._veste(a.read_text(encoding="utf-8")) for a in PASTA.glob("*.html")}

    @staticmethod
    def _pasta(nome):
        return {f"{nome}/{a.name}": a.read_bytes() for a in sorted((PASTA / nome).iterdir()) if a.suffix in TIPOS}

    def _veste(self, pagina):
        """Põe nos moldes o que só se sabe com o site ligado. %ANIMACOES% roda antes de tudo, por isso vai dentro da página."""
        return pagina.replace("%ANIMACOES%", self.arquivos["js/animacoes.js"][1].decode()) \
            .replace("%V%", "/vitrine/" + self.versao).replace("%IMAGENS%", "/vitrine/" + self.versao_imagens).replace("%CAPA%", self.capa)

    def pagina(self, nome, **trocas):
        texto = self.paginas[nome]
        for chave, valor in trocas.items():
            texto = texto.replace(f"%{chave}%", valor)
        return texto

    def acompanha(self, jogo):
        """A linha que cada página de jogo recebe: conta a partida no perfil deste aparelho e oferece a tela cheia."""
        return f'<script type="module" src="/vitrine/{self.versao}/js/jogador.js?jogo={jogo}"></script>' if jogo in self.ids else ""

    def entrega(self, h, rota):
        """Responde a /vitrine/VERSAO/arquivo."""
        versao, _, nome = rota[len("/vitrine/"):].partition("/")
        if nome not in self.arquivos:
            return h.envia({"erro": "Não encontrado"}, 404)
        tipo, dados, menor = self.arquivos[nome]
        h.send_response(200)
        h.send_header("Content-Type", tipo)
        if menor:
            h.send_header("Vary", "Accept-Encoding")
            if "gzip" in h.headers.get("Accept-Encoding", ""):
                dados = menor
                h.send_header("Content-Encoding", "gzip")
        h.send_header("Content-Length", str(len(dados)))
        # Uma página aberta antes da última atualização ainda pede a versão velha: recebe a nova, mas não guarda
        atual = versao in (self.versao, self.versao_imagens)
        h.send_header("Cache-Control", "public, max-age=31536000, immutable" if atual else "no-cache")
        h.send_header("X-Content-Type-Options", "nosniff")
        h.end_headers()
        if h.command != "HEAD":
            h.wfile.write(dados)
