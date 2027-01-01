import http.client, os, subprocess, threading, time, socket
from pathlib import Path
import aplicativo
from top100 import Handler, ThreadingHTTPServer
lock = threading.Lock()
nodes = {}
top = None
# jogos com servidor próprio em Node: rota -> arquivo
SERVIDORES = {'vida-em-sociedade':'server.js','donos-da-bola':'donos/servidor.js'}
IDS = {'vida-em-sociedade':'vida','donos-da-bola':'donos'}  # rota -> nome do jogo no catálogo

def porta(jogo):
    global top
    with lock:
        if not jogo:
            if top is None:
                top = ThreadingHTTPServer(('127.0.0.1',0), Handler)
                threading.Thread(target=top.serve_forever,daemon=True).start()
            return top.server_port
        node = nodes.get(jogo)
        if node is None or node.poll() is not None:
            with socket.socket() as sock:
                sock.bind(('127.0.0.1',0))
                port = sock.getsockname()[1]
            node = subprocess.Popen(['node',str(Path(__file__).parent/SERVIDORES[jogo])],env=dict(os.environ,PORT=str(port)))
            node.port = port
            nodes[jogo] = node
            for _ in range(400):
                try:
                    with socket.create_connection(('127.0.0.1',port),.1): break
                except OSError: time.sleep(.025)
        return node.port

def achar(codigo):
    """De que jogo é este código de 6 letras? Devolve o endereço da partida, ou nada."""
    for jogo,rota,destino in (('donos-da-bola',f'/api/{codigo}/existe','/donos-da-bola/?sala='),('vida-em-sociedade',f'/api/rooms/{codigo}/existe','/vida-em-sociedade/?sala='),(None,f'/api/existe?code={codigo}','/top100?room=')):
        try:
            conn = http.client.HTTPConnection('127.0.0.1',porta(jogo),timeout=10)
            try:
                conn.request('GET',rota)
                if conn.getresponse().status == 200: return destino+codigo
            finally: conn.close()
        except (OSError,http.client.HTTPException): pass

def atender(h, acompanha=lambda jogo: ''):
    """Repassa o pedido ao servidor do jogo. acompanha(jogo) devolve a linha que a vitrine põe em cada página de jogo."""
    path = h.path
    jogo = path.partition('?')[0].split('/')[1]
    if jogo not in SERVIDORES: jogo = None
    if jogo and path.partition('?')[0]=='/'+jogo:
        h.send_response(307)
        h.send_header('Location',path.replace('/'+jogo,'/'+jogo+'/',1))
        h.end_headers()
        return
    if not jogo and path.startswith('/top100/'):
        path = path[7:]
    try:
        size = int(h.headers.get('Content-Length','0'))
        if not 0 <= size <= (4194304 if path == '/donos-da-bola/api/restaurar' else 65536): return h.send_error(413)
        headers = {k:h.headers[k] for k in ('Authorization','Content-Type') if k in h.headers}
        conn = http.client.HTTPConnection('127.0.0.1',porta(jogo),timeout=40)
        try:
            conn.request(h.command,path,h.rfile.read(size) if size else None,headers)
            res = conn.getresponse()
            data = res.read()
        finally: conn.close()
    except (OSError,ValueError,http.client.HTTPException,TimeoutError):
        return h.envia({'error':'Jogo indisponível'},503)
    if res.getheader('Content-Type','').startswith('text/html'): data = aplicativo.veste(data.decode()).replace('</title>','</title><script src="/app/turma.js"></script>'+acompanha(IDS.get(jogo,'top100')),1).encode()
    h.send_response(res.status)
    h.send_header('Content-Type',res.getheader('Content-Type','application/json'))
    h.send_header('Cache-Control','no-store')
    h.send_header('X-Content-Type-Options','nosniff')
    h.send_header('Referrer-Policy','same-origin')
    h.send_header('Content-Length',str(len(data)))
    h.end_headers()
    h.wfile.write(data)
