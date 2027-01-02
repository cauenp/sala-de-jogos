"""Entrar com a conta Google, para o perfil acompanhar a pessoa em qualquer aparelho. É opcional: sem conta, nada muda.

O Google diz quem é a pessoa e o Supabase guarda o perfil dela. Daqui só sai um código calculado a partir da conta:
nem o e-mail nem o nome do Google são guardados. Enquanto faltar alguma das variáveis abaixo, o botão não aparece.

    GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, SUPABASE_URL, SUPABASE_SECRET_KEY, SEGREDO
    e o endereço do site, que no Render já vem em RENDER_EXTERNAL_URL (ou em SITE_URL, para usar outro)
"""
import base64
import hashlib
import hmac
import json
import re
import secrets
import time
import urllib.error
import urllib.request
from urllib.parse import parse_qs, urlencode, urlsplit

from amigos import Amigos, ForaDoAr, Recusa, SemConta

GOOGLE_ENTRADA = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TROCA = "https://oauth2.googleapis.com/token"
MAIOR_PERFIL = 60_000
DIAS = 180              # quanto tempo a pessoa continua dentro sem voltar ao site
DEZ_MINUTOS = 600       # para escolher a conta na tela do Google
DOZE_HORAS = 12 * 3600  # o crachá que liga o jogador à conta dentro das salas


def _b64(dados):
    return base64.urlsafe_b64encode(dados).decode().rstrip("=")


def _busca(pedido):
    try:
        with urllib.request.urlopen(pedido, timeout=10) as r:
            texto = r.read()
        return json.loads(texto) if texto else None
    except (OSError, ValueError) as x:
        # Só o tipo do erro vai para o registro: o endereço e a resposta podem trazer dados da pessoa
        print("Contas: falha em", urlsplit(pedido.full_url).hostname, getattr(x, "code", type(x).__name__), flush=True)
        raise ForaDoAr from x


class Contas:
    def __init__(self, ambiente):
        v = lambda nome: (ambiente.get(nome) or "").strip()
        self.cliente, self.senha = v("GOOGLE_CLIENT_ID"), v("GOOGLE_CLIENT_SECRET")
        self.banco, self.chave = v("SUPABASE_URL").rstrip("/"), v("SUPABASE_SECRET_KEY")
        self.site = (v("SITE_URL") or v("RENDER_EXTERNAL_URL")).rstrip("/")
        self.segredo = v("SEGREDO").encode()
        self.ligada = all((self.cliente, self.senha, self.banco, self.chave, self.site, self.segredo))
        self.sala_aberta = lambda codigo: False  # quem liga é o site, que conhece as salas
        self.amigos = Amigos(self)

    # ---------- Os biscoitos ----------
    def _assina(self, tipo, *partes):
        texto = ".".join(partes)
        return texto + "." + hmac.new(self.segredo, f"{tipo}:{texto}".encode(), hashlib.sha256).hexdigest()

    def _le_biscoito(self, h, tipo):
        """As partes de um biscoito que este site escreveu e que ainda vale. A primeira é sempre a validade."""
        m = re.search(rf"(?:^|;\s*){tipo}=([\w.-]+)", h.headers.get("Cookie") or "")
        return self._le_assinado(tipo, m[1]) if m else None

    def _le_assinado(self, tipo, texto):
        partes = texto.split(".")[:-1]
        if not partes or not hmac.compare_digest(texto.encode(), self._assina(tipo, *partes).encode()) or int(partes[0]) < time.time():
            return None
        return partes[1:]

    def _biscoito(self, tipo, segundos, *partes):
        valor = self._assina(tipo, str(int(time.time()) + segundos), *partes) if segundos else ""
        return f"{tipo}={valor}; Path=/conta; Max-Age={segundos}; HttpOnly; SameSite=Lax" + ("; Secure" if self.site.startswith("https:") else "")

    # ---------- Para as salas ----------
    def _cracha(self, quem):
        """O biscoito da conta só chega em /conta. O crachá é o que as salas recebem, e não abre a conta de ninguém."""
        ate = int(time.time()) + DOZE_HORAS
        return {"cracha": self._assina("cracha", str(ate), quem), "ate": ate * 1000}

    def le_cracha(self, texto):
        """A conta de um crachá que este site escreveu e que ainda vale, ou None."""
        if not self.ligada or not isinstance(texto, str) or not re.fullmatch(r"[0-9]{1,12}\.[0-9a-f]{64}\.[0-9a-f]{64}", texto):
            return None
        partes = self._le_assinado("cracha", texto)
        return partes[0] if partes else None

    def soma_vitoria(self, ids):
        """Mais uma vitória no total de cada conta. Volta na hora e grava em segundo plano."""
        if self.ligada:
            self.amigos.soma_vitoria(ids)

    # ---------- O Supabase ----------
    def _tabela(self, metodo, filtro, corpo=None, prefere=""):
        cabecalhos = {"apikey": self.chave, "Content-Type": "application/json", "User-Agent": "servidor/1.0"}
        if self.chave.startswith("eyJ"):  # as chaves antigas do Supabase vão também aqui; as novas não podem
            cabecalhos["Authorization"] = "Bearer " + self.chave
        if prefere:
            cabecalhos["Prefer"] = prefere
        dados = None if corpo is None else json.dumps(corpo).encode()
        return _busca(urllib.request.Request(f"{self.banco}/rest/v1/contas?{urlencode(filtro)}", dados, cabecalhos, method=metodo))

    def _le(self, quem):
        linhas = self._tabela("GET", {"id": "eq." + quem, "select": "versao,marca,nome,perfil"})
        if not linhas:
            raise SemConta
        return linhas[0]

    def _guarda(self, quem, d):
        """Só grava por cima da versão que o aparelho leu. Se outro gravou antes, devolve None e ele junta de novo."""
        novo = {"versao": d["versao"] + 1, "marca": d["marca"], "nome": d["nome"], "perfil": d["perfil"]}
        linhas = self._tabela("PATCH", {"id": "eq." + quem, "versao": f"eq.{d['versao']}", "select": "versao"}, novo, "return=representation")
        if linhas:
            return novo["versao"]
        self._le(quem)  # a conta ainda existe?
        return None

    # ---------- O Google ----------
    def _entrar(self, h):
        casa = urlsplit(self.site).netloc
        if h.headers.get("Host", "").lower() != casa.lower():  # o Google só devolve a pessoa para o endereço principal
            return self._vai(h, self.site + "/conta/entrar")
        estado, unico, verifica = (secrets.token_urlsafe(32) for _ in range(3))
        pedido = {"client_id": self.cliente, "redirect_uri": self.site + "/conta/volta", "response_type": "code", "scope": "openid email",
                  "state": estado, "nonce": unico, "code_challenge": _b64(hashlib.sha256(verifica.encode()).digest()),
                  "code_challenge_method": "S256", "prompt": "select_account", "hl": "pt-BR"}
        self._vai(h, GOOGLE_ENTRADA + "?" + urlencode(pedido), self._biscoito("entrada", DEZ_MINUTOS, estado, unico, verifica))

    def _volta(self, h, busca):
        limpa, pedido = self._biscoito("entrada", 0), {k: v[0] for k, v in parse_qs(busca).items()}
        if pedido.get("error") == "access_denied":
            return self._vai(h, "/#/perfil", limpa)
        partes = self._le_biscoito(h, "entrada")
        if not partes or not pedido.get("code") or not hmac.compare_digest(partes[0].encode(), pedido.get("state", "").encode()):
            return self._vai(h, "/#/perfil?conta=venceu", limpa)
        try:
            quem = self._quem_e(pedido["code"], *partes[1:])
            self._tabela("POST", {"on_conflict": "id"}, {"id": quem}, "resolution=ignore-duplicates,return=minimal")
        except ForaDoAr:
            return self._vai(h, "/#/perfil?conta=falhou", limpa)
        self._vai(h, "/#/perfil?conta=entrou", limpa, self._biscoito("conta", DIAS * 86400, quem))

    def _quem_e(self, codigo, unico, verifica):
        """Troca o código do Google pela identidade da pessoa. A resposta vem direto do Google, por HTTPS."""
        r = _busca(urllib.request.Request(GOOGLE_TROCA, urlencode({
            "code": codigo, "client_id": self.cliente, "client_secret": self.senha, "redirect_uri": self.site + "/conta/volta",
            "grant_type": "authorization_code", "code_verifier": verifica}).encode(), {"User-Agent": "servidor/1.0"}))
        try:
            meio = r["id_token"].split(".")[1]
            d = json.loads(base64.urlsafe_b64decode(meio + "=" * (-len(meio) % 4)))
            certo = d["iss"] in ("https://accounts.google.com", "accounts.google.com") and d["aud"] == self.cliente and d["exp"] > time.time() and d["nonce"] == unico
            if not certo or not isinstance(d["sub"], str) or not d["sub"]:
                raise ValueError
        except (ValueError, KeyError, TypeError, IndexError, AttributeError) as x:
            raise ForaDoAr from x
        return hashlib.sha256(("google:" + d["sub"]).encode()).hexdigest()

    # ---------- As respostas ----------
    @staticmethod
    def _vai(h, para, *biscoitos):
        h.send_response(302)
        h.send_header("Location", para)
        h.send_header("Content-Length", "0")
        h.send_header("Cache-Control", "no-store")
        h.send_header("Referrer-Policy", "no-referrer")
        for b in biscoitos:
            h.send_header("Set-Cookie", b)
        h.end_headers()

    def _quem(self, h):
        partes = self._le_biscoito(h, "conta")
        if not partes:
            raise SemConta
        return partes[0]

    @staticmethod
    def _confere(h):
        """O corpo de um POST. Só aceita JSON: assim outro site não consegue mandar nada em nome da pessoa."""
        tamanho = int(h.headers.get("Content-Length", 0))
        if not 0 < tamanho <= MAIOR_PERFIL or h.headers.get("Content-Type") != "application/json":
            raise ValueError
        d = json.loads(h.rfile.read(tamanho))
        if not isinstance(d, dict):
            raise ValueError
        return d

    def atende(self, h, rota, busca=""):
        """Tudo o que começa com /conta. Devolve sempre JSON, menos a ida e a volta do Google."""
        if not self.ligada:
            return h.envia({"erro": "Este site ainda não tem contas."}, 404)
        try:
            if h.command == "GET" and rota == "/conta/entrar":
                return self._entrar(h)
            if h.command == "GET" and rota == "/conta/volta":
                return self._volta(h, busca)
            if h.command == "GET" and rota == "/conta":
                quem = self._quem(h)
                linha = self._le(quem)
                h.biscoito = self._biscoito("conta", DIAS * 86400, quem)  # cada visita renova o prazo
                return h.envia({"quem": quem[:16], **linha})
            if h.command == "GET" and rota == "/conta/cracha":
                quem = self._quem(h)
                try:
                    self._le(quem)  # a conta ainda existe?
                except ForaDoAr:
                    pass  # o crachá não depende do banco
                return h.envia(self._cracha(quem))
            if h.command == "GET" and rota in ("/conta/amigos", "/conta/novidades"):
                return h.envia(self.amigos.atende(rota.removeprefix("/conta/"), self._quem(h)))
            de_amigos = rota in ("/conta/amigos/pedir", "/conta/amigos/aceitar", "/conta/amigos/recusar", "/conta/amigos/tirar", "/conta/amigos/chamar")
            if h.command != "POST" or not de_amigos and rota not in ("/conta", "/conta/sair", "/conta/apagar"):
                return h.envia({"erro": "Não encontrado"}, 404)
            d = self._confere(h)
            if rota == "/conta/sair":
                h.biscoito = self._biscoito("conta", 0)
                return h.envia({"ok": True})
            quem = self._quem(h)
            if rota == "/conta/apagar":
                self.amigos.apaga_conta(quem)
                h.biscoito = self._biscoito("conta", 0)
                return h.envia({"ok": True})
            if de_amigos:
                return h.envia(self.amigos.atende(rota.removeprefix("/conta/"), quem, d))
            if type(d["versao"]) is not int or not 0 <= d["versao"] < 2 ** 31 - 1 or not isinstance(d["perfil"], dict) or not re.fullmatch(r"[0-9a-f]{32}", d["marca"]) \
                    or len(d["nome"]) > 14 or "\\u0000" in json.dumps(d):
                raise ValueError
            versao = self._guarda(quem, d)
            h.envia({"versao": versao} if versao else {"erro": "Outro aparelho guardou antes."}, 200 if versao else 409)
        except Recusa as x:
            h.envia({"erro": x.texto}, x.codigo)
        except SemConta:
            h.biscoito = self._biscoito("conta", 0)
            h.envia({"erro": "Entre na conta de novo."}, 401)
        except ForaDoAr:
            h.envia({"erro": "As contas estão fora do ar agora. Os jogos continuam funcionando."}, 503)
        except (ValueError, KeyError, TypeError, RecursionError):
            h.envia({"erro": "Pedido inválido"}, 400)
