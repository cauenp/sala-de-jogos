"""O site como aplicativo (PWA): os arquivos de app/ e a linha que cada página precisa ter para o navegador oferecer a instalação."""
from pathlib import Path
TIPOS = {".png": "image/png", ".svg": "image/svg+xml", ".js": "text/javascript; charset=utf-8", ".json": "application/manifest+json; charset=utf-8", ".html": "text/html; charset=utf-8"}
ARQUIVOS = {"/app/" + a.name: (TIPOS[a.suffix], a.read_bytes()) for a in (Path(__file__).parent / "app").iterdir() if a.suffix in TIPOS}
ARQUIVOS["/sw.js"] = ARQUIVOS.pop("/app/sw.js")  # na raiz, para valer no site inteiro
ARQUIVOS["/favicon.ico"] = ARQUIVOS["/app/icone-192.png"]
CABECA = ('<link rel="manifest" href="/app/manifesto.json"><link rel="icon" href="/app/icone-192.png"><link rel="apple-touch-icon" href="/app/icone-180.png">'
          '<script>if("serviceWorker"in navigator)addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(()=>{}))</script>')


def veste(pagina):
    """Põe a linha do aplicativo logo depois do título da página."""
    return pagina.replace("</title>", "</title>" + CABECA, 1)


def entrega(h, rota):
    tipo, dados = ARQUIVOS[rota]
    h.send_response(200)
    h.send_header("Content-Type", tipo)
    h.send_header("Content-Length", str(len(dados)))
    h.send_header("Cache-Control", "public, max-age=86400" if tipo.startswith("image/") else "no-cache")
    h.send_header("X-Content-Type-Options", "nosniff")
    h.end_headers()
    if h.command != "HEAD":
        h.wfile.write(dados)
