"""Um Google e um Supabase de mentira, só para os testes: respondem como os de verdade no pouco que o site usa."""
import base64
import hashlib
import json
import re
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlencode, urlsplit


class Falsos:
    def __init__(self):
        self.linhas, self.codigos, self.pessoa, self.caiu, self.pedidos, self.mexe = {}, {}, "pessoa-1", False, [], {}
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
                if self.command == "POST":
                    dono.linhas.setdefault(d["id"], {"versao": 0, "marca": "", "nome": "", "perfil": None})
                    return self.envia(None, 201)
                quem = re.fullmatch(r"eq\.([0-9a-f]{64})", q["id"])[1]
                linha = dono.linhas.get(quem)
                if self.command == "GET":
                    return self.envia([linha] if linha else [])
                if self.command == "DELETE":
                    dono.linhas.pop(quem, None)
                    return self.envia(None, 204)
                if not linha or q["versao"] != f"eq.{linha['versao']}":
                    return self.envia([])
                linha.update(d)
                self.envia([{"versao": linha["versao"]}])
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
