"use strict";
// Servidor do Donos da Bola, sem dependências. O save vai para o disco e também, cifrado, para o aparelho dos
// jogadores: quando a hospedagem grátis reinicia e apaga o disco, o primeiro que voltar devolve a carreira.
const http = require("node:http"), fs = require("node:fs"), path = require("node:path"), zlib = require("node:zlib"), crypto = require("node:crypto");
const M = require("./motor");
const DADOS = path.join(path.resolve(process.env.DATA_DIR || path.join(__dirname, "..", "data")), "donos"); fs.mkdirSync(DADOS, { recursive: true });
let segredo = process.env.SEGREDO; if (!segredo) { const f = path.join(DADOS, "segredo"); try { segredo = fs.readFileSync(f, "utf8"); } catch { segredo = crypto.randomBytes(32).toString("hex"); fs.writeFileSync(f, segredo, { mode: 0o600 }); } }
const CHAVE = crypto.createHash("sha256").update("donos-da-bola:" + segredo).digest();
const salas = Object.create(null), uso = Object.create(null), sujas = new Set(), COD = /^[A-Z0-9]{6}$/, LIMITE = 14;
const arquivo = (c) => path.join(DADOS, c + ".sav");
function cifrar(s) { const iv = crypto.randomBytes(12), c = crypto.createCipheriv("aes-256-gcm", CHAVE, iv), d = Buffer.concat([c.update(zlib.gzipSync(JSON.stringify(s), { level: 4 })), c.final()]); return Buffer.concat([iv, c.getAuthTag(), d]); }
function decifrar(b) {
  try { const d = crypto.createDecipheriv("aes-256-gcm", CHAVE, b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); const s = JSON.parse(zlib.gunzipSync(Buffer.concat([d.update(b.subarray(28)), d.final()]), { maxOutputLength: 4e7 })); M.exige(COD.test(s.codigo) && Array.isArray(s.j), ""); return M.ligar(s); }
  catch { M.falha("Esse save não é deste site ou está corrompido."); }
}
function gravar(c) { sujas.delete(c); if (!salas[c]) return; const f = arquivo(c); try { fs.writeFileSync(f + ".tmp", cifrar(salas[c]), { mode: 0o600 }); fs.renameSync(f + ".tmp", f); } catch (e) { console.error("Donos da Bola: falha ao gravar", c, e.message); } }
setInterval(() => { for (const c of sujas) gravar(c); for (const c in salas) if (Date.now() - uso[c] > 30 * 60e3) { gravar(c); delete salas[c]; } }, 15000).unref();
for (const x of ["SIGTERM", "SIGINT"]) process.on(x, () => { for (const c of sujas) gravar(c); process.exit(0); });
function sala(c) { M.exige(COD.test(c), "Código inválido."); if (!salas[c]) { M.exige(fs.existsSync(arquivo(c)), "Sala não encontrada.", 404); salas[c] = decifrar(fs.readFileSync(arquivo(c))); caber(c); } uso[c] = Date.now(); return salas[c]; }
function caber(novo) { const l = Object.keys(salas).filter((c) => c !== novo).sort((a, b) => uso[a] - uso[b]); while (l.length >= LIMITE) { const c = l.shift(); gravar(c); delete salas[c]; } }
const mudou = (s) => { s.versao++; sujas.add(s.codigo); };
function json(res, st, d) { res.writeHead(st, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }); res.end(JSON.stringify(d)); }
async function corpo(req, max) { const p = []; let n = 0; for await (const c of req) { if ((n += c.length) > max) M.falha("Pedido muito grande.", 413); p.push(c); } return Buffer.concat(p); }
async function dados(req) { let b; try { b = JSON.parse((await corpo(req, 16384)).toString()); } catch (e) { if (e.status) throw e; } M.exige(b && typeof b === "object" && !Array.isArray(b), "Dados inválidos."); return b; }
const ARQ = { "/": ["index.html", "text/html"], "/estilo.css": ["estilo.css", "text/css"], "/tela.js": ["tela.js", "text/javascript"] };
let criadas = [];
const servidor = http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, "http://x"), url = u.pathname.replace(/^\/donos-da-bola(?=\/|$)/, "") || "/", post = req.method === "POST";
    if (!post && ARQ[url]) { res.writeHead(200, { "Content-Type": ARQ[url][1] + "; charset=utf-8", "Cache-Control": "no-cache" }); return fs.createReadStream(path.join(__dirname, ARQ[url][0])).pipe(res); }
    if (post && url === "/api/criar") { const b = await dados(req); criadas = criadas.filter((t) => Date.now() - t < 6e5); M.exige(criadas.length < 40, "Muitas salas criadas agora. Tente daqui a pouco.", 429); const { s, h } = M.criarSala(salas, b.nome, b); criadas.push(Date.now()); uso[s.codigo] = Date.now(); caber(s.codigo); mudou(s); return json(res, 201, { token: h.token, e: M.ver(s, h) }); }
    const token = (req.headers.authorization || "").replace(/^Bearer /, "");
    if (post && url === "/api/restaurar") {
      const s = decifrar(await corpo(req, 4e6)), h = M.sessao(s, token), c = s.codigo; let at; try { at = sala(c); } catch (e) { if (e.status !== 404) throw e; }
      // Só troca a carreira viva se ela veio de um save mais velho e ninguém jogou nela ainda.
      if (at && !(at.volta && at.versao === at.volta && s.versao > at.versao)) return json(res, 200, { ok: true, e: M.ver(at, M.sessao(at, token)) });
      s.humanos.forEach((x) => (x.visto = 0)); h.visto = Date.now(); s.versao++; s.volta = s.versao; salas[c] = s; uso[c] = Date.now(); caber(c); sujas.add(c); return json(res, 200, { ok: true, e: M.ver(s, h) });
    }
    const m = url.match(/^\/api\/([A-Z0-9]{6})\/(entrar|estado|acao|q|save|existe)$/); if (!m) return json(res, 404, { erro: "Página não encontrada." });
    const s = sala(m[1]); if (m[2] === "existe") return json(res, 200, { ok: true });
    if (post && m[2] === "entrar") { const b = await dados(req), h = M.entrar(s, b.nome); mudou(s); return json(res, 201, { token: h.token, e: M.ver(s, h) }); }
    const h = M.sessao(s, token); h.visto = Date.now();
    if (m[2] === "estado") { if (u.searchParams.get("v") === String(s.versao)) { res.writeHead(204); return res.end(); } return json(res, 200, { e: M.ver(s, h) }); }
    if (m[2] === "q") return json(res, 200, M.consultar(s, h, u.searchParams));
    if (m[2] === "save") { res.writeHead(200, { "Content-Type": "application/octet-stream", "Cache-Control": "no-store" }); return res.end(cifrar(s)); }
    if (post && m[2] === "acao") { const b = await dados(req); let r; try { r = M.agir(s, h, b); } finally { mudou(s); } return json(res, 200, { r: r && typeof r === "object" ? r : null, e: h.saiu ? null : M.ver(s, h) }); }
    json(res, 405, { erro: "Método inválido." });
  } catch (e) { if (!e.status) console.error("Donos da Bola:", e); if (!res.headersSent) json(res, e.status || 500, { erro: e.status ? e.message : "Erro interno do servidor." }); else res.end(); }
});
if (require.main === module) servidor.listen(Number(process.env.PORT || 3100), "127.0.0.1", () => console.log("Donos da Bola na porta", servidor.address().port));
module.exports = servidor;
