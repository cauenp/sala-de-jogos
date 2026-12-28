import http.client, os, subprocess, threading, time, socket
from pathlib import Path
from top100 import Handler, ThreadingHTTPServer
lock = threading.Lock()
node = None
top = None

def porta(vida):
    global node, top
    with lock:
        if not vida:
            if top is None:
                top = ThreadingHTTPServer(('127.0.0.1',0), Handler)
                threading.Thread(target=top.serve_forever,daemon=True).start()
            return top.server_port
        if node is None or node.poll() is not None:
            with socket.socket() as sock:
                sock.bind(('127.0.0.1',0))
                port = sock.getsockname()[1]
            node = subprocess.Popen(['node',str(Path(__file__).parent/'server.js')],env=dict(os.environ,PORT=str(port)))
            node.port = port
            for _ in range(80):
                try:
                    with socket.create_connection(('127.0.0.1',port),.1): break
                except OSError: time.sleep(.025)
        return node.port

def atender(h):
    path = h.path
    vida = path.startswith('/vida-em-sociedade')
    if vida and path.partition('?')[0]=='/vida-em-sociedade':
        h.send_response(307)
        h.send_header('Location',path.replace('/vida-em-sociedade','/vida-em-sociedade/',1))
        h.end_headers()
        return
    if not vida and path.startswith('/top100/'):
        path = path[7:]
    try:
        size = int(h.headers.get('Content-Length','0'))
        if not 0 <= size <= 65536: return h.send_error(413)
        headers = {k:h.headers[k] for k in ('Authorization','Content-Type') if k in h.headers}
        conn = http.client.HTTPConnection('127.0.0.1',porta(vida),timeout=15)
        try:
            conn.request(h.command,path,h.rfile.read(size) if size else None,headers)
            res = conn.getresponse()
            data = res.read()
        finally: conn.close()
    except (OSError,ValueError,http.client.HTTPException,TimeoutError):
        return h.envia({'error':'Jogo indisponível'},503)
    h.send_response(res.status)
    h.send_header('Content-Type',res.getheader('Content-Type','application/json'))
    h.send_header('Cache-Control','no-store')
    h.send_header('X-Content-Type-Options','nosniff')
    h.send_header('Referrer-Policy','same-origin')
    h.send_header('Content-Length',str(len(data)))
    h.end_headers()
    h.wfile.write(data)
