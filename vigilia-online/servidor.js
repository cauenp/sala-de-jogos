// Servidor do Última Vigília: entrega a página e cuida das salas online.
// Rodar: npm install && npm start   (porta 3000, ou a que estiver em PORT)
import { createServer } from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { randomBytes, randomInt } from 'node:crypto';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { FASES, Jogo, MAX_JOGADORES } from './comum/jogo.js';
import { Aberto } from './comum/aberto.js';

const PORTA = +process.env.PORT || 3000, MAX_SALAS = +process.env.MAX_SALAS || 20, PASTA = join(fileURLToPath(new URL('.', import.meta.url)), 'publico');
const TIPO = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

// Os arquivos ficam na memória, já comprimidos
const arquivos = new Map();
for (const n of readdirSync(PASTA)) { const b = readFileSync(join(PASTA, n)); arquivos.set('/' + n, { b, gz: TIPO[extname(n)]?.includes('utf-8') ? gzipSync(b, { level: 9 }) : null, tipo: TIPO[extname(n)] || 'application/octet-stream' }); }
// SITE: endereço da Sala de Jogos, para o botão de voltar
if (/^https:\/\/[\w./#-]+$/.test(process.env.SITE || '')) { const p = arquivos.get('/index.html'); p.b = Buffer.from(p.b.toString().replace('<!--SALA-->', `<script>window.SITE='${process.env.SITE}'</script>`)); p.gz = gzipSync(p.b, { level: 9 }); }
const http = createServer((req, res) => {
  const cam = decodeURI((req.url || '/').split('?')[0]).replace(/\/$/, '/index.html');
  if (cam === '/saude') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok'); }
  const a = arquivos.get(cam); if (!a || req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Não encontrado'); }
  const gz = a.gz && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
  res.writeHead(200, { 'Content-Type': a.tipo, 'Cache-Control': /[?&]v=/.test(req.url) ? 'public, max-age=31536000, immutable' : 'no-cache', 'X-Content-Type-Options': 'nosniff', ...(gz ? { 'Content-Encoding': 'gzip' } : {}) }); res.end(req.method === 'HEAD' ? undefined : gz ? a.gz : a.b);
});
const io = new Server(http, { maxHttpBufferSize: 400000, pingInterval: 10000, pingTimeout: 12000, serveClient: false });

// ---------- Salas ----------
const salas = new Map(), LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const agora = () => performance.now() / 1000;
function novoCodigo() { let c; do c = Array.from({ length: 5 }, () => LETRAS[randomInt(LETRAS.length)]).join(''); while (salas.has(c)); return c; }
const limpaNome = v => String(v ?? '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'Sobrevivente';
const limpaCor = v => Number.isInteger(v) && v >= 0 && v < 8 ? v : 0;

class Sala {
  constructor() { this.codigo = novoCodigo(); this.gente = new Map(); this.lider = ''; this.fogo = false; this.modo = 'aberto'; this.aliados = true; this.save = null; this.jogo = null; this.vazia = agora(); this.conta = 0; salas.set(this.codigo, this); }
  presentes() { return [...this.gente.values()].filter(g => g.soq); }
  avisa() { io.to(this.codigo).emit('sala', { codigo: this.codigo, lider: this.lider, fogo: this.fogo, modo: this.modo, aliados: this.aliados, mundo: this.save ? this.save.dia : 0, jogando: !!this.jogo, max: MAX_JOGADORES, gente: [...this.gente.values()].map(g => ({ id: g.id, nome: g.nome, cor: g.cor, pronto: g.pronto, fora: !g.soq })) }); }
  poe(soq, d) {
    // Quem caiu da internet volta para o mesmo lugar com a sua ficha
    let g = typeof d.ficha === 'string' && [...this.gente.values()].find(g => g.ficha === d.ficha);
    if (!g) {
      if (this.gente.size >= MAX_JOGADORES) return { erro: `O grupo já está cheio (${MAX_JOGADORES} pessoas).` };
      const usadas = [...this.gente.values()].map(g => g.cor); let cor = limpaCor(d.cor); while (usadas.includes(cor)) cor = (cor + 1) % 8;
      const livre = 'abcdefgh'.split('').find(k => !this.gente.has(k));
      g = { id: livre, ficha: randomBytes(12).toString('hex'), nome: limpaNome(d.nome), cor, pronto: false, soq: null, saiu: 0 }; this.gente.set(g.id, g);
    } else if (g.soq && g.soq !== soq) { g.soq.data.sala = null; g.soq.emit('trocou'); g.soq.leave(this.codigo); }
    g.soq = soq; soq.data.sala = this; soq.data.eu = g; soq.join(this.codigo);
    if (!this.gente.get(this.lider)?.soq) this.lider = g.id;
    if (this.jogo) { const ab = this.jogo instanceof Aberto, tinha = this.jogo.jog.get(g.id), p = tinha || this.jogo.entra(g.id, g.nome, g.cor); if (ab) this.jogo.volta(g.id); p.fora = false; soq.emit('comecou', this.abertura(g.id)); if (ab && !tinha) for (const o of this.presentes()) if (o !== g) o.soq.emit('recado', `${g.nome} entrou no mundo.`); io.to(this.codigo).emit('gente', this.nomes()); }
    this.avisa(); return { ok: true, codigo: this.codigo, eu: g.id, ficha: g.ficha };
  }
  tira(g, deVez) {
    g.soq = null; g.saiu = agora(); g.pronto = false; if (this.jogo instanceof Aberto) this.jogo.cai(g.id); else if (this.jogo) { const p = this.jogo.jog.get(g.id); if (p) p.fora = true; }
    if (deVez) { this.gente.delete(g.id); this.jogo?.sai(g.id); }
    if (this.lider === g.id) this.lider = this.presentes()[0]?.id || g.id;
    this.avisa();
  }
  nomes() { return [...this.gente.values()].map(g => ({ id: g.id, nome: g.nome, cor: g.cor })); }
  abertura(id) { return { eu: id, modo: this.jogo instanceof Aberto ? 'aberto' : 'noites', fogo: this.fogo, gente: this.nomes() }; }
  comeca() {
    this.jogo = this.modo === 'aberto' ? new Aberto({ fogoAmigo: this.fogo, aliados: this.aliados, save: this.save }) : new Jogo({ fogoAmigo: this.fogo, dia: +process.env.DIA || 80 }); this.fim = 0; this.guardou = agora();
    for (const g of this.presentes()) { this.jogo.entra(g.id, g.nome, g.cor); g.soq.emit('comecou', this.abertura(g.id)); }
    this.avisa();
  }
  // No mundo aberto cada pessoa recebe só o que está perto dela. A ficha vai por um caminho garantido
  passoAberto(j) {
    for (const g of this.gente.values()) { const L = j.recados.get(g.id); if (!L) continue; if (!g.soq) { L.length = 0; continue; } if (L.length) { j.recados.set(g.id, []); g.soq.emit('ev', L); } if (this.conta % 2 === 0) { const r = j.retrato(g.id); if (r.eu) { g.soq.emit('eu', r.eu); delete r.eu; } g.soq.volatile.emit('r', r); } }
    if (agora() - this.guardou > 60) { this.guardou = agora(); this.manda(this.gente.get(this.lider)); }
  }
  manda(g) { if (g?.soq && this.jogo instanceof Aberto) g.soq.emit('salvo', this.save = this.jogo.salva()); }
  passo(dt) {
    const j = this.jogo; if (!j) return;
    j.passo(dt); this.conta++; if (j instanceof Aberto) return this.passoAberto(j);
    if (j.ev.length) { io.to(this.codigo).emit('ev', j.ev); j.ev = []; }
    if (this.conta % 2 === 0) io.to(this.codigo).volatile.emit('r', j.retrato());
    if (j.fase === FASES.fim) { io.to(this.codigo).emit('fim', { venceu: j.venceu, motivo: j.motivo, noite: j.noite, noites: j.noites, placar: j.placar() }); this.jogo = null; for (const g of this.gente.values()) g.pronto = false; this.avisa(); }
  }
}

io.on('connection', soq => {
  // Cada aparelho tem um limite de pedidos por segundo
  let fichas = 80, ult = agora(); const pode = () => { const t = agora(); fichas = Math.min(80, fichas + (t - ult) * 45); ult = t; return --fichas > 0; };
  const eu = () => soq.data.eu, sala = () => soq.data.sala, lider = () => sala() && sala().lider === eu().id;
  const sai = deVez => { const s = sala(); if (!s) return; soq.leave(s.codigo); soq.data.sala = null; s.tira(eu(), deVez); };
  let ult4 = ''; soq.data.mexeu = agora(); soq.data.sai = sai;
  const em = (nome, f) => soq.on(nome, (d, volta) => { if (nome !== 'salvar') soq.data.mexeu = agora(); if (typeof d === 'function') { volta = d; d = {}; } if (!pode()) return; try { const r = f(d && typeof d === 'object' ? d : { v: d }); if (typeof volta === 'function') volta(r || { ok: true }); } catch (e) { console.error(nome, e); } });
  em('criar', d => { if (salas.size >= MAX_SALAS) return { erro: 'O servidor está cheio agora. Tente daqui a pouco.' }; sai(true); const s = new Sala(); if (d.modo === 'noites') s.modo = 'noites'; const r = s.poe(soq, d); return r; });
  em('entrar', d => { const s = salas.get(String(d.codigo || '').toUpperCase().trim()); if (!s) return { erro: 'Não achei esse grupo. Confira o código.' }; if (sala() === s) return { ok: true, codigo: s.codigo, eu: eu().id, ficha: eu().ficha }; sai(true); return s.poe(soq, d); });
  em('pronto', d => { if (!sala()) return; eu().pronto = d.v === true; sala().avisa(); });
  em('fogo', d => { if (!lider() || sala().jogo) return; sala().fogo = d.v === true; sala().avisa(); });
  em('modo', d => { if (!lider() || sala().jogo) return; sala().modo = d.v === 'noites' ? 'noites' : 'aberto'; sala().avisa(); });
  em('aliados', d => { if (!lider() || sala().jogo) return; sala().aliados = d.v === true; sala().avisa(); });
  // Um mundo salvo é conferido campo por campo quando a partida abre
  em('mundo', d => { if (!lider() || sala().jogo) return { erro: 'Só o líder escolhe o mundo.' }; if (d.save && (d.save.jogo !== 'vigilia-sp' || !Number.isInteger(d.save.dia))) return { erro: 'Este arquivo não é um save do jogo.' }; sala().save = d.save || null; sala().avisa(); });
  em('salvar', () => { const t = agora(); if (!sala() || t - (soq.data.salvou || -9) < 4) return; soq.data.salvou = t; if (lider()) sala().manda(eu()); });
  em('c', d => { const s = sala(); if (!(s?.jogo instanceof Aberto)) return; const r = s.jogo.comando(eu().id, d); if (typeof r === 'string') soq.emit('recado', r); });
  em('comecar', () => { const s = sala(); if (!lider() || s.jogo) return { erro: 'Só o líder começa a partida.' }; const g = s.presentes(); if (g.length < 2 && s.modo !== 'aberto') return { erro: 'O online precisa de pelo menos duas pessoas.' }; if (g.some(x => x.id !== s.lider && !x.pronto)) return { erro: 'Ainda falta gente ficar pronta.' }; s.comeca(); });
  em('sair', () => sai(true));
  soq.on('e', d => { if (!pode() || !Array.isArray(d)) return; const k = `${d[0]},${d[1]},${d[2]},${d[3]}`; if (k !== ult4) { ult4 = k; soq.data.mexeu = agora(); } const s = sala(); if (s?.jogo instanceof Aberto) return s.jogo.entrada(eu().id, d); s?.jogo?.entrada(eu().id, { x: d[0] / 100, z: d[1] / 100, yaw: d[2] / 100, usa: !!(d[3] & 1), atira: !!(d[3] & 2), corre: !!(d[3] & 4), modo: d[3] & 8 ? 1 : 0, alvo: d[4] }); });
  soq.on('disconnect', () => sai(false));
});

// ---------- Relógio ----------
let antes = agora();
setInterval(() => {
  const t = agora(); let dt = Math.min(0.25, t - antes); antes = t;
  for (const s of salas.values()) { try { let r = dt; while (r > 0.001) { const p = Math.min(r, 1 / 25); s.passo(p); r -= p; if (!s.jogo) break; } } catch (e) { console.error('sala', s.codigo, e); s.jogo = null; s.avisa(); } }
}, 1000 / 30);
setInterval(() => {
  for (const s of salas.values()) {
    for (const g of [...s.gente.values()]) if (!g.soq && agora() - g.saiu > (s.jogo ? s.jogo instanceof Aberto ? 600 : 90 : 25)) { s.gente.delete(g.id); s.jogo?.sai(g.id); s.avisa(); }
    if (s.presentes().length) s.vazia = agora(); else if (agora() - s.vazia > 100 || !s.gente.size) salas.delete(s.codigo);
  }
}, 5000);
// Quem esqueceu o jogo aberto sai sozinho: o servidor consegue desligar e não gasta à toa
const PARADO = +process.env.PARADO || 1200, SEM_SALA = Math.min(PARADO, 180);
setInterval(() => {
  for (const soq of io.sockets.sockets.values()) {
    const s = soq.data.sala; if (soq.data.tchau || agora() - soq.data.mexeu < (s ? PARADO : SEM_SALA)) continue;
    soq.data.tchau = true; if (s && s.lider === soq.data.eu.id) s.manda(soq.data.eu); soq.emit('parado', { sala: !!s, min: Math.round(PARADO / 60) }); soq.data.sai(true); setTimeout(() => soq.disconnect(true), 800);
  }
}, Math.min(5000, PARADO * 250));
http.listen(PORTA, '0.0.0.0', () => console.log(`Última Vigília no ar: http://localhost:${PORTA}`));
