"""Top 100 Arena — servidor de prévia, Python 3.10+; sem dependências."""
import json, secrets, threading, time, unicodedata, re, os, sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse, parse_qs
BASE = Path(__file__).resolve().parent
LISTS = {x["id"]:x for x in json.loads((BASE/"listas.json").read_text(encoding="utf-8"))}
ROOMS = {}
LOCK = threading.RLock()
MAX_ROOMS = 250
def norm(s):
    return re.sub(r"[^a-z0-9]", "", unicodedata.normalize("NFKD",s.lower()).encode("ascii","ignore").decode())
def meta(l):
    return {k:v for k,v in l.items() if k!="entries"}
def new_player(name):
    return {"id":secrets.token_urlsafe(16),"name":str(name).strip()[:24] or "Jogador","score":0,"lives":5,"hits":0,"hints":0,"last":0,"hinted":[]}
def finish(room):
    if room["phase"]=="playing" and (time.time()>=room["ends"] or len(room["found"])==100 or all(p["lives"]==0 for p in room["players"])):
        room["phase"]="finished"
def create(body):
    for code, room in list(ROOMS.items()):
        if time.time()-room["updated"]>14400: del ROOMS[code]
    if len(ROOMS)>=MAX_ROOMS: raise ValueError("Muitas salas abertas. Tente depois.")
    cat=body.get("list")
    if cat not in LISTS: raise ValueError("Escolha uma categoria.")
    duration=int(body.get("duration",300))
    if duration not in (180,300,600,900): duration=300
    code="".join(secrets.choice("ABCDEFGHJKLMNPQRSTUVWXYZ23456789") for _ in range(6))
    while code in ROOMS: code="".join(secrets.choice("ABCDEFGHJKLMNPQRSTUVWXYZ23456789") for _ in range(6))
    p=new_player(body.get("name","")); solo=body.get("mode")=="solo"
    room={"code":code,"host":p["id"],"list":cat,"players":[p],"found":{},"phase":"playing" if solo else "lobby","duration":duration,"ends":time.time()+duration if solo else 0,"updated":time.time(),"mode":"solo" if solo else "multi","events":[]}
    ROOMS[code]=room
    return room,p
def get_room(body, require=True):
    code=str(body.get("code","")).upper().strip()
    room=ROOMS.get(code)
    if not room: raise ValueError("Sala não encontrada.")
    finish(room); room["updated"]=time.time()
    p=next((p for p in room["players"] if p["id"]==body.get("token")),None)
    if require and not p: raise ValueError("Entre na sala primeiro.")
    return room,p
def join(body):
    room,p=get_room(body,False)
    if room["mode"]=="solo" or room["phase"]!="lobby": raise ValueError("Esta sala já começou ou é individual.")
    if len(room["players"])>=8: raise ValueError("Sala cheia.")
    p=new_player(body.get("name",""))
    usados={norm(x["name"]) for x in room["players"]}; puro=p["name"]; i=2
    while norm(p["name"]) in usados: p["name"]=f"{puro[:15].strip()} {i}"; i+=1
    room["players"].append(p); return room,p
def public_state(room,p):
    finish(room)
    entries=LISTS[room["list"]]["entries"]
    slots=[]
    for i,e in enumerate(entries):
        reveal=str(i) in room["found"]
        cell={"index":i,"rank":e["rank"]}
        if reveal or room["phase"]=="finished":
            cell.update(name=e["name"],value=e["value"],owner=room["found"].get(str(i),""))
        elif i in p["hinted"]:
            cell["hint"]=e["name"][0]+" · "+str(len(e["name"].split()))+" palavra(s)"
        slots.append(cell)
    return {"code":room["code"],"phase":room["phase"],"mode":room["mode"],"list":meta(LISTS[room["list"]]),"host":room["host"]==p["id"],"me":{"name":p["name"],"lives":p["lives"],"score":p["score"],"hits":p["hits"],"hints":p["hints"]},"players":[{"name":q["name"],"score":q["score"],"hits":q["hits"],"lives":q["lives"],"host":q["id"]==room["host"]} for q in sorted(room["players"],key=lambda q:(-q["score"],-q["hits"],q["name"]))],"remaining":max(0,int(room["ends"]-time.time())),"count":len(room["found"]),"slots":slots,"events":room["events"][-8:]}
def guess(room,p,body):
    if room["phase"]!="playing": raise ValueError("Partida não está em andamento.")
    if p["lives"]<=0: raise ValueError("Suas chances acabaram.")
    if time.time()-p["last"]<0.25: raise ValueError("Aguarde um instante.")
    answer=norm(str(body.get("answer",""))[:100])
    if not answer: raise ValueError("Digite uma resposta.")
    p["last"]=time.time()
    entries=LISTS[room["list"]]["entries"]
    matches=[]
    for i,e in enumerate(entries):
        names=[e["name"],*e["aliases"]]
        if room["list"]=="nba":
            names.append(e["name"].split()[-1])
        if answer in [norm(n) for n in names]: matches.append(i)
    if len(matches)>1:
        return "ambiguous","Seja mais específico: digite o nome completo."
    if not matches:
        p["lives"]-=1; finish(room); return "wrong","Não está na lista. Você perdeu uma vida."
    i=matches[0]; e=entries[i]
    if str(i) in room["found"]: return "duplicate","Essa resposta já foi encontrada; nenhuma vida perdida."
    room["found"][str(i)]=p["name"]; p["hits"]+=1; points=10 if i not in p["hinted"] else 5; p["score"]+=points
    room["events"].append({"name":p["name"],"answer":e["name"],"rank":e["rank"],"points":points})
    finish(room); return "correct",f'{e["name"]} · posição {e["rank"]} · +{points} pontos!'
def action(path,b):
    with LOCK:
        if path=="/api/create":
            room,p=create(b);return {"token":p["id"],"state":public_state(room,p)}
        if path=="/api/join":
            room,p=join(b);return {"token":p["id"],"state":public_state(room,p)}
        room,p=get_room(b)
        if path=="/api/start":
            if room["host"]!=p["id"] or room["phase"]!="lobby": raise ValueError("Só o anfitrião pode iniciar.")
            if len(room["players"])<2: raise ValueError("Espere pelo menos um amigo.")
            room["phase"]="playing";room["ends"]=time.time()+room["duration"]
        elif path=="/api/guess":
            result,message=guess(room,p,b);return {"result":result,"message":message,"state":public_state(room,p)}
        elif path=="/api/hint":
            if room["phase"]!="playing" or p["lives"]<=0: raise ValueError("Dica indisponível.")
            if p["hints"]>=3:raise ValueError("As três dicas foram usadas.")
            i=int(b.get("index",-1))
            if not 0<=i<100 or str(i) in room["found"] or i in p["hinted"]:raise ValueError("Escolha uma posição vazia.")
            p["hinted"].append(i);p["hints"]+=1
        elif path!="/api/state":raise ValueError("Ação desconhecida.")
        return {"state":public_state(room,p)}
class Handler(BaseHTTPRequestHandler):
    def respond(self,status,data,typ="application/json; charset=utf-8"):
        if not isinstance(data,bytes):data=json.dumps(data,ensure_ascii=False).encode()
        self.send_response(status);self.send_header("Content-Type",typ);self.send_header("Content-Length",str(len(data)));self.send_header("Cache-Control","no-store");self.send_header("X-Content-Type-Options","nosniff");self.end_headers();self.wfile.write(data)
    def do_GET(self):
        p=urlparse(self.path).path
        if p in ("/","/top100"): self.respond(200,(BASE/"top100.html").read_bytes(),"text/html; charset=utf-8")
        elif p=="/api/lists":self.respond(200,[meta(v) for v in LISTS.values()])
        elif p=="/api/existe":
            with LOCK: ok=parse_qs(urlparse(self.path).query).get("code",[""])[0] in ROOMS
            self.respond(200 if ok else 404,{"ok":ok})
        elif p=="/saude":self.respond(200,{"ok":True})
        else:self.respond(404,{"error":"Não encontrado"})
    def do_POST(self):
        try:
            length=int(self.headers.get("Content-Length","0"))
            if length>8192:raise ValueError("Pedido muito grande.")
            data=json.loads(self.rfile.read(length))
            if not isinstance(data,dict):raise ValueError("Pedido inválido.")
            self.respond(200,action(urlparse(self.path).path,data))
        except (ValueError,TypeError,KeyError,OverflowError) as e:self.respond(400,{"error":str(e)[:180]})
        except Exception:self.respond(500,{"error":"Falha inesperada."})
    def log_message(self,*args): pass
if __name__=="__main__":
    port=int(os.getenv("PORT",sys.argv[1] if len(sys.argv)>1 else "8765"))
    print(f"Top 100 Arena: http://localhost:{port}",flush=True)
    ThreadingHTTPServer(("0.0.0.0",port),Handler).serve_forever()
