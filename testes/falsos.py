"""Um Google e um Supabase de mentira, só para os testes: respondem como os de verdade no pouco que o site usa."""
import base64
import hashlib
import json
import re
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlencode, urlsplit


def valores(texto):
    """Os ids de in.(...). Como no PostgREST, valor com vírgula, ponto, dois-pontos ou parêntese precisa de aspas."""
    m = re.fullmatch(r'\((?:"[^"]*"|[^",.:()]+)(?:,(?:"[^"]*"|[^",.:()]+))*\)', texto)
    if not m:
        raise ValueError(texto)
    return {x.strip('"') for x in re.findall(r'"[^"]*"|[^",.:()]+', texto)}


def contem(a, b):
    """O @> do Postgres, que o filtro cs usa."""
    if isinstance(b, dict):
        return isinstance(a, dict) and all(k in a and contem(a[k], v) for k, v in b.items())
    if isinstance(b, list):
        return isinstance(a, list) and all(any(contem(x, y) for x in a) for y in b)
    return type(a) is type(b) and a == b


def filtro(q):
    """Transforma a busca do PostgREST em uma função (id, linha) -> bool. O que não conhece dá erro."""
    testes = []
    for campo, valor in q.items():
        if campo in ("select", "on_conflict", "limit"):
            continue
        conta, ponto, resto = valor.partition(".")
        if not ponto or campo not in ("id", "versao", "perfil"):
            raise ValueError(campo)
        pega = lambda i, linha, campo=campo: i if campo == "id" else linha[campo]
        if conta == "eq" and campo != "perfil":
            testes.append(lambda i, x, p=pega, r=resto: str(p(i, x)) == r)
        elif conta == "in" and campo == "id":
            testes.append(lambda i, x, r=valores(resto): i in r)
        elif conta == "like" and campo == "id":
            testes.append(lambda i, x, r=re.compile(".*".join(map(re.escape, resto.split("*")))): bool(r.fullmatch(i)))
        elif conta == "cs" and campo == "perfil":
            testes.append(lambda i, x, r=json.loads(resto): contem(x["perfil"], r))
        else:
            raise ValueError(valor)
    return lambda i, linha: all(t(i, linha) for t in testes)


def coluna(texto):
    """Uma coluna do select: nome, * ou apelido:perfil->campo (->> devolve texto)."""
    if texto == "*":
        return lambda i, linha: [("id", i), *linha.items()]
    m = re.fullmatch(r"(?:(\w+):)?(id|versao|marca|nome|perfil)(?:(->>?)(\w+))?", texto)
    if not m:
        raise ValueError(texto)
    apelido, nome, seta, campo = m.groups()

    def pega(i, linha):
        v = i if nome == "id" else linha[nome]
        if seta:
            v = v.get(campo) if isinstance(v, dict) else None
            if seta == "->>" and v is not None and not isinstance(v, str):
                v = json.dumps(v)
        return [(apelido or campo or nome, v)]
    return pega


class Falsos:
    def __init__(self):
        self.linhas, self.codigos, self.pessoa, self.caiu, self.pedidos, self.mexe = {}, {}, "pessoa-1", False, [], {}
        self.perde = 0  # quantas gravações vão dar certo sem que a resposta chegue
        self.trava = threading.Lock()
        dono = self

        class Atendente(BaseHTTPRequestHandler):
            def log_message(self, *a):
                pass

            def envia(self, corpo, codigo=200):
                dados = b"" if corpo is None else json.dumps(corpo).encode()
                self.send_response(codigo)
                self.send_header("Content-Length", str(len(dados)))
                self.end_headers()
                self.wfile.write(dados)

            def faz(self):
                u = urlsplit(self.path)
                q = {k: v[0] for k, v in parse_qs(u.query).items()}
                corpo = self.rfile.read(int(self.headers.get("Content-Length", 0)))
                with dono.trava:
                    dono.pedidos.append((self.command, u.path, q, dict(self.headers)))
                    if u.path == "/entrada":
                        codigo = f"codigo{len(dono.codigos)}"
                        dono.codigos[codigo] = (q, dono.pessoa)
                        self.send_response(302)
                        self.send_header("Location", q["redirect_uri"] + "?" + urlencode({"code": codigo, "state": q["state"]}))
                        self.send_header("Content-Length", "0")
                        return self.end_headers()
                    if u.path == "/troca":
                        return self.troca({k: v[0] for k, v in parse_qs(corpo.decode()).items()})
                    if dono.caiu:
                        return self.envia({"message": "fora"}, 503)
                    return self.banco(q, json.loads(corpo) if corpo else None)

            def troca(self, d):
                pedido, pessoa = dono.codigos.pop(d["code"], (None, None))
                certo = pedido and base64.urlsafe_b64encode(hashlib.sha256(d["code_verifier"].encode()).digest()).decode().rstrip("=") == pedido["code_challenge"]
                if not certo or d["client_secret"] != "senha" or d["redirect_uri"] != pedido["redirect_uri"]:
                    return self.envia({"error": "invalid_grant"}, 400)
                dados = {"iss": "https://accounts.google.com", "aud": d["client_id"], "sub": pessoa, "email": "alguem@exemplo.com", "exp": time.time() + 3600, "nonce": pedido["nonce"], **dono.mexe}
                self.envia({"id_token": "x." + base64.urlsafe_b64encode(json.dumps(dados).encode()).decode().rstrip("=") + ".y"})

            def banco(self, q, d):
                if self.headers.get("apikey") != "sb_secret_teste" or self.headers.get("Authorization"):
                    return self.envia({"message": "chave"}, 401)
                if len(self.path) > 8000:
                    return self.envia({"message": "URI too long"}, 414)
                try:
                    certo = filtro(q)
                    colunas = [coluna(c) for c in q.get("select", "*").split(",")]
                except (ValueError, KeyError) as x:
                    return self.envia({"code": "PGRST100", "message": f"failed to parse filter ({x})"}, 400)
                prefere, mostra = self.headers.get("Prefer") or "", lambda ids: [{k: v for c in colunas for k, v in c(i, dono.linhas[i])} for i in ids]
                if self.command == "POST":
                    nova = d["id"] not in dono.linhas
                    if not nova and not ("resolution=ignore-duplicates" in prefere and q.get("on_conflict") == "id"):
                        return self.envia({"code": "23505", "message": "duplicate key"}, 409)
                    if nova:
                        dono.linhas[d["id"]] = {"versao": 0, "marca": "", "nome": "", "perfil": None, **{k: v for k, v in d.items() if k != "id"}}
                    return self.grava(mostra([d["id"]] if nova else []), prefere, 201)
                achadas = [i for i, linha in dono.linhas.items() if certo(i, linha)]
                if self.command == "GET":
                    return self.envia(mostra(achadas[:int(q.get("limit", 1000))]))
                if self.command == "DELETE":
                    for i in achadas:
                        del dono.linhas[i]
                    return self.grava(None, prefere, 204)
                for i in achadas:
                    dono.linhas[i].update(d)
                self.grava(mostra(achadas), prefere, 200)

            def grava(self, corpo, prefere, codigo):
                """A resposta de quem mudou alguma coisa. Com `perde`, a mudança fica e a resposta se perde no caminho."""
                if dono.perde:
                    dono.perde -= 1
                    return self.envia({"message": "perdida"}, 502)
                self.envia(corpo if "return=representation" in prefere else None, codigo)
            do_GET = do_POST = do_PATCH = do_DELETE = faz

        self.servidor = ThreadingHTTPServer(("127.0.0.1", 0), Atendente)
        self.servidor.daemon_threads = True
        self.casa = f"http://127.0.0.1:{self.servidor.server_port}"
        threading.Thread(target=self.servidor.serve_forever, daemon=True).start()

    def ambiente(self, site):
        return {"GOOGLE_CLIENT_ID": "cliente", "GOOGLE_CLIENT_SECRET": "senha", "SUPABASE_URL": self.casa + "/", "SUPABASE_SECRET_KEY": "sb_secret_teste", "SITE_URL": site, "SEGREDO": "segredo"}

    def fecha(self):
        self.servidor.shutdown()
        self.servidor.server_close()
