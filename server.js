"use strict";
// Servidor HTTP sem dependências externas. Node 20+.
const http=require("node:http"), fs=require("node:fs"), path=require("node:path");
const E=require("./engine"), V=require("./vida");
const PUBLIC=__dirname, DATA=path.resolve(process.env.DATA_DIR||path.join(__dirname,"data"));
fs.mkdirSync(DATA,{recursive:true});
const rooms=Object.create(null);
for(const f of fs.readdirSync(DATA).filter(f=>/^[A-Z0-9]{6}\.json$/.test(f))){
  try{const r=JSON.parse(fs.readFileSync(path.join(DATA,f),"utf8"));if(r.codigo===f.slice(0,-5)){r.jogadores.forEach(V.garantir);rooms[r.codigo]=r;}}catch(e){console.error("Falha ao ler uma sala:",f,e.message);}
}
function save(room){
  const f=path.join(DATA,room.codigo+".json"), tmp=f+".tmp";
  fs.writeFileSync(tmp,JSON.stringify(room),{mode:0o600});fs.renameSync(tmp,f);
}
function json(res,status,data){res.writeHead(status,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"});res.end(JSON.stringify(data));}
async function body(req){
  const chunks=[];let size=0;
  for await(const c of req){size+=c.length;if(size>8192)E.fail("Pedido muito grande.",413);chunks.push(c);}
  try{const b=JSON.parse(Buffer.concat(chunks).toString());E.ensure(b&&typeof b==="object"&&!Array.isArray(b),"Dados inválidos.");return b;}catch{E.fail("JSON inválido.");}
}
function findRoom(code){const r=rooms[code];E.ensure(r,"Sala não encontrada.",404);return r;}
function session(req,room){return E.getPlayer(room,(req.headers.authorization||"").replace(/^Bearer /,""));}
function changed(r){r.versao++;save(r);}
const fileMap={"/":"index.html","/index.html":"index.html","/style.css":"style.css","/dados-vida.js":"dados-vida.js","/game.js":"game.js","/online.js":"online.js"};
const mime={".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".js":"text/javascript; charset=utf-8"};
const server=http.createServer(async(req,res)=>{
  res.setHeader("X-Content-Type-Options","nosniff");res.setHeader("Referrer-Policy","same-origin");res.setHeader("X-Frame-Options","SAMEORIGIN");
  try{
    const u=new URL(req.url,"http://localhost");
    // Pode ser acessado em / ou atrás de um proxy /vida-em-sociedade/ que retire o prefixo.
    const url=u.pathname.replace(/^\/vida-em-sociedade(?=\/|$)/,"")||"/";
    if(req.method==="GET"&&url==="/health")return json(res,200,{ok:true});
    if(req.method==="GET"&&fileMap[url]){
      const file=path.join(PUBLIC,fileMap[url]);res.writeHead(200,{"Content-Type":mime[path.extname(file)],"Cache-Control":"no-cache"});return fs.createReadStream(file).pipe(res);
    }
    if(req.method==="POST"&&url==="/api/rooms"){
      const b=await body(req);const {room,p}=E.createRoom(rooms,b.nome,b.avatar);changed(room);return json(res,201,{token:p.token,estado:E.view(room,p)});
    }
    const existe=url.match(/^\/api\/rooms\/([A-Z0-9]{6})\/existe$/);if(existe){findRoom(existe[1]);return json(res,200,{ok:true});}
    const m=url.match(/^\/api\/rooms\/([A-Z0-9]{6})\/(join|state|action)$/);
    if(!m)return json(res,404,{erro:"Rota não encontrada."});
    const room=findRoom(m[1]),route=m[2];
    if(req.method==="POST"&&route==="join"){const b=await body(req);const p=E.joinRoom(room,b.nome,b.avatar);changed(room);return json(res,201,{token:p.token,estado:E.view(room,p)});}
    const p=session(req,room);
    p.ultimaAtividade=Date.now();
    if(req.method==="GET"&&route==="state"){
      if(u.searchParams.get("since")===String(room.versao)){res.writeHead(204,{"Cache-Control":"no-store"});return res.end();}
      return json(res,200,{estado:E.view(room,p)});
    }
    if(req.method==="POST"&&route==="action"){
      const b=await body(req);
      // O cliente não envia dinheiro, atributos ou dados de terceiros; apenas comandos.
      if(b.commandId&&p.lastCommand===b.commandId)return json(res,200,{estado:E.view(room,p)});
      if(b.type==="age"&&b.age!==room.idade)E.fail("O ano já mudou. Atualize e tente novamente.",409);
      E.act(room,p,b);
      if(typeof b.commandId==="string"&&b.commandId.length<=64)p.lastCommand=b.commandId;
      changed(room);return json(res,200,{estado:E.view(room,p)});
    }
    return json(res,405,{erro:"Método inválido."});
  }catch(e){if(!e.status)console.error(e);if(!res.headersSent)json(res,e.status||500,{erro:e.status?e.message:"Erro interno do servidor."});else res.end();}
});
if(require.main===module)server.listen(Number(process.env.PORT||3000),"127.0.0.1",()=>console.log("Vida em Sociedade: servidor online na porta",server.address().port));
module.exports=server;
