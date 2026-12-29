"use strict";
// Regras do Donos da Bola. Só o servidor aplica efeitos; a tela manda pedidos.
const crypto = require("node:crypto");
const C = require("./competicoes"), BASES = { 1: require("./base.json"), 2: require("./base2.json") }; // carreiras antigas seguem na base em que nasceram
const { DATAS, embaralhar } = C;
const BD = (s) => BASES[s.b || 1], NB = (s) => BD(s).jogadores.length;
// Jogador na partida salva: lista curta de números, para o arquivo ficar leve.
const CL = 0, OV = 1, PT = 2, ID = 3, CT = 4, EN = 5, MO = 6, LE = 7, SU = 8, GO = 9, AS = 10, JG = 11, CA = 12, DO = 13, AV = 14, SA = 15, NT = 16;
const LIVRE = -1, FORA = -2;
const rnd = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a, sorte = (p) => Math.random() * 100 < p, lim = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
const escolher = (l) => l[Math.floor(Math.random() * l.length)];
function falha(m, status = 400) { const e = new Error(m); e.status = status; throw e; }
const exige = (c, m, st) => { if (!c) falha(m, st); };
const dinheiro = (v) => { const a = Math.abs(v), s = v < 0 ? "-" : ""; return a >= 1e6 ? `${s}R$ ${(a / 1e6).toFixed(2).replace(".", ",")} bi` : a >= 1000 ? `${s}R$ ${(a / 1000).toFixed(1).replace(".", ",")} mi` : `${s}R$ ${Math.round(a)} mil`; };
const CAMBIO = { BRL: 1, EUR: 6, GBP: 7, USD: 5.2 }; // quanto vale em reais, valor fixo do jogo
const FORMACOES = { "4-3-3": [4, 3, 3], "4-4-2": [4, 4, 2], "4-2-3-1": [4, 5, 1], "3-5-2": [3, 5, 2], "3-4-3": [3, 4, 3], "5-3-2": [5, 3, 2], "5-4-1": [5, 4, 1] };
const ESTILOS = ["equilibrado", "posse", "contra-ataque", "pressão"], VENCE = { "contra-ataque": "pressão", "pressão": "posse", posse: "contra-ataque" };
const MARCACOES = ["zona", "individual"], FOCOS = ["misto", "lados", "centro"], BATEDORES = ["pen", "falta", "esc", "cap"];
const TREINOS = ["equilibrado", "físico", "ataque", "defesa", "jovens"];

const RIVAIS = `Santos:Corinthians,Palmeiras,São Paulo;Corinthians:Palmeiras,São Paulo;Palmeiras:São Paulo;Flamengo:Vasco da Gama,Fluminense,Botafogo;Fluminense:Vasco da Gama,Botafogo;Vasco da Gama:Botafogo;Grêmio:Internacional;Cruzeiro:Atlético Mineiro;Bahia:Vitória;Athletico Paranaense:Coritiba;Fortaleza:Ceará;Sport:Náutico,Santa Cruz;Náutico:Santa Cruz;Goiás:Vila Nova;Avaí:Figueirense;Remo:Paysandu;Guarani:Ponte Preta;CRB:CSA-AL;América-MG:Atlético Mineiro,Cruzeiro;Boca Juniors:River Plate;Racing:Independiente;Rosario Central:Newell's Old Boys;Real Madrid:FC Barcelona,Atlético de Madrid;Real Betis Balompié:Sevilla FC;Athletic Bilbao:Real Sociedad;Manchester United:Manchester City,Liverpool FC;Arsenal FC:Tottenham Hotspur,Chelsea FC;Liverpool FC:Everton FC;Newcastle United:Sunderland AFC;Inter Milan:AC Milan,Juventus FC;Juventus FC:Torino FC;AS Roma:SS Lazio;FC Bayern Munich:Borussia Dortmund;Borussia Dortmund:FC Schalke 04;Paris Saint-Germain:Olympique Marseille;Olympique Lyon:AS Saint-Étienne;Benfica:Porto,Sporting CP;Porto:Sporting CP;Al-Hilal:Al-Nassr;Al-Ittihad:Al-Ahli;Los Angeles FC:LA Galaxy;Celtic:Rangers;Galatasaray:Fenerbahçe;Peñarol:Nacional;Colo-Colo:Universidad de Chile;Olimpia:Cerro Porteño`;
const CLASSICO = new Set(RIVAIS.split(";").flatMap((l) => { const [a, r] = l.split(":"); return r.split(",").flatMap((b) => [a + "|" + b, b + "|" + a]); }));
const classico = (s, a, b) => CLASSICO.has(s.nome(a) + "|" + s.nome(b));
// Patrocinadores inventados
const MARCAS = ["Café Maré Alta", "Banco Girassol", "Tênis Raposa", "Guaraná do Vale", "Lojas Pipa", "Rádio Farol", "Padaria Três Irmãos", "Seguros Âncora", "Mate Serrano", "Viação Andorinha Azul", "Telecom Vaga-lume", "Sorvetes Iglu"];

/* ---------- Sala ---------- */
const memo = new WeakMap(); // o que dá para recalcular não vai para o arquivo
function ligar(s) {
  exige(BASES[s.b || 1], "Save de uma versão mais nova do jogo."); const BASE = BD(s);
  const at = {
    nome: (c) => BASE.clubes[c].nome, pais: (c) => BASE.clubes[c].pais, conf: (c) => BASE.clubes[c].conf, uf: (c) => BASE.clubes[c].uf, lado: (c) => BASE.clubes[c].lado,
    forca: (c) => s.c[c].f, nomeLiga: (cod) => NOMES_LIGA[cod], ligaTopo: (p) => TOPO[p],
  };
  for (const k in at) Object.defineProperty(s, k, { value: at[k], enumerable: false, configurable: true });
  const el = BASE.clubes.map(() => []); s.j.forEach((j, i) => { if (j[CL] >= 0) el[j[CL]].push(i); });
  memo.set(s, { el });
  // A base de 2027 teve idades corrigidas: quem já joga recebe a idade certa e mantém nível e clube.
  if (s.b === 2 && s.j.length && s.idades !== BASE.corrigida) { BASE.jogadores.forEach((b, i) => { const j = s.j[i]; if (j && j[CL] !== FORA) j[ID] = b[4] + s.ano - 2027; }); s.idades = BASE.corrigida; }
  // Saves de versões antigas ganham aqui o que ainda não existia.
  for (const h of s.humanos) if (!h.saiu && h.clube != null) completar(s, h);
  return s;
}
function completar(s, h) {
  const k = s.c[h.clube], t = k.tat; if (!t) return;
  t.marca = t.marca || "zona"; t.foco = t.foco || "misto"; t.bat = t.bat || {}; if (t.assist == null) t.assist = true; if (k.torc == null) k.torc = 60;
  if (!k.patro && !k.ofertas) k.ofertas = ofertasPatro(s, h.clube); if (!h.meta && s.comps.length) h.meta = metaDe(s, h.clube);
  if (!k.jov) { k.jov = []; for (let n = 9 + (k.obra?.base || 0); n > 0; n--) garoto(s, h.clube, rnd(15, 19)); } k.s20 ||= { v: 0, e: 0, d: 0, ult: [] };
}
/* ---------- Categorias de base ---------- */
const FOCOS_BASE = { geral: [1, 0], intenso: [1.5, 7], posicao: [1.2, 2], calma: [0.7, 0] }; // quanto evolui, risco de se machucar em %
function garoto(s, c, idade, bonus = 0) {
  const [a, b] = SILABAS[grupoNome(s.pais(c))], k = s.c[c], n = k.obra?.base || 0, sobe = sorte(4 + n * 2) ? rnd(5, 10) : 0;
  const o = Math.round(lim(k.f - 27 + (idade - 15) * 2.4 + rnd(-4, 4) + n * 0.6 + bonus * 0.4, 25, 74)), pt = Math.round(lim(k.f - 7 + rnd(-8, 9) + n * 1.2 + bonus + sobe, o + 4, 95));
  const g = { id: (k.jn = (k.jn || 0) + 1), n: `${escolher(a)} ${escolher(b)}`, p: escolher("GDDDMMMAAA".split("")), o, pt, a: idade, f: "geral", g: 0, j: 0, m: 0, e: rnd(-3, 3) }; k.jov.push(g); return g;
}
const garotoV = (s, k, y) => { const n = k.obra?.base || 0, r = Math.max(1, 6 - n); return { id: y.id, n: y.n, p: y.p, o: Math.round(y.o), a: y.a, f: y.f, g: y.g, j: y.j, m: y.m > agora(s) ? y.m - agora(s) : 0, pt: s.op.ocultos ? [Math.max(Math.round(y.o), y.pt + y.e - r), Math.min(96, y.pt + y.e + r)] : [y.pt, y.pt], subiu: Math.round((y.o - (y.o0 ?? y.o)) * 10) / 10 }; };
function promover(s, c, y) { const i = s.j.length; s.extra.push([y.n, y.p, s.pais(c)]); s.j.push([-1, y.o, y.pt, Math.max(16, y.a), s.ano + 3, 100, 82, 0, 0, 0, 0, 0, 0, -1, 0, salarioDe(y.o), 0]); mover(s, i, c); s.c[c].jov = s.c[c].jov.filter((x) => x !== y); return i; }
function semanaBase(s, h) {
  const c = h.clube, k = s.c[c], sem = Math.floor(s.t / 2), bons = k.jov.filter((y) => !(y.m > agora(s)));
  for (const y of k.jov) { if (y.m > agora(s)) continue; const [ritmo, risco] = FOCOS_BASE[y.f] || [1, 0]; y.o0 ??= y.o; if (y.o < y.pt) y.o = Math.min(y.pt, y.o + 0.075 * ritmo * (1 + k.obra.base * 0.12) * (0.6 + Math.random() * 0.8) * (y.pt - y.o > 15 ? 1.4 : 1)); if (sorte(risco / 8)) { y.m = agora(s) + rnd(3, 10); avisar(s, h, `🩹 Base: ${y.n} sentiu o treino puxado e para por ${Math.ceil((y.m - agora(s)) / 2)} semanas.`); } }
  if (sem % 2 || sem < 3 || bons.length < 5) return;
  // jogo do sub-20: só para acompanhar, não mexe na tabela do profissional
  const time = [...bons].sort((a, b) => b.o - a.o).slice(0, 11), f = time.reduce((a, y) => a + y.o, 0) / time.length, r = escolher(s.liga.map((g, i) => (i !== c && g && s.pais(i) === s.pais(c) ? i : -1)).filter((i) => i >= 0)); if (r == null) return;
  const x = poisson(1.45 * Math.exp((f - (s.c[r].f - 20)) / 16)), y = poisson(1.3 * Math.exp((s.c[r].f - 20 - f) / 16)), gols = [];
  for (const q of time) q.j++; for (let n = x; n > 0; n--) { const l = time.flatMap((q) => Array({ G: 0, D: 1, M: 3, A: 6 }[q.p]).fill(q)), q = l.length ? escolher(l) : time[0]; q.g++; q.o = Math.min(q.pt, q.o + 0.1); gols.push(q.n); }
  k.s20[x > y ? "v" : x < y ? "d" : "e"]++; k.s20.ult.unshift([s.t, s.nome(r), x, y, gols]); k.s20.ult.length = Math.min(6, k.s20.ult.length);
}
function viradaBase(s, h) {
  const c = h.clube, k = s.c[c], p = k.s20.v * 3 + k.s20.e, n = k.s20.v + k.s20.e + k.s20.d; if (n > 12 && p / n > 2) { k.torc = lim((k.torc ?? 60) + 4); feed(s, `🌱 O sub-20 do ${s.nome(c)} fez a melhor campanha do ano.`, "titulo"); avisar(s, h, "🏆 O sub-20 terminou o ano em primeiro. A torcida adorou."); }
  k.s20 = { v: 0, e: 0, d: 0, ult: [] };
  for (const y of [...k.jov]) { y.a++; y.g = y.j = 0; y.o0 = y.o; if (y.a > 20) { if (cabe(s, c) && y.o >= k.f - 16) { promover(s, c, y); avisar(s, h, `🌱 ${y.n} fez 21 anos e subiu para o profissional.`); } else { k.jov = k.jov.filter((x) => x !== y); avisar(s, h, `👋 ${y.n} fez 21 anos e deixou a base.`); } } }
  let novos = 0; while (k.jov.length < 10 + k.obra.base && novos < 5 + k.obra.base) { garoto(s, c, rnd(15, 16)); novos++; } if (novos) avisar(s, h, `🌱 ${novos} ${novos === 1 ? "garoto novo chegou" : "garotos novos chegaram"} à base.`);
}
function ofertasPatro(s, c) {
  const b = receitaDe(s.c[c].f), m = embaralhar(MARCAS);
  return [["Seguro", 0.2, 0, 0], ["Por vitória", 0.12, 0.0045, 0], ["Por título", 0.13, 0, 0.09]].map(([tipo, f, v, t], i) => ({ marca: m[i], tipo, fixo: Math.round(b * f * rnd(92, 110) / 100), vit: Math.round(b * v), tit: Math.round(b * t) }));
}
function metaDe(s, c) {
  const l = s.liga.map((g, i) => (g === s.liga[c] ? i : -1)).filter((i) => i >= 0).sort((a, b) => s.c[b].f - s.c[a].f), p = l.indexOf(c) + 1, n = l.length, up = C.ACESSO.find((a) => a[1] === s.liga[c]);
  if (p <= 2) return { tx: "Brigar pelo título: terminar entre os 2 primeiros", max: 2 };
  if (up && p <= n * 0.4) return { tx: `Buscar o acesso: terminar entre os ${up[2]} primeiros`, max: up[2] };
  if (p <= n * 0.35) return { tx: `Terminar entre os ${Math.ceil(n * 0.35)} primeiros`, max: Math.ceil(n * 0.35) };
  if (p <= n * 0.7) return { tx: `Terminar na primeira metade: até o ${Math.ceil(n / 2)}º lugar`, max: Math.ceil(n / 2) };
  const q = C.ACESSO.find((a) => a[0] === s.liga[c]); return { tx: q ? "Escapar do rebaixamento" : `Não ficar entre os 3 últimos`, max: n - (q ? q[2] : 3) };
}
const NOMES_LIGA = {}, TOPO = {};
for (const b of Object.values(BASES)) for (const c of b.clubes) if (c.liga) { NOMES_LIGA[c.liga] = c.ligaNome; if (c.nivel === 1) TOPO[c.pais] = c.liga; }
const elenco = (s, c) => memo.get(s).el[c];
const nomeJ = (s, i) => (i < NB(s) ? BD(s).jogadores[i][0] : s.extra[i - NB(s)][0]), posJ = (s, i) => s.pos?.[i] || (i < NB(s) ? BD(s).jogadores[i][2] : s.extra[i - NB(s)][1]);
const nacJ = (s, i) => (i < NB(s) ? BD(s).jogadores[i][6] : s.extra[i - NB(s)][2]), marca = (s, i) => (i < NB(s) ? BD(s).jogadores[i][5] : 0);
function mover(s, i, c) { const j = s.j[i], m = memo.get(s).el; if (j[CL] >= 0) { const l = m[j[CL]], k = l.indexOf(i); if (k >= 0) l.splice(k, 1); const t = s.c[j[CL]].tat; if (t?.xi) t.xi = t.xi.filter((x) => x !== i); } j[CL] = c; if (c >= 0) m[c].push(i); }

function valor(s, i) {
  const j = s.j[i], a = j[ID];
  const fa = a <= 18 ? 1.6 : a <= 21 ? 1.5 : a <= 24 ? 1.3 : a <= 28 ? 1.1 : a <= 30 ? 0.8 : a <= 32 ? 0.5 : a <= 34 ? 0.28 : 0.12;
  const pot = a < 24 ? 1 + Math.max(0, j[PT] - j[OV]) * 0.05 : 1;
  const v = 9000 * Math.exp(0.218 * (j[OV] - 70)) * fa * pot * (j[CT] <= s.ano ? 0.75 : 1); // em R$ mil
  return Math.max(20, Math.round(v / (v > 10000 ? 500 : v > 1000 ? 50 : 5)) * (v > 10000 ? 500 : v > 1000 ? 50 : 5));
}
const salarioDe = (ov) => Math.max(12, Math.round(2100 * Math.exp(0.15 * (ov - 70)))); // R$ mil por ano
// receita do clube no jogo: cresce com a força e cobre a folha herdada de elencos inchados
const rec = (s, c) => receitaDe(s.c[c].f) * (s.c[c].rm || 1);
const receitaDe = (f) => Math.round(26 * salarioDe(f - 2.5) * 1.45);

function criarSala(salas, nome, op = {}) {
  let cod; do cod = Array.from({ length: 6 }, () => escolher("ABCDEFGHJKLMNPQRSTUVWXYZ23456789".split(""))).join(""); while (salas[cod]);
  const BASE = BASES[2], s = { codigo: cod, v: 1, b: 2, ano: 2027, t: 0, fase: "sala", versao: 0, prox: 1, nh: 1, humanos: [], modo: ["campeonato", "pais", "mundo"].includes(op.modo) ? op.modo : "campeonato",
    op: { intervalo: op.intervalo !== false, ocultos: op.ocultos !== false, demissao: op.demissao !== false, editor: op.editor === true }, liga: [], j: [], extra: [], c: [], comps: [], feed: [], propostas: [], emps: [], idades: BASE.corrigida, historico: [], rodada: null, criada: Date.now(), dono: 1, mudancas: [] };
  s.c = BASE.clubes.map((c) => ({ f: c.forca, d: Math.round(receitaDe(c.forca) * 0.7) })); s.liga = BASE.clubes.map((c) => c.liga);
  s.j = BASE.jogadores.map(([, c, , ov, id]) => { const pt = Math.min(94, Math.round(ov + (id < 24 ? Math.max(0, (24 - id) * 1.5 + rnd(-3, 5)) : id < 27 ? rnd(0, 2) : 0))); return [c, ov, pt, id, 2027 + rnd(0, 3), 100, 65, 0, 0, 0, 0, 0, 0, -1, 0, salarioDe(ov), 0]; });
  ligar(s); const h = entrar(s, nome); salas[cod] = s; return { s, h };
}
function entrar(s, nome) {
  nome = String(nome ?? "").replace(/\s+/g, " ").trim().slice(0, 18); exige(nome, "Digite seu nome.");
  // Nome repetido não deixa ninguém de fora: a segunda pessoa vira "Caue 2"
  const usado = (n) => s.humanos.some((h) => !h.saiu && h.nome.toLowerCase() === n.toLowerCase()), puro = nome;
  for (let i = 2; usado(nome); i++) nome = `${puro.slice(0, 15).trim()} ${i}`;
  exige(s.humanos.filter((h) => !h.saiu).length < 12, "A sala está cheia.");
  const h = { id: s.nh++, nome, token: crypto.randomBytes(24).toString("hex"), clube: null, pronto: false, visto: Date.now(), avisos: [], titulos: [], convites: [], olheiros: [], conf: 60, v: 0, e: 0, d: 0 };
  s.humanos.push(h); return h;
}
const sessao = (s, t) => { const h = s.humanos.find((h) => h.token === t && !h.saiu); exige(h, "Sessão inválida. Entre na sala de novo.", 401); return h; };
const ativos = (s) => s.humanos.filter((h) => !h.saiu), donoDe = (s, c) => ativos(s).find((h) => h.clube === c);
const feed = (s, texto, tipo = "") => { s.feed.unshift([texto, s.ano, s.t, tipo]); if (s.feed.length > 120) s.feed.length = 120; };
const avisar = (s, h, texto) => { h.avisos.unshift([texto, s.ano, s.t]); if (h.avisos.length > 60) h.avisos.length = 60; };

function podeClube(s, h, c) {
  const b = BD(s).clubes[c]; if (!b || !s.liga[c]) return "Clube indisponível.";
  const d = donoDe(s, c); if (d && d !== h) return `Já é de ${d.nome}.`;
  const outros = ativos(s).filter((x) => x !== h && x.clube != null);
  if (s.fase === "sala" && outros.length) {
    if (s.modo === "campeonato" && s.liga[outros[0].clube] !== s.liga[c]) return `Nesta sala todos jogam a mesma divisão: ${s.nomeLiga(s.liga[outros[0].clube])}.`;
    if (s.modo === "pais" && s.pais(outros[0].clube) !== s.pais(c)) return `Nesta sala todos ficam no mesmo país: ${s.pais(outros[0].clube)}.`;
  }
  return null;
}
function assumir(s, h, c) {
  const antigo = h.clube; if (antigo != null) delete s.c[antigo].tat;
  s.c[c].rm = lim((elenco(s, c).reduce((a, i) => a + s.j[i][SA], 0) * 1.12) / receitaDe(s.c[c].f), 1, 2.2);
  h.clube = c; h.conf = 60; h.convites = []; h.pronto = false;
  const k = s.c[c]; k.d = Math.max(k.d, Math.round(receitaDe(k.f) * 0.5));
  k.tat = { form: "4-3-3", ment: 0, estilo: "equilibrado", treino: "equilibrado", xi: [], auto: true }; k.obra = k.obra || { estadio: 0, ct: 0, base: 0 }; k.ingresso = k.ingresso || 1; k.caixa = k.caixa || [];
  k.tat.xi = melhorTime(s, c).ids; delete k.patro; delete k.ofertas; delete h.meta; delete h.neg; completar(s, h);
  if (s.fase === "jogo") feed(s, `${h.nome} assumiu o ${s.nome(c)}.`, "tecnico");
}
function comecar(s, h) {
  exige(h.id === s.dono, "Só quem criou a sala começa."); exige(s.fase === "sala", "A carreira já começou.");
  exige(ativos(s).every((x) => x.clube != null), "Falta alguém escolher o clube.");
  s.fase = "jogo"; C.montar(s, null); ativos(s).forEach((x) => completar(s, x)); feed(s, "A temporada de 2027 começou!"); posicionar(s);
}

/* ---------- Escalação e força ---------- */
const disponivel = (s, i) => { const j = s.j[i]; return j[LE] <= agora(s) && j[SU] <= 0; };
const semanas = (d) => { const n = Math.max(1, Math.ceil(d / 2)); return `em ${n} ${n === 1 ? "semana" : "semanas"}`; };
const agora = (s) => (s.ano - 2027) * DATAS + s.t;
const rende = (s, i) => { const j = s.j[i]; return j[OV] * (0.86 + 0.14 * (j[EN] / 100)) + (j[MO] - 60) * 0.03; };
function melhorTime(s, c, form = "4-3-3") {
  const [d, m, a] = FORMACOES[form], q = { G: 1, D: d, M: m, A: a }, ids = [], ps = [];
  const l = elenco(s, c).filter((i) => disponivel(s, i)).map((i) => [i, rende(s, i), posJ(s, i)]).sort((x, y) => y[1] - x[1]);
  for (const [i, , p] of l) if (q[p] > 0) { q[p]--; ids.push(i); ps.push(p); }
  // Falta gente na posição: improvisa com quem sobrou.
  for (const p of "GDMA") while (q[p] > 0) { q[p]--; const x = l.find(([i, , q2]) => !ids.includes(i) && (p === "G" || q2 !== "G")) || l.find(([i]) => !ids.includes(i)); if (!x) continue; ids.push(x[0]); ps.push(p); }
  return ordenar(ids, ps, form);
}
function ordenar(ids, ps, form) { const o = [...ids.keys()].sort((a, b) => "GDMA".indexOf(ps[a]) - "GDMA".indexOf(ps[b])); return { ids: o.map((k) => ids[k]), ps: o.map((k) => ps[k]), form }; }
const vagasDe = (form) => { const [d, m, a] = FORMACOES[form]; return ["G", ...Array(d).fill("D"), ...Array(m).fill("M"), ...Array(a).fill("A")]; };
function timeDe(s, c) {
  const t = s.c[c].tat; if (!t || !donoDe(s, c)) return melhorTime(s, c);
  if (t.auto || !t.xi?.length) { const m = melhorTime(s, c, t.form); t.xi = m.ids; return m; }
  const v = vagasDe(t.form), ids = t.xi.filter((i) => s.j[i][CL] === c && disponivel(s, i)).slice(0, 11), sobra = elenco(s, c).filter((i) => disponivel(s, i) && !ids.includes(i)).sort((a, b) => rende(s, b) - rende(s, a));
  // Cada um vai para a vaga da sua posição; buraco é preenchido pelo melhor do banco.
  const post = Array(11).fill(null), resto = [];
  for (const i of ids) { const k = v.findIndex((p, x) => p === posJ(s, i) && post[x] == null); if (k >= 0) post[k] = i; else resto.push(i); }
  for (let k = 0; k < 11; k++) if (post[k] == null) { const x = resto.findIndex((i) => (v[k] === "G") === (posJ(s, i) === "G")); if (x >= 0) post[k] = resto.splice(x, 1)[0]; else { const b = sobra.findIndex((i) => posJ(s, i) === v[k]); post[k] = b >= 0 ? sobra.splice(b, 1)[0] : resto.shift() ?? sobra.shift() ?? null; } }
  const ok = post.map((i, k) => [i, v[k]]).filter(([i]) => i != null); t.xi = ok.map(([i]) => i); return { ids: t.xi, ps: ok.map(([, p]) => p), form: t.form };
}
function linhas(s, c, t, fora = new Set()) {
  const S = { G: [0, 0], D: [0, 0], M: [0, 0], A: [0, 0] };
  t.ids.forEach((i, k) => { if (fora.has(i)) return; const p = t.ps[k], q = posJ(s, i); S[p][0] += rende(s, i) - (p === q ? 0 : p === "G" || q === "G" ? 28 : Math.abs("DMA".indexOf(p) - "DMA".indexOf(q)) * 5); S[p][1]++; });
  const m = (p, n) => (S[p][1] ? S[p][0] / S[p][1] + (S[p][1] - n) * 1.1 : 35), a = m("A", 3), me = m("M", 3), d = m("D", 4), g = S.G[1] ? S.G[0] : 30;
  const x = s.c[c].tat?.treino, bonus = x === "ataque" ? [1, 0] : x === "defesa" ? [0, 1] : [0, 0], cap = s.c[c].tat?.bat?.cap, capitao = cap != null && t.ids.includes(cap) && !fora.has(cap) ? 0.5 : 0, falta = (11 - t.ids.length + fora.size) * 2.2 - capitao;
  return { atk: 0.5 * a + 0.38 * me + 0.12 * d + bonus[0] - falta, def: 0.3 * g + 0.45 * d + 0.25 * me + bonus[1] - falta };
}

/* ---------- Partida ---------- */
const estiloDe = (s, c) => s.c[c].tat?.estilo || ESTILOS[(c * 7) % 4];
function esperado(s, a, b, ta, tb, fa, fb, neutro) {
  const A = linhas(s, a, ta, fa), B = linhas(s, b, tb, fb), x = s.c[a].tat, y = s.c[b].tat, casa = 1.1 + (s.c[a].torc ?? 60) * 0.0007;
  let ga = 1.32 * Math.exp((A.atk - B.def) / 17) * (neutro ? 1 : casa), gb = 1.2 * Math.exp((B.atk - A.def) / 17) * (neutro ? 1.1 : 0.94);
  for (const [t, eu] of [[x, 0], [y, 1]]) if (t) { const m = t.ment; if (m > 0) { ga *= eu ? 1.17 : 1.2; gb *= eu ? 1.2 : 1.17; } if (m < 0) { ga *= 0.8; gb *= 0.8; } if (t.marca === "individual") { if (eu) ga *= 0.92; else gb *= 0.92; } }
  // atacar pelos lados castiga 3 zagueiros; pelo centro, meio-campo com 3 ou menos
  const foco = (t, op) => { const [d, m] = FORMACOES[op.form] || [4, 3]; return t?.foco === "lados" ? (d === 3 ? 1.12 : d === 5 ? 0.94 : 1.01) : t?.foco === "centro" ? (m <= 3 ? 1.08 : m === 5 ? 0.94 : 1) : 1; }; ga *= foco(x, tb); gb *= foco(y, ta);
  const ea = estiloDe(s, a), eb = estiloDe(s, b); if (VENCE[ea] === eb) ga *= 1.1; if (VENCE[eb] === ea) gb *= 1.1;
  return [ga, gb, A, B];
}
function poisson(l) { let k = 0, p = Math.random(); const e = Math.exp(-l); while (p > e) { k++; p *= Math.random(); } return k; }
function quem(s, t, fora, pesos) { const l = t.ids.map((i, k) => [i, fora.has(i) ? 0 : pesos[t.ps[k]] * Math.exp((s.j[i][OV] - 70) / 14)]); let x = Math.random() * l.reduce((a, b) => a + b[1], 0); for (const [i, p] of l) if ((x -= p) <= 0) return i; return l[l.length - 1]?.[0] ?? null; }
const LANCES = ["{a} arrisca de longe e a bola passa raspando.", "{g} faz uma defesa enorme no chute de {a}!", "{a} acerta a trave!", "Escanteio para o {t}. A zaga afasta.", "{a} dribla dois e é desarmado na hora certa.", "Pressão do {t}: três chutes seguidos bloqueados.", "{a} recebe livre e se enrola com a bola.", "Contra-ataque rápido do {t}, mas o passe de {a} sai forte."];
// Cor local da transmissão: não conta para nada, só dá vida ao jogo.
const CLIMA = ["A torcida do {t} canta sem parar.", "{a} pede a bola na ponta direita.", "Troca de passes do {t} no meio-campo.", "{a} dá um chapéu no marcador e a arquibancada vibra!", "O técnico do {t} grita na beira do campo.", "{a} e o marcador se estranham, mas o juiz separa.", "Bandeira levantada: impedimento de {a}.", "{a} escorrega na hora do passe.", "Lateral para o {t}.", "O {t} valoriza a posse e esfria o jogo.", "{a} faz fila, mas a bola sai pela linha de fundo.", "O juiz para tudo para uma conversa com {a}.", "Cruzamento de {a} direto nas mãos do goleiro.", "A torcida do {t} reclama de um toque no braço. O juiz manda seguir.", "{a} arranca aplausos com um lançamento de 40 metros.", "Falta em {a} no meio-campo.", "O {t} aperta a saída de bola.", "{a} corre para salvar a bola em cima da linha lateral.", "Um cachorro invade o gramado e rouba a cena por alguns segundos!", "Sobe a ola no estádio."];
// jogo humano: guarda tudo o que aparece na transmissão
function abrirJogo(s, c, j) { return { c: c.id, a: j[1], b: j[2], ga: 0, gb: 0, ev: [], ta: timeDe(s, j[1]), tb: timeDe(s, j[2]), fora: [], subs: [0, 0], est: [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]], ass: [], car: [], neutro: neutroDe(c, j) }; }
const neutroDe = (c, j) => ["INT", "MUN", "SUE", "REC"].includes(c.id) || c.id.startsWith("SC-") || (j[5] === 2 && j[8] >= 0 && !c.plano[c.e]?.finalDupla);
function metade(s, g, tempo) {
  const fora = new Set(g.fora), [la, lb, A, B] = esperado(s, g.a, g.b, g.ta, g.tb, fora, fora, g.neutro), ini = [1, 46, 91][tempo], fim = [45, 90, 120][tempo], parte = tempo === 2 ? 0.3 : 0.5, ev = [];
  const lado = (x) => (x ? [g.tb, g.b, g.ta] : [g.ta, g.a, g.tb]);
  [la, lb].forEach((l, x) => { for (let k = poisson(l * parte); k > 0; k--) ev.push([rnd(ini, fim), "gol", x]); for (let k = rnd(0, 2) + (l > 1.6 ? 1 : 0); k > 0; k--) ev.push([rnd(ini, fim), "lance", x]); if (sorte(s.c[x ? g.b : g.a].tat?.marca === "individual" ? 60 : 42)) ev.push([rnd(ini, fim), "amarelo", x]); if (sorte(3)) ev.push([rnd(ini, fim), "vermelho", x]); if (sorte(9)) ev.push([rnd(ini, fim), "lesao", x]); });
  ev.sort((a, b) => a[0] - b[0]);
  // números da partida: finalizações, no alvo, escanteios, faltas e posse
  const pa = lim(50 + (A.atk + A.def - B.atk - B.def) * 0.7 + (estiloDe(s, g.a) === "posse" ? 6 : 0) - (estiloDe(s, g.b) === "posse" ? 6 : 0) + rnd(-4, 4), 25, 75);
  [la, lb].forEach((l, x) => { const e = g.est[x], alvo = poisson(l * parte * 2) + ev.filter((v) => v[1] === "gol" && v[2] === x).length; e[1] += alvo; e[0] += alvo + poisson(l * parte * 3 + 0.6); e[2] += poisson(l * parte * 2.6 + 0.5); e[3] += poisson(tempo === 2 ? 2 : 5.5); e[4] += (x ? 100 - pa : pa) * (tempo === 2 ? 0.7 : 1); });
  for (const e of ev) {
    const [t, c, op] = lado(e[2]), P = { gol: { G: 0, D: 0.5, M: 1.4, A: 3.4 }, lance: { G: 0, D: 0.4, M: 1.5, A: 2.5 } }[e[1]] || { G: 0.1, D: 1.6, M: 1.3, A: 0.7 };
    const i = quem(s, t, fora, P); if (i == null) continue; const n = nomeJ(s, i), j = s.j[i];
    if (e[1] === "gol") {
      const bat = s.c[c].tat?.bat || {}, no = (q) => q != null && t.ids.includes(q) && !fora.has(q), r = Math.random() * 100; let a = i, as = null, como = "";
      if (r < 11) { // pênalti: o batedor escolhido assume
        a = no(bat.pen) ? bat.pen : t.ids.filter((q) => !fora.has(q)).sort((p, q) => s.j[q][OV] + (posJ(s, q) === "A" ? 4 : 0) - s.j[p][OV] - (posJ(s, p) === "A" ? 4 : 0))[0];
        if (sorte(lim(24 - (s.j[a][OV] - 70) * 0.7 + (posJ(s, a) === "D" ? 6 : posJ(s, a) === "G" ? 14 : 0), 8, 45))) { e[1] = "perdeu"; e[3] = `Pênalti para o ${s.nome(c)}… ${nomeJ(s, a)} bate e ${sorte(60) ? `${op.ids[0] != null ? nomeJ(s, op.ids[0]) : "o goleiro"} defende!` : "manda para fora!"}`; continue; }
        como = ", de pênalti";
      } else if (r < 18) { if (no(bat.falta)) a = bat.falta; como = ", em cobrança de falta"; }
      else if (r < 32) { a = quem(s, t, fora, { G: 0, D: 2.2, M: 0.9, A: 2 }) ?? i; as = no(bat.esc) && bat.esc !== a ? bat.esc : quem(s, t, new Set([...fora, a]), { G: 0, D: 0.4, M: 2.4, A: 0.8 }); como = ", de cabeça no escanteio"; }
      else if (sorte(74)) as = quem(s, t, new Set([...fora, i]), { G: 0.05, D: 0.9, M: 2.4, A: 1.6 });
      if (as === a) as = null; if (e[2]) g.gb++; else g.ga++; s.j[a][GO]++; s.j[a][NT] += 0.9; if (as != null) { s.j[as][AS]++; s.j[as][NT] += 0.5; g.ass.push(as); }
      e[3] = `GOL do ${s.nome(c)}! ${nomeJ(s, a)}${como}${as != null ? `, com passe de ${nomeJ(s, as)}` : ""}.`; e[4] = a; (g.gols = g.gols || []).push([a, e[0], e[2]]);
    }
    else if (e[1] === "lance") e[3] = escolher(LANCES).replace("{a}", n).replace("{t}", s.nome(c)).replace("{g}", op.ids[0] != null ? nomeJ(s, op.ids[0]) : "O goleiro");
    else if (e[1] === "amarelo") { j[CA]++; g.car.push([i, 0.4]); if (j[CA] % 3 === 0) j[SU] = 2; e[3] = `Cartão amarelo para ${n}${j[CA] % 3 === 0 ? ". É o terceiro: fora do próximo jogo" : ""}.`; }
    else if (e[1] === "vermelho") { j[SU] = 2; g.car.push([i, 1.8]); fora.add(i); g.fora.push(i); e[3] = `Cartão vermelho! ${n} está expulso.`; }
    else { const d = rnd(3, 18); j[LE] = agora(s) + d; e[3] = `${n} sente a perna e preocupa: cerca de ${Math.ceil(d / 2)} ${d > 2 ? "semanas" : "semana"} fora.`; const h = donoDe(s, c); if (h) avisar(s, h, `🩹 ${n} se machucou e volta em ${Math.ceil(d / 2)} semanas.`);
      const b = elenco(s, c).filter((x) => !t.ids.includes(x) && disponivel(s, x) && !g.fora.includes(x)).sort((x, y) => (posJ(s, y) === posJ(s, i)) - (posJ(s, x) === posJ(s, i)) || s.j[y][OV] - s.j[x][OV])[0];
      if (b != null && g.subs[e[2]] < 5) { t.ids[t.ids.indexOf(i)] = b; g.fora.push(i); g.subs[e[2]]++; e[3] += ` Entra ${nomeJ(s, b)}.`; } else { fora.add(i); g.fora.push(i); } }
  }
  const usados = new Set(ev.map((e) => e[0])), frases = embaralhar(CLIMA); for (let k = tempo === 2 ? 2 : 6; k > 0; k--) { const m = rnd(ini, fim - 1), x = rnd(0, 1), [t, c] = lado(x), i = quem(s, t, fora, { G: 0, D: 1, M: 1.4, A: 1.4 }); if (usados.has(m) || i == null) continue; usados.add(m); ev.push([m, "clima", x, frases[k].replace("{a}", nomeJ(s, i)).replace("{t}", s.nome(c))]); }
  ev.sort((a, b) => a[0] - b[0]); g.ev.push(...ev.map((e) => e.slice(0, 5)));
}
function cansar(s, t) { for (const i of t.ids) { const j = s.j[i]; j[EN] = lim(j[EN] - rnd(9, 13) - Math.max(0, j[ID] - 30) * 0.7); j[JG]++; j[NT] += 6.1 + Math.random() * 0.9; } }
function jogoRapido(s, c, j) {
  const a = j[1], b = j[2], ta = timeDe(s, a), tb = timeDe(s, b), v = new Set(), [la, lb] = esperado(s, a, b, ta, tb, v, v, neutroDe(c, j)), _z = 0; let ga = poisson(la), gb = poisson(lb);
  // mata-mata empatado: prorrogação antes dos pênaltis
  j[3] = ga; j[4] = gb; if (C.precisaPenaltis(c, j)) { ga += poisson(la * 0.3); gb += poisson(lb * 0.3); }
  for (const [t, n] of [[ta, ga], [tb, gb]]) for (let k = 0; k < n; k++) { const i = quem(s, t, v, { G: 0, D: 0.5, M: 1.4, A: 3.4 }); if (i == null) continue; s.j[i][GO]++; s.j[i][NT] += 0.9; if (sorte(72)) { const as = quem(s, t, new Set([i]), { G: 0.05, D: 0.9, M: 2.4, A: 1.6 }); if (as != null && as !== i) { s.j[as][AS]++; s.j[as][NT] += 0.5; } } }
  for (const t of [ta, tb]) { if (sorte(10) && t.ids.length) s.j[escolher(t.ids)][LE] = agora(s) + rnd(3, 18); if (sorte(7) && t.ids.length) s.j[escolher(t.ids)][SU] = 2; }
  cansar(s, ta); cansar(s, tb); fechar(s, c, j, ga, gb, ta, tb);
}
function fechar(s, c, j, ga, gb, ta, tb) {
  j[3] = ga; j[4] = gb;
  if (C.precisaPenaltis(c, j)) j[6] = j[6] || (sorte(50 + (linhas(s, j[1], ta).def - linhas(s, j[2], tb).def) * 0.7) ? 1 : 2);
  const cla = classico(s, j[1], j[2]);
  [[j[1], ga, gb, ta], [j[2], gb, ga, tb]].forEach(([k, x, y, t], lado) => {
    const h = donoDe(s, k), m = x > y ? 4 : x < y ? -4 : 0; for (const i of t.ids) { s.j[i][MO] = lim(s.j[i][MO] + m); s.j[i][NT] += m / 12; } if (!h) return;
    const cl = s.c[k], dif = s.c[lado ? j[1] : j[2]].f - cl.f;
    h.conf = lim(h.conf + (x > y ? 2.5 + Math.max(0, dif) * 0.3 : x < y ? -3 + Math.min(4, Math.max(-3, dif * 0.4)) : dif > 2 ? 1 : -0.7)); h[x > y ? "v" : x < y ? "d" : "e"]++;
    cl.torc = lim((cl.torc ?? 60) + (x > y ? 2 : x < y ? -2.2 : -0.3) * (cla ? 3 : 1)); if (cla && x !== y) avisar(s, h, x > y ? `🔥 Vitória no clássico! A torcida está em festa.` : `😤 Derrota no clássico. A torcida cobra resposta.`);
    if (cl.bicho) { if (x > y) { lancar(s, k, -cl.bicho, "Bicho pela vitória"); for (const i of t.ids) s.j[i][MO] = lim(s.j[i][MO] + 1 + (cl.bichoN || 1)); } cl.bicho = cl.bichoN = 0; }
    const cat = cla && x !== y ? (x > y ? "classicoV" : "classicoD") : x - y >= 3 ? "goleada" : y - x >= 3 ? "vexame" : x > y ? "vitoria" : x < y ? "derrota" : "empate"; if (cla || Math.abs(x - y) >= 3 || sorte(30)) h.col = { q: cat, t: agora(s), adv: s.nome(lado ? j[1] : j[2]) }; else delete h.col;
    if (x > y && cl.patro?.vit) lancar(s, k, cl.patro.vit, `Bônus de vitória: ${cl.patro.marca}`);
    if (!lado && !neutroDe(c, j)) { const lot = lim(46 + (cl.torc ?? 60) * 0.4 + (cla ? 15 : 0) + (s.c[j[2]].f - 70) * 0.8 - (cl.ingresso - 1) * 45, 12, 100) / 100, r = Math.round((rec(s, k) * 0.35 / 24) * lot * 1.35 * cl.ingresso * (1 + (cl.obra?.estadio || 0) * 0.14)); lancar(s, k, r, `Bilheteria: ${s.nome(k)} x ${s.nome(j[2])}`); }
  });
}
// [resposta, torcida, diretoria, moral do elenco, o que aconteceu]
const COLETIVAS = {
  vitoria: { p: "Professor, o que fez a diferença hoje?", r: [["O mérito é todo dos jogadores", 0, 0, 2, "O elenco gostou de ouvir."], ["Seguimos o plano à risca", 0, 2, 0, "A diretoria aprovou o discurso."], ["Nossa torcida empurrou o time", 3, 0, 0, "A torcida adorou."]] },
  derrota: { p: "O que deu errado hoje?", r: [["A culpa é minha", 0, -1, 3, "O elenco se sentiu protegido."], ["Faltou entrega de alguns", 2, 0, -3, "A torcida concordou. O vestiário, nem tanto."], ["Vamos trabalhar e corrigir", 0, 1, 1, "Resposta segura, sem polêmica."]] },
  empate: { p: "O empate foi justo?", r: [["Merecíamos vencer", 1, 0, 1, "O time gostou da confiança."], ["Foi um ponto importante", -1, 1, 0, "A diretoria entendeu. A torcida queria mais."], ["O adversário foi muito bem", 0, 0, -1, "Elegante, mas o elenco esperava defesa."]] },
  goleada: { p: "Que placar! Dá para sonhar com título?", r: [["Pés no chão, é jogo a jogo", 0, 2, 0, "A diretoria gostou da calma."], ["Esse time pode tudo!", 4, -1, 1, "A torcida foi à loucura."], ["Hoje é dia de elogiar o grupo", 0, 0, 3, "Vestiário em festa."]] },
  vexame: { p: "Como explicar um placar desses?", r: [["Peço desculpas à torcida", 3, 0, -1, "A torcida respeitou a atitude."], ["Assumo toda a responsabilidade", 0, -2, 4, "O elenco fechou com você."], ["Vai ter mudança no time", 1, 1, -3, "Ficou um clima tenso no vestiário."]] },
  classicoV: { p: "Vencer o clássico tem outro sabor?", r: [["A cidade é nossa!", 5, -1, 1, "A torcida vai cantar a semana toda."], ["Respeito ao rival, mas fomos melhores", 1, 2, 1, "Elegante até na vitória."], ["Dedico ao grupo", 0, 0, 3, "O elenco se abraçou."]] },
  classicoD: { p: "A torcida está sentida com o clássico. O que dizer a ela?", r: [["A dor é nossa também", 3, 0, 0, "A torcida sentiu sinceridade."], ["Vamos dar o troco no próximo", 2, -1, 1, "Promessa feita. Agora é cumprir."], ["O juiz atrapalhou", 1, -2, 1, "Deu manchete, e a diretoria não gostou."]] },
};
const empV = (s, h) => h.emp && h.emp.t === agora(s) && { i: h.emp.i, n: nomeJ(s, h.emp.i), q: h.emp.q, op: h.emp.q.op ? opcaoEmp(s, h.emp.i) : 0, l: h.emp.l.map(([x, v, r]) => [x, s.nome(x), s.nomeLiga(s.liga[x]), v, r]) };
function lancar(s, c, v, motivo) { const k = s.c[c]; k.d += v; if (k.tat) { (k.caixa = k.caixa || []).unshift([v, motivo, s.ano, s.t]); if (k.caixa.length > 60) k.caixa.length = 60; } }

/* ---------- Avanço do calendário ---------- */
const jogosDoDia = (s) => { const l = []; for (const c of s.comps) if (!c.fim) for (const j of c.jogos) if (j[0] === s.t && j[3] == null) l.push([c, j]); return l; };
const humanosNoDia = (s) => { const d = new Set(jogosDoDia(s).flatMap(([, j]) => [j[1], j[2]])); return ativos(s).filter((h) => h.clube != null && d.has(h.clube)); };
// Anda pelos dias sem jogo de ninguém e para no próximo dia de alguém.
function posicionar(s) { let n = 0; while (s.fase === "jogo" && n++ < DATAS) { if (s.t >= DATAS) { virada(s); break; } if (humanosNoDia(s).length) break; dia(s, []); } }
function dia(s, prontos) {
  const feitos = new Set(prontos.map(([, j]) => j));
  for (const [c, j] of jogosDoDia(s)) if (!feitos.has(j)) jogoRapido(s, c, j);
  for (const c of s.comps) if (!c.fim) { const antes = c.campeao; C.andar(s, c); if (c.campeao != null && antes == null) campeao(s, c); }
  for (const j of s.j) { if (j[EN] < 100) j[EN] = Math.min(100, j[EN] + 6.5); if (j[SU] > 0) j[SU]--; }
  if (s.t % 2) semana(s);
  s.t++; if (s.t === 100) C.fimDeAno(s);
}
const PREMIO = (c) => (c.continental ? { UCL: 540000, LIB: 140000, UEL: 160000, SUL: 60000, MUN: 600000, INT: 60000 }[c.id] || 45000 : c.liga ? receitaDe(75) * 0.12 : c.uf ? 5000 : c.id.startsWith("SC-") ? 8000 : c.id === "CP-Brasil" ? 90000 : 45000);
function campeao(s, c) {
  const k = c.campeao, h = donoDe(s, k), p = Math.round(PREMIO(c)); s.historico.push({ ano: s.ano, id: c.id, comp: c.nome, c: k, h: h?.nome }); lancar(s, k, p, `Título: ${c.nome}`);
  if (h && s.c[k].patro?.tit) lancar(s, k, s.c[k].patro.tit, `Bônus de título: ${s.c[k].patro.marca}`);
  if (h) { s.c[k].torc = lim((s.c[k].torc ?? 60) + 15); h.titulos.push([s.ano, c.nome, k]); h.conf = lim(h.conf + 15); avisar(s, h, `🏆 Você é campeão: ${c.nome}! Prêmio de ${dinheiro(p)}.`); }
  if (h || c.continental || c.copa || (c.liga && BD(s).clubes[k].nivel === 1) || ativos(s).some((x) => x.clube != null && s.pais(x.clube) === s.pais(k))) feed(s, `🏆 ${s.nome(k)} é campeão: ${c.nome}.`, "titulo");
}
const janela = (s) => s.t < 28 || (s.t >= 52 && s.t < 70);
function semana(s) {
  const sem = Math.floor(s.t / 2);
  for (const h of ativos(s)) if (h.clube != null) {
    const c = h.clube, k = s.c[c], folha = folhaDe(s, c) / 52; if (!k.patro && k.ofertas && sem >= 4) { k.patro = k.ofertas[0]; delete k.ofertas; avisar(s, h, `🤝 Sem resposta sua, a diretoria fechou com ${k.patro.marca}.`); }
    k.d += Math.round((rec(s, c) * 0.56 + (k.patro?.fixo || 0)) / 52 - folha - ((k.obra.estadio + k.obra.ct + k.obra.base) * receitaDe(k.f) * 0.004) / 52);
    if (k.d < 0 && sem % 4 === 0) { h.conf = lim(h.conf - 4); avisar(s, h, "💸 O caixa está no vermelho. A diretoria não gostou."); }
    if (sem % 4 === 3) for (const i of elenco(s, c)) { const j = s.j[i]; if (j[OV] < j[PT]) { const f = (j[ID] < 24 ? 0.24 : 0.12) * (1 + k.obra.ct * 0.15) * (k.tat.treino === "jovens" && j[ID] < 23 ? 1.6 : 1) * (j[JG] > sem / 3 ? 1.3 : 0.8); j[OV] = Math.min(j[PT], j[OV] + f); } }
    semanaBase(s, h);
    // quem está emprestado evolui jogando fora
    if (sem % 4 === 3) for (const e of s.emps || []) if (e.de === c) { const j = s.j[e.i]; if (j[OV] < j[PT] && j[JG] > sem / 4) j[OV] = Math.min(j[PT], j[OV] + (j[ID] < 24 ? 0.4 : 0.15)); }
    if (k.banco) { const p = Math.min(k.banco.deve, k.banco.parc); k.banco.deve -= p; k.d -= p; if (k.banco.deve <= 0) { delete k.banco; avisar(s, h, "🏦 Empréstimo do banco quitado."); } }
    if (k.tat.treino === "físico") for (const i of elenco(s, c)) s.j[i][EN] = Math.min(100, s.j[i][EN] + 4);
    if (janela(s)) procurados(s, h);
    for (const o of h.olheiros) if (!o.pronto && agora(s) >= o.em) relatorio(s, h, o);
    if (s.op.demissao && h.conf <= 6) demitir(s, h);
  }
  for (const e of [...(s.emps || [])]) if (agora(s) >= e.ate) voltar(s, e, "acabou");
  for (const p of s.propostas) if (p.st === "aberta" && agora(s) > p.ate) { p.st = "expirada"; }
  if (s.propostas.length > 200) s.propostas = s.propostas.slice(-200);
  if (janela(s)) for (let k = 0; k < 40; k++) mercadoRobo(s);
}
function demitir(s, h) { const c = h.clube; feed(s, `${h.nome} foi demitido do ${s.nome(c)}.`, "tecnico"); avisar(s, h, `📦 A diretoria do ${s.nome(c)} encerrou seu contrato. Escolha uma nova proposta.`); delete s.c[c].tat; h.clube = null; h.convites = convites(s, s.c[c].f - 4, s.pais(c)); }
function convites(s, f, pais) { const l = s.liga.map((g, i) => (g && !donoDe(s, i) ? i : -1)).filter((i) => i >= 0), d = (i) => Math.abs(s.c[i].f - f) + (s.pais(i) === pais ? 0 : 3) + Math.random() * 3; return l.map((i) => [i, d(i)]).sort((a, b) => a[1] - b[1]).slice(0, 5).map((x) => x[0]); }

// O que falta para o dia acontecer: só quem joga precisa confirmar.
const faltam = (s) => { const n = s.rodada?.meio ? ativos(s).filter((h) => h.clube != null && s.rodada.jogos.some((g) => g.a === h.clube || g.b === h.clube)) : humanosNoDia(s); return n.filter((h) => !h.pronto); };
function tentar(s) {
  if (s.fase !== "jogo" || faltam(s).length) return false;
  const limpa = () => ativos(s).forEach((h) => (h.pronto = false));
  if (s.rodada?.meio) { const js = jogosDoDia(s); terminarRodada(s, js); limpa(); return true; }
  const js = jogosDoDia(s), meus = js.filter(([, j]) => donoDe(s, j[1]) || donoDe(s, j[2])); if (!meus.length) { posicionar(s); limpa(); return true; }
  s.rodada = { n: s.prox++, ano: s.ano, t: s.t, meio: true, jogos: meus.map(([c, j]) => abrirJogo(s, c, j)) };
  s.rodada.jogos.forEach((g) => metade(s, g, 0)); if (!s.op.intervalo) terminarRodada(s, js); limpa(); return true;
}
function terminarRodada(s, js) {
  const prontos = [];
  for (const g of s.rodada.jogos) {
    // quem trocou o time no intervalo entra agora
    [["ta", g.a, 0], ["tb", g.b, 1]].forEach(([k, c, x]) => { const h = donoDe(s, c); if (!h || !g["novo" + x]) return; const v = timeDe(s, c), ok = v.ids.filter((i) => !g.fora.includes(i)); const muda = ok.filter((i) => !g[k].ids.includes(i)).length; if (ok.length >= g[k].ids.filter((i) => !g.fora.includes(i)).length && muda + g.subs[x] <= 5) { g[k] = { ids: ok, ps: v.ids.map((i, q) => [i, v.ps[q]]).filter(([i]) => ok.includes(i)).map((z) => z[1]), form: v.form }; g.subs[x] += muda; if (muda) g.ev.push([46, "troca", x, `${s.nome(c)} volta com ${muda} ${muda === 1 ? "mudança" : "mudanças"}.`]); } });
    [["ta", g.a, 0], ["tb", g.b, 1]].forEach(([k, c, x]) => { if (donoDe(s, c) && s.c[c].tat.assist && !g["novo" + x]) descansar(s, g, k, c, x); });
    metade(s, g, 1);
    const [c, j] = js.find(([c, j]) => c.id === g.c && j[1] === g.a && j[2] === g.b); j[3] = g.ga; j[4] = g.gb;
    if (C.precisaPenaltis(c, j)) { g.pro = true; g.ev.push([91, "troca", 0, "Vai para a prorrogação!"]); metade(s, g, 2); j[3] = g.ga; j[4] = g.gb; if (C.precisaPenaltis(c, j)) disputa(s, g, j); } cansar(s, g.ta); cansar(s, g.tb); fechar(s, c, j, g.ga, g.gb, g.ta, g.tb); if (j[6]) g.pen = j[6]; notas(s, g); prontos.push([c, j]);
    for (const h of [donoDe(s, g.a), donoDe(s, g.b)]) if (h?.palp?.t === agora(s)) { const p = h.palp, v = p.x === g.ga && p.y === g.gb ? 3 : Math.sign(p.x - p.y) === Math.sign(g.ga - g.gb) ? 1 : 0; (g.palp ||= []).push([h.id, h.nome, p.x, p.y, v]); h.pts = (h.pts || 0) + v; delete h.palp; }
  }
  for (const h of ativos(s)) { const x = h.clube != null && s.c[h.clube].tat; if (x?.guardaAuto) { x.auto = true; delete x.guardaAuto; } }
  s.rodada.meio = false; s.rodada.jogos.forEach((g) => { delete g.novo0; delete g.novo1; });
  dia(s, prontos); posicionar(s);
}

// O assistente troca quem está cansado, sem estourar as 5 mudanças.
function descansar(s, g, k, c, x) {
  const t = g[k], banco = elenco(s, c).filter((i) => !t.ids.includes(i) && !g.fora.includes(i) && disponivel(s, i)); let n = 0;
  for (const i of [...t.ids].filter((i) => !g.fora.includes(i) && posJ(s, i) !== "G" && s.j[i][EN] < 72).sort((a, b) => s.j[a][EN] - s.j[b][EN])) {
    if (n >= 3 || g.subs[x] >= 5) break; const b = banco.filter((q) => posJ(s, q) === posJ(s, i) && rende(s, q) > rende(s, i) - 3).sort((a, b) => rende(s, b) - rende(s, a))[0]; if (b == null) continue;
    t.ids[t.ids.indexOf(i)] = b; banco.splice(banco.indexOf(b), 1); g.fora.push(i); g.subs[x]++; n++; g.ev.push([46, "troca", x, `${s.nome(c)}: sai ${nomeJ(s, i)}, cansado, e entra ${nomeJ(s, b)}.`]);
  }
}
function disputa(s, g, j) {
  const fila = (t, c) => { const b = s.c[c].tat?.bat?.pen, l = t.ids.filter((i) => !g.fora.includes(i)).sort((a, b) => s.j[b][OV] + ("GDMA".indexOf(posJ(s, b)) - "GDMA".indexOf(posJ(s, a))) * 3 - s.j[a][OV]); return b != null && l.includes(b) ? [b, ...l.filter((i) => i !== b)] : l; };
  const F = [fila(g.ta, g.a), fila(g.tb, g.b)], p = [0, 0]; g.pens = [];
  for (let k = 0; k < 40; k++) { for (const x of [0, 1]) { const i = F[x][k % F[x].length], ok = sorte(lim(74 + (s.j[i][OV] - 70) * 0.6, 45, 92)); if (ok) p[x]++; g.pens.push([x, nomeJ(s, i), ok ? 1 : 0]); const rest = (y) => Math.max(0, 5 - k - 1 + (y > x ? 1 : 0)); if (k < 5 && (p[0] > p[1] + rest(1) || p[1] > p[0] + rest(0))) { j[6] = p[0] > p[1] ? 1 : 2; g.pp = p; return; } } if (k >= 4 && p[0] !== p[1]) { j[6] = p[0] > p[1] ? 1 : 2; g.pp = p; return; } }
  j[6] = 1; g.pp = p;
}
function notas(s, g) {
  const v = Math.sign(g.ga - g.gb), l = [];
  [[g.ta, v, g.gb], [g.tb, -v, g.ga]].forEach(([t, r, sof], x) => t.ids.forEach((i, k) => { let n = 6.1 + Math.random() * 0.9 + r * 0.35; for (const q of g.gols || []) if (q[0] === i) n += 1.1; for (const q of g.ass) if (q === i) n += 0.6; for (const [q, m] of g.car) if (q === i) n -= m; if (t.ps[k] === "G" || t.ps[k] === "D") n += sof === 0 ? 0.7 : sof > 2 ? -0.6 : 0; l.push([i, x, Math.round(lim(n, 3, 10) * 10) / 10]); }));
  g.nt = l; g.craque = l.reduce((m, q) => (q[2] > m[2] ? q : m), l[0]);
}

/* ---------- Virada de ano ---------- */
const SILABAS = { Brasil: [["Kauã", "Davi", "Enzo", "Ryan", "Luan", "Caíque", "Wesley", "Yago", "Ítalo", "Breno", "Jonas", "Otávio", "Rian", "Nathan", "Igor"], ["Silva", "Santana", "Moura", "Nunes", "Barros", "Teles", "Ramalho", "Pires", "Lacerda", "Fontes", "Queiroz", "Bastos"]], es: [["Mateo", "Thiago", "Joaquín", "Bruno", "Lautaro", "Santino", "Iker", "Álex", "Nahuel", "Tomás"], ["Rivas", "Ledesma", "Cabrera", "Ortega", "Molina", "Suárez", "Paredes", "Ibarra", "Sosa", "Vega"]], en: [["Jack", "Noah", "Tyler", "Kai", "Theo", "Mason", "Owen", "Reece", "Jayden", "Lewis"], ["Carter", "Hughes", "Walsh", "Barnes", "Foster", "Mills", "Grant", "Doyle", "Sutton", "Marsh"]], eu: [["Luca", "Noel", "Milan", "Emil", "Jonas", "Matteo", "Nils", "Adrien", "Hugo", "Leon"], ["Rossi", "Keller", "Moreau", "Vidal", "Weber", "Costa", "Lindt", "Garnier", "Bianchi", "Novak"]], af: [["Amadou", "Ibrahim", "Kofi", "Youssef", "Moussa", "Samuel", "Omar", "Ali", "Hassan", "Karim"], ["Traoré", "Diallo", "Mensah", "El Amrani", "Keita", "Okafor", "Saleh", "Haddad", "Mansour", "Ndiaye"]] };
const grupoNome = (p) => (["Brasil", "Portugal", "Angola"].includes(p) ? "Brasil" : ["Argentina", "Uruguai", "Chile", "Colômbia", "Paraguai", "Equador", "Peru", "Bolívia", "Venezuela", "México", "Espanha", "Costa Rica"].includes(p) ? "es" : ["Inglaterra", "EUA e Canadá", "Austrália", "Nova Zelândia", "Escócia"].includes(p) ? "en" : ["Arábia Saudita", "Egito", "Marrocos", "Tunísia", "África do Sul", "Catar", "Emirados Árabes Unidos"].includes(p) ? "af" : "eu");
function jovem(s, c, bonus = 0) {
  const p = s.pais(c), [a, b] = SILABAS[grupoNome(p)], f = s.c[c].f, ov = Math.round(lim(f - 14 + rnd(-4, 5) + bonus, 35, 78)), pt = Math.round(lim(f - 5 + rnd(-6, 12) + bonus * 1.5 + (sorte(3) ? 8 : 0), ov + 2, 94)), i = s.j.length;
  s.extra.push([`${escolher(a)} ${escolher(b)}`, escolher("GDDDMMMAA".split("")), p]); s.j.push([-1, ov, pt, rnd(16, 18), s.ano + 3, 100, 70, 0, 0, 0, 0, 0, 0, -1, 0, salarioDe(ov), 0]); mover(s, i, c); return i;
}
function virada(s) {
  const ant = { campeoes: {}, vices: {}, ordem: {} }, prem = [];
  for (const c of s.comps) { ant.campeoes[c.id] = c.campeao; if (c.liga && c.tab) { ant.vices[c.liga] = c.tab.find((x) => x !== c.campeao); if (s.ligaTopo(c.pais) === c.liga) ant.ordem[c.pais] = [c.campeao, ...c.tab.filter((x) => x !== c.campeao)]; } }
  // Prêmios: gols, passes, nível e campanha
  const nota = (i) => { const j = s.j[i]; return j[JG] < 12 ? 0 : j[OV] * 0.9 + ((j[GO] + j[AS] * 0.7) / Math.max(20, j[JG])) * 16 + Math.min(j[JG], 50) * 0.08 + (s.historico.some((h) => h.ano === s.ano && h.c === j[CL]) ? 3 : 0); };
  const top = (l, f) => l.reduce((m, i) => (f(i) > (m == null ? 0 : f(m)) ? i : m), null), vivos = s.j.map((j, i) => i).filter((i) => s.j[i][CL] >= 0), reg = (nome, i, x = "") => { if (i != null) prem.push([nome, nomeJ(s, i), s.j[i][CL], x]); };
  reg("Melhor do mundo", top(vivos, nota)); reg("Melhor jovem do mundo", top(vivos.filter((i) => s.j[i][ID] <= 21), nota)); reg("Melhor goleiro", top(vivos.filter((i) => posJ(s, i) === "G"), nota)); const art = top(vivos, (i) => s.j[i][GO]); reg("Artilheiro mundial", art, art != null ? `${s.j[art][GO]} gols` : "");
  for (const [n, k] of [["Melhor da América do Sul", "CONMEBOL"], ["Melhor da Europa", "UEFA"], ["Melhor da Ásia", "AFC"], ["Melhor da África", "CAF"], ["Melhor da CONCACAF", "CONCACAF"]]) reg(n, top(vivos.filter((i) => s.conf(s.j[i][CL]) === k), nota));
  for (const l of new Set(ativos(s).filter((h) => h.clube != null).map((h) => s.liga[h.clube]))) { const v = vivos.filter((i) => s.liga[s.j[i][CL]] === l); reg(`Craque: ${s.nomeLiga(l)}`, top(v, nota)); const g = top(v, (i) => s.j[i][GO]); reg(`Artilheiro: ${s.nomeLiga(l)}`, g, g != null ? `${s.j[g][GO]} gols no ano` : ""); reg(`Revelação: ${s.nomeLiga(l)}`, top(v.filter((i) => s.j[i][ID] <= 21), nota)); }
  // Acessos e rebaixamentos
  const muda = [];
  for (const [cima, baixo, n] of C.ACESSO) {
    const a = s.comps.find((c) => c.liga === cima), b = s.comps.find((c) => c.liga === baixo); if (!a?.tab || !b?.tab) continue;
    const sobe = (b.subiram || b.tab).filter((x) => !C.TIME_B.has(s.nome(x))).slice(0, n), desce = cima === "BRA3" ? a.tabGeral || C.tabela(a, 0, 0).map((x) => x.c).slice(-n) : a.tab.slice(-n); muda.push([sobe, cima, desce, baixo]);
  }
  for (const [sobe, cima, desce, baixo] of muda) { for (const c of sobe) { s.liga[c] = cima; s.c[c].f += 1; const h = donoDe(s, c); if (h) { h.conf = lim(h.conf + 20); avisar(s, h, `⬆️ Acesso garantido! Seu clube jogará a ${s.nomeLiga(cima)}.`); feed(s, `⬆️ ${s.nome(c)}, de ${h.nome}, subiu para a ${s.nomeLiga(cima)}.`, "titulo"); } } for (const c of desce) { s.liga[c] = baixo; s.c[c].f -= 1; const h = donoDe(s, c); if (h) { h.conf = lim(h.conf - 30); avisar(s, h, `⬇️ Rebaixado para a ${s.nomeLiga(baixo)}.`); feed(s, `⬇️ ${s.nome(c)}, de ${h.nome}, caiu para a ${s.nomeLiga(baixo)}.`); } } }
  for (const h of ativos(s)) if (h.clube != null) {
    const c = h.clube, k = s.c[c], q = s.comps.find((x) => x.liga && x.clubes.includes(c)), pos = q?.tab ? (q.montados || q.grupos.length > 1 ? q.tab.indexOf(c) : (C.tabela(q, 0, 0).findIndex((x) => x.c === c))) + 1 : 0;
    if (h.meta && pos > 0) { const ok = pos <= h.meta.max; h.conf = lim(h.conf + (ok ? 12 : -12)); avisar(s, h, `${ok ? "🎯 Meta cumprida" : "🎯 Meta não cumprida"}: ${h.meta.tx}. Você terminou em ${pos}º.`); }
    delete h.meta; delete k.patro; delete h.neg; const id = (k.idolos = k.idolos || {}); for (const i of elenco(s, c)) { const j = s.j[i]; (s.hj ||= {})[i] = [...(s.hj[i] || []), [s.ano, j[OV], j[JG], j[GO]]].slice(-8); if (!j[JG]) continue; const a = id[i] || [0, 0, 0]; id[i] = [a[0] + j[JG], a[1] + j[GO], a[2] + j[AS]]; }
  }
  s.resumo = { ano: s.ano, premios: prem, campeoes: s.historico.filter((h) => h.ano === s.ano), tecnicos: ativos(s).map((h) => [h.nome, h.clube, h.v, h.e, h.d, h.titulos.filter((t) => t[0] === s.ano).length]) };
  s.premios = [...(s.premios || []), ...prem.slice(0, 4).map((p) => [s.ano, ...p])].slice(-160);
  for (const h of ativos(s)) if (h.clube != null) { const f = s.c[h.clube].f; h.convites = h.conf >= 72 || h.titulos.some((t) => t[0] === s.ano) ? convites(s, f + 5, s.pais(h.clube)).filter((c) => s.c[c].f > f).slice(0, 3) : []; if (h.convites.length) avisar(s, h, `📨 Você recebeu ${h.convites.length} ${h.convites.length === 1 ? "convite" : "convites"} de outros clubes. Veja em Clube.`); h.v = h.e = h.d = 0; }
  // Jogadores: volta de empréstimo, idade, evolução, contrato e aposentadoria
  s.ano++; s.t = 0;
  for (const p of s.pre || []) { const j = s.j[p.i], h = s.humanos.find((x) => x.id === p.h && !x.saiu); if (!h || h.clube !== p.c || j[CL] < 0 || j[CT] >= s.ano || !cabe(s, p.c)) continue; const de = j[CL]; j[DO] = -1; mover(s, p.i, p.c); j[CT] = s.ano + p.anos - 1; j[SA] = p.sal; j[MO] = 75; feed(s, `✍️ ${nomeJ(s, p.i)} trocou o ${s.nome(de)} pelo ${s.nome(p.c)} ao fim do contrato.`, "mercado"); }
  s.pre = []; for (const e of s.emps || []) { const h = donoDe(s, e.de); if (h) avisar(s, h, `🔁 ${nomeJ(s, e.i)} voltou do ${s.nome(e.para)}: ${s.j[e.i][JG]} jogos e ${s.j[e.i][GO]} gols.`); } s.emps = [];
  for (let i = 0; i < s.j.length; i++) {
    const j = s.j[i]; if (j[CL] === FORA) continue; if (j[DO] >= 0) { mover(s, i, j[DO]); j[DO] = -1; }
    const h = j[CL] >= 0 ? donoDe(s, j[CL]) : null; j[ID]++; const a = j[ID];
    if (a < 24) { if (!h) j[OV] = Math.min(j[PT], j[OV] + rnd(0, 3) + (j[JG] > 20 ? 1 : 0)); } else if (a < 29) { if (!h && j[OV] < j[PT]) j[OV] += rnd(0, 1); } else if (a > 31) j[OV] = Math.max(35, j[OV] - rnd(0, 2) - (a > 34 ? rnd(0, 2) : 0) + (posJ(s, i) === "G" && a < 37 ? 1 : 0));
    if (a >= 34 && sorte((a - 33) * 13 + (j[CL] < 0 ? 40 : 0))) { if (h) avisar(s, h, `👋 ${nomeJ(s, i)} se aposentou aos ${a} anos.`); if (j[OV] >= 78) feed(s, `👋 ${nomeJ(s, i)} se aposentou aos ${a} anos.`); mover(s, i, FORA); continue; }
    if (j[CL] >= 0 && j[CT] < s.ano) { if (h) { avisar(s, h, `📄 O contrato de ${nomeJ(s, i)} acabou e ele saiu de graça.`); mover(s, i, LIVRE); j[SA] = salarioDe(j[OV]); } else if (sorte(82)) { j[CT] = s.ano + rnd(1, 3); j[SA] = salarioDe(j[OV]); } else mover(s, i, LIVRE); }
    j[GO] = j[AS] = j[JG] = j[CA] = j[SU] = j[NT] = 0; j[LE] = j[LE] > agora(s) + 20 ? 0 : j[LE]; j[EN] = 100; j[AV] = 0;
  }
  for (let c = 0; c < s.c.length; c++) {
    const h = donoDe(s, c), n = elenco(s, c).length, k = s.c[c];
    if (h) { completar(s, h); viradaBase(s, h); } else for (let q = Math.max(1, Math.min(6, 26 - n)); q > 0; q--) jovem(s, c);
    // elencos dos clubes da máquina não crescem sem fim
    if (!h) { const l = elenco(s, c); if (l.length > 34) [...l].sort((a, b) => s.j[a][OV] - s.j[b][OV]).slice(0, l.length - 34).forEach((i) => mover(s, i, s.j[i][ID] > 26 ? FORA : LIVRE)); const m = melhorTime(s, c).ids; k.f = Math.round((k.f * 0.6 + (m.reduce((a, i) => a + s.j[i][OV], 0) / Math.max(1, m.length)) * 0.4) * 10) / 10; k.d = Math.round(k.d * 0.5 + receitaDe(k.f) * 0.5); } else { const m = melhorTime(s, c).ids; k.f = Math.round((k.f * 0.7 + (m.reduce((a, i) => a + s.j[i][OV], 0) / Math.max(1, m.length)) * 0.3) * 10) / 10; }
  }
  // Livres antigos saem do arquivo
  const livres = s.j.map((j, i) => i).filter((i) => s.j[i][CL] === LIVRE).sort((a, b) => s.j[b][OV] - s.j[a][OV]); livres.slice(900).forEach((i) => mover(s, i, FORA));
  s.propostas = []; C.montar(s, ant); ativos(s).forEach((h) => h.clube != null && completar(s, h)); feed(s, `Começou a temporada de ${s.ano}!`); posicionar(s);
}
const posNome = (p) => ({ G: "goleiro", D: "defensor", M: "meia", A: "atacante" }[p]);

/* ---------- Mercado ---------- */
function pedida(s, i) { const j = s.j[i], v = valor(s, i); if (j[CL] < 0) return 0; const pos = elenco(s, j[CL]).filter((x) => s.j[x][OV] > j[OV]).length; return Math.round(v * (j[AV] ? 0.9 : pos < 4 ? 1.55 : pos < 11 ? 1.3 : pos < 18 ? 1.08 : 0.92)); }
// Quanto cada liga atrai um jogador, de 1 a 10. As outras saem da força do clube.
const PESO = { ENG1: 10, ESP1: 9, ITA1: 8.5, ALE1: 8.5, FRA1: 7.5, POR1: 6.2, HOL1: 5.8, BRA1: 5.8, SAU1: 5.4, ENG2: 5.6, ARG1: 4.8, MLS1: 4.8, MEX1: 4.8, ESP2: 4.8, ITA2: 4.8, ALE2: 4.8, FRA2: 4.4, BRA2: 3.4, POR2: 3, BRA3: 2.2, BRA4: 1.2 };
const peso = (s, c) => PESO[s.liga[c]] ?? lim((s.c[c].f - 52) / 4.4, 1, 6.5);
const CASA = { Brasil: "Brazil", Inglaterra: "England|United Kingdom", Espanha: "Spain", "Itália": "Italy", Alemanha: "Germany", "França": "France", Uruguai: "Uruguay", "Colômbia": "Colombia", Paraguai: "Paraguay", Equador: "Ecuador", "Bolívia": "Bolivia", "México": "Mexico", "Arábia Saudita": "Saudi Arabia", "Japão": "Japan", "EUA e Canadá": "United States|Canada", "Países Baixos": "Netherlands", Turquia: "Turkey", "Bélgica": "Belgium", Egito: "Egypt", Marrocos: "Morocco", "África do Sul": "South Africa" };
const emCasa = (s, i, c) => { const n = nacJ(s, i), p = s.pais(c); return !!n && (n === p || (CASA[p] || p).split("|").some((x) => n.includes(x))); };
// De 0 a 100, o quanto o jogador toparia ir para o clube, e por quê.
function interesse(s, i, c, emp) {
  const j = s.j[i], de = j[CL], f = s.c[c].f, o = j[OV], pos = posJ(s, i), m = [], vagas = { G: 1, D: 4, M: 4, A: 3 }[pos], fila = (k) => elenco(s, k).filter((x) => x !== i && posJ(s, x) === pos && s.j[x][OV] > o).length;
  let n = 50; const soma = (v, t) => { n += v; if (Math.abs(v) >= 6) m.push([Math.round(v), t]); };
  const reserva = de >= 0 && fila(de) >= vagas, atual = de < 0 ? o - 6 : reserva ? Math.min(s.c[de].f, o + 4) : s.c[de].f, joga = fila(c) < vagas;
  soma(lim((f - atual) * 2.2, -34, 26), f >= atual ? "seria um passo à frente na carreira" : "o clube é menor que o atual");
  if (de >= 0) { const d = (peso(s, c) - peso(s, de)) * 4.2 * (j[ID] > 31 ? 0.45 : j[ID] < 25 ? 1.15 : 1); soma(lim(d, -28, 22), d > 0 ? "a liga é mais forte" : "a liga é mais fraca que a dele"); }
  if (o - f > 3) soma(-(o - f - 3) * 4, "ele joga em um nível acima do elenco");
  const volta = emCasa(s, i, c) && !(de >= 0 && s.pais(de) === s.pais(c)); if (volta) soma(j[ID] >= 29 ? 22 : 9, "quer voltar a jogar no país dele"); else if (de >= 0 && emCasa(s, i, de) && s.pais(de) !== s.pais(c) && peso(s, c) <= peso(s, de) + 1 && !["SAU1"].includes(s.liga[c])) soma(-8, "prefere ficar no país dele");
  if (j[ID] >= 30 && ["SAU1", "MLS1"].includes(s.liga[c])) soma(14, "gosta da ideia de um último grande contrato");
  if (joga) soma(8, "seria titular"); else soma(o < f - 8 && j[ID] < 22 ? 0 : -8, "não teria espaço no time"); if (reserva) soma(emp ? 16 : 9, "está sem espaço onde está");
  if (de >= 0 && classico(s, de, c)) soma(-24, "não quer trocar o clube pelo rival"); if (j[AV]) soma(10, "sabe que está à venda"); if (de >= 0 && j[MO] < 45) soma(9, "está insatisfeito"); if (emp && j[ID] < 24) soma(8, "quer minutos em campo"); if (de < 0) soma(8 + Math.min(16, s.t / 6), "está sem clube");
  return { n: Math.round(lim(n)), m: m.sort((a, b) => Math.abs(b[0]) - Math.abs(a[0])).slice(0, 4) };
}
const faixa = (n) => (n >= 60 ? "Quer vir" : n >= 42 ? "Aceita conversar" : n >= 28 ? "Só por um salário bem maior" : "Não quer vir");
function querIr(s, i, c, emp) { const r = interesse(s, i, c, emp); if (r.n >= (emp ? 36 : 28)) return null; const p = r.m.find((x) => x[0] < 0); return `não quer ir para o ${s.nome(c)}${p ? `: ${p[1]}` : ""}`; }
/* ---------- Empréstimos ---------- */
const condEmp = (s, b) => ({ meio: b.dur === "meio", pct: [0, 50, 100].includes(Number(b.pct)) ? Number(b.pct) : 100, op: b.op === true || b.op === "1" });
const fimEmp = (s, meio) => (meio ? agora(s) + 48 : (s.ano - 2026) * DATAS + 1);
// quem paga menos salário paga mais taxa
const taxaEmp = (s, i, q) => Math.round(valor(s, i) * 0.07 * (q.meio ? 0.6 : 1) * ({ 0: 1.6, 50: 1.15, 100: 0.7 }[q.pct]));
const opcaoEmp = (s, i) => Math.round(valor(s, i) * 1.25);
function emprestar(s, i, para, v, q) { const de = s.j[i][CL], op = q.op ? opcaoEmp(s, i) : 0; transferir(s, i, para, v, true); (s.emps ||= []).push({ i, de, para, ate: fimEmp(s, q.meio), meio: q.meio, pct: q.pct, op }); }
function voltar(s, e, motivo) {
  s.emps = s.emps.filter((x) => x !== e); const j = s.j[e.i]; if (j[CL] !== e.para || j[DO] < 0) return; j[DO] = -1; mover(s, e.i, e.de);
  for (const c of [e.de, e.para]) { const h = donoDe(s, c); if (h) avisar(s, h, `🔁 ${nomeJ(s, e.i)} ${motivo === "chamado" ? "foi chamado de volta pelo" : "terminou o empréstimo e voltou para o"} ${s.nome(e.de)}.`); }
}
function folhaDe(s, c) { let t = 0; for (const i of elenco(s, c)) if (s.j[i][DO] < 0) t += s.j[i][SA]; else { const e = (s.emps || []).find((x) => x.i === i); t += s.j[i][SA] * (e ? e.pct : 100) / 100; } for (const e of s.emps || []) if (e.de === c) t += s.j[e.i][SA] * (100 - e.pct) / 100; return Math.round(t); }
const limiteBanco = (s, c) => Math.round(rec(s, c) * 0.25);
const cabe = (s, c) => elenco(s, c).length < 55;
function transferir(s, i, para, v, emprestimo) {
  const j = s.j[i], de = j[CL], hd = de >= 0 ? donoDe(s, de) : null, hp = donoDe(s, para), n = nomeJ(s, i);
  if (de >= 0) lancar(s, de, v, `${emprestimo ? "Empréstimo" : "Venda"}: ${n}`); lancar(s, para, -v, `${emprestimo ? "Empréstimo" : "Compra"}: ${n}`);
  if (emprestimo) j[DO] = de; else { j[DO] = -1; j[CT] = s.ano + (j[ID] > 31 ? 1 : 3); j[SA] = Math.round(salarioDe(j[OV]) * 1.05); } mover(s, i, para); j[AV] = 0; j[MO] = 72;
  s.propostas.forEach((p) => { if (p.st === "aberta" && (p.j === i || p.troca === i)) p.st = "cancelada"; });
  const tx = `${emprestimo ? "🔁" : "✍️"} ${n}: ${de >= 0 ? s.nome(de) : "livre"} → ${s.nome(para)}${v ? ` por ${dinheiro(v)}` : ""}${emprestimo ? " (empréstimo)" : ""}.`;
  if (hd || hp || v > 150000) feed(s, tx, "mercado"); (s.mercado = s.mercado || []).unshift([i, de, para, v, s.ano, s.t, emprestimo ? 1 : 0]); if (s.mercado.length > 80) s.mercado.length = 80; if (hd) avisar(s, hd, tx);
}
// O jogador também negocia: pede salário e tempo, e aceita se a oferta chegar perto.
function abrirNeg(s, h, i, tipo, v) {
  const j = s.j[i], f = s.c[h.clube].f, a = j[ID], base = Math.max(salarioDe(j[OV]) * 1.05, tipo === "renovar" ? j[SA] : 0), sal = Math.round(base * (tipo === "renovar" ? 1.1 - (j[MO] - 60) * 0.002 : 1) * (1 + Math.max(0, j[OV] - f) * 0.03) * (tipo === "renovar" ? 1 : 1 + Math.max(0, 58 - interesse(s, i, h.clube).n) * 0.018));
  h.neg = { i, tipo, v, sal, anos: a > 32 ? 1 : a > 29 ? 2 : a < 22 ? 4 : 3, min: rnd(88, 97) / 100, tent: 0, t: agora(s) };
  return { neg: negV(s, h) };
}
const negV = (s, h) => h.neg && { i: h.neg.i, n: nomeJ(s, h.neg.i), tipo: h.neg.tipo, v: h.neg.v, sal: h.neg.sal, anos: h.neg.anos, resta: 3 - h.neg.tent };
function contrato(s, h, b) {
  const n = h.neg, c = h.clube, k = s.c[c]; exige(n && n.t === agora(s), "Essa conversa já acabou. Comece de novo."); if (b.desistir) { delete h.neg; return { ok: true, msg: "Conversa encerrada." }; }
  const j = s.j[n.i], sal = num(b.sal), anos = lim(num(b.anos), 1, 5), nome = nomeJ(s, n.i); exige(sal >= 1, "Digite o salário."); exige(k.d >= n.v, "Caixa insuficiente."); exige(n.tipo === "renovar" ? j[CL] === c : cabe(s, c) && j[CL] !== c, "O negócio não vale mais.");
  if (n.tipo === "comprar") exige(j[CL] === n.de && !donoDe(s, j[CL]), "O jogador mudou de situação."); if (n.tipo === "livre") exige(j[CL] === LIVRE, "Ele já assinou com outro clube.");
  if (sal / n.sal - Math.abs(anos - n.anos) * 0.04 < n.min) { n.tent++; if (n.tent >= 3) { delete h.neg; h.naoQuer = { ...(h.naoQuer || {}), [n.i]: agora(s) + 6 }; return { ok: false, fim: true, msg: `${nome} se cansou da conversa. Tente de novo em algumas semanas.` }; } n.sal = Math.round(n.sal * 0.98); return { ok: false, msg: `${nome} achou pouco. Ele quer algo perto de ${dinheiro(n.sal)} por ano.`, neg: negV(s, h) }; }
  delete h.neg;
  if (n.tipo === "renovar") { j[SA] = sal; j[CT] = s.ano + anos - (s.t < 52 ? 1 : 0); j[MO] = lim(j[MO] + 8); return { ok: true, msg: `${nome} renovou até ${j[CT]}.` }; }
  if (n.tipo === "pre") { s.pre = (s.pre || []).filter((p) => p.i !== n.i); lancar(s, c, -n.v, `Pré-contrato: ${nome}`); s.pre.push({ i: n.i, c, h: h.id, sal, anos }); feed(s, `📝 ${nome} assinou pré-contrato com o ${s.nome(c)} para ${s.ano + 1}.`, "mercado"); return { ok: true, msg: `${nome} chega em janeiro.` }; }
  transferir(s, n.i, c, n.v, false); j[SA] = sal; j[CT] = s.ano + anos - (s.t < 52 ? 1 : 0); return { ok: true, msg: `Fechado! ${nome} é seu${n.v ? ` por ${dinheiro(n.v)}` : ""}.` };
}
function mercadoRobo(s) {
  const i = rnd(0, s.j.length - 1), j = s.j[i]; if (j[CL] < 0 || j[DO] >= 0 || donoDe(s, j[CL])) return; const c = rnd(0, s.c.length - 1); if (donoDe(s, c) || c === j[CL] || !s.liga[c] || !cabe(s, c) || elenco(s, j[CL]).length < 23 || elenco(s, c).length > 33) return;
  if (Math.abs(s.c[c].f - j[OV]) > 6) return; const v = pedida(s, i); if (interesse(s, i, c).n < 52) return; if (s.c[c].d < v) return; transferir(s, i, c, v, false);
}
function procurados(s, h) {
  const l = elenco(s, h.clube).filter((i) => s.j[i][DO] < 0 && s.j[i][AV] !== 2 && (s.j[i][AV] ? sorte(28) : sorte(0.8))); if (!l.length || s.propostas.some((p) => p.st === "aberta" && p.para === h.id && !p.de)) return; const i = escolher(l), v = valor(s, i), ov = s.j[i][OV];
  const c = embaralhar(s.liga.map((g, x) => x)).find((x) => s.liga[x] && x !== h.clube && !donoDe(s, x) && Math.abs(s.c[x].f - ov) < 7 && cabe(s, x) && interesse(s, i, x).n >= 45); if (c == null) return;
  const of = Math.round(v * (s.j[i][AV] ? rnd(78, 108) : rnd(105, 150)) / 100); s.propostas.push({ id: s.prox++, de: 0, clube: c, para: h.id, j: i, v: of, st: "aberta", ate: agora(s) + 6 }); avisar(s, h, `📩 ${s.nome(c)} oferece ${dinheiro(of)} por ${nomeJ(s, i)}.`);
}
function relatorio(s, h, o) {
  const f = o.f, l = []; const pais = f.pais, conf = f.conf;
  for (let i = 0; i < s.j.length; i++) { const j = s.j[i]; if (j[CL] === FORA || j[CL] === h.clube) continue; if (f.pos && posJ(s, i) !== f.pos) continue; if (f.idade && j[ID] > f.idade) continue; if (f.livre && j[CL] !== LIVRE) continue; if (pais && !(j[CL] >= 0 && s.pais(j[CL]) === pais)) continue; if (conf && !(j[CL] >= 0 && s.conf(j[CL]) === conf)) continue; const p = pedida(s, i); if (f.preco && p > f.preco) continue; if (querIr(s, i, h.clube)) continue; l.push([i, (f.idade && f.idade <= 23 ? j[PT] * 1.1 : j[OV] + j[PT] * 0.3) + Math.random() * 3]); }
  l.sort((a, b) => b[1] - a[1]); o.pronto = true;
  o.r = l.slice(0, 6).map(([i]) => { const j = s.j[i], e = rnd(1, 4); return [i, Math.max(1, Math.round(j[OV]) + rnd(-e, e) * 0.5 | 0), [Math.max(Math.round(j[OV]), j[PT] - e - rnd(0, 2)), Math.min(96, j[PT] + e)], e <= 1 ? "alta" : e <= 2 ? "média" : "baixa"]; }); avisar(s, h, `🔎 O olheiro voltou com ${o.r.length} ${o.r.length === 1 ? "nome" : "nomes"}.`);
}

/* ---------- Pedidos dos jogadores ---------- */
const REACOES = ["👏", "😂", "😱", "🔥", "😡", "🍀", "🐔", "Que golaço!", "Juiz, abre o olho!", "Respeita!", "Foi sorte!", "Hoje não!"];
const num = (v) => { const n = Math.round(Number(v)); exige(Number.isFinite(n) && n >= 0 && n < 1e9, "Valor inválido."); return n; };
function agir(s, h, b) {
  const t = b.tipo, c = h.clube, k = c != null ? s.c[c] : null;
  if (t === "clube") { exige(s.fase === "sala" || c == null, "Troque de clube pelos convites."); const m = podeClube(s, h, b.clube); exige(!m, m); return assumir(s, h, b.clube); }
  if (t === "comecar") return comecar(s, h);
  if (t === "nome") {
    const n = String(b.nome ?? "").replace(/\s+/g, " ").trim().slice(0, 18); exige(n, "Digite seu nome."); exige(s.fase === "sala", "A carreira já começou.");
    exige(!ativos(s).some((x) => x !== h && x.nome.toLowerCase() === n.toLowerCase()), "Já tem alguém com esse nome na sala."); h.nome = n; return;
  }
  if (t === "regras") {
    exige(h.id === s.dono, "Só quem criou a sala muda as regras."); exige(s.fase === "sala", "A carreira já começou.");
    if (["campeonato", "pais", "mundo"].includes(b.modo)) {
      const cs = ativos(s).filter((x) => x.clube != null).map((x) => b.modo === "campeonato" ? s.liga[x.clube] : b.modo === "pais" ? s.pais(x.clube) : "");
      exige(new Set(cs).size < 2, "Os clubes já escolhidos não cabem nesse modo. Troquem os clubes antes."); s.modo = b.modo;
    }
    for (const x of ["intervalo", "ocultos", "demissao", "editor"]) if (typeof b[x] === "boolean") s.op[x] = b[x];
    return;
  }
  if (t === "sair") { h.saiu = true; if (c != null) delete s.c[c].tat; h.clube = null; if (s.dono === h.id) s.dono = ativos(s)[0]?.id ?? 0; feed(s, `${h.nome} deixou a sala.`); if (s.fase === "jogo" && ativos(s).length) { posicionar(s); tentar(s); } return; }
  if (t === "pronto") { exige(s.fase === "jogo", "A carreira ainda não começou."); h.pronto = b.v !== false; return tentar(s); }
  if (t === "forcar") { exige(h.id === s.dono, "Só o dono da sala."); const f = faltam(s).filter((x) => x !== h && Date.now() - x.visto > 90000); exige(f.length, "Ninguém está parado há mais de 1 minuto e meio."); f.forEach((x) => (x.pronto = true)); return tentar(s); }
  if (t === "aceitarConvite") { exige(h.convites.includes(b.clube) && !donoDe(s, b.clube), "Convite indisponível."); exige(!s.rodada?.meio, "Espere o jogo terminar."); assumir(s, h, b.clube); return posicionar(s); }
  if (t === "editar") {
    exige(s.op.editor && h.id === s.dono, "O editor está desligado nesta sala."); const j = s.j[b.j]; exige(j && j[CL] !== FORA, "Jogador inválido."); const antes = [Math.round(j[OV]), j[ID], posJ(s, b.j)];
    if (b.ov != null) { j[OV] = lim(num(b.ov), 30, 99); j[PT] = Math.max(j[PT], j[OV]); } if (b.idade != null) j[ID] = lim(num(b.idade), 15, 45); if ("GDMA".includes(b.pos || "-")) (s.pos = s.pos || {})[b.j] = b.pos;
    s.mudancas.unshift([nomeJ(s, b.j), antes.join("/"), [Math.round(j[OV]), j[ID], posJ(s, b.j)].join("/"), h.nome, s.ano, s.t]); s.mudancas.length = Math.min(s.mudancas.length, 100); return feed(s, `🛠️ ${h.nome} corrigiu os dados de ${nomeJ(s, b.j)}.`);
  }
  // Interação durante a partida: nada aqui mexe no jogo
  if (t === "reacao") { exige(s.rodada, "Nenhum jogo rolando."); if (h.reaEm > Date.now() - 900) return; const e = String(b.e ?? ""); exige(REACOES.includes(e), "Reação inválida."); h.reaEm = Date.now(); const l = (s.rodada.reac ||= []); l.push([(s.rodada.reaN = (s.rodada.reaN || 0) + 1), h.nome, e]); if (l.length > 14) l.shift(); return; }
  if (t === "proximo") {
    const g = s.rodada?.jogos.find((g) => g.a === c || g.b === c), m = lim(Math.round(Number(b.m)) || 0, 0, 120), x = b.x === 1 ? 1 : 0, fim = s.rodada?.meio ? 45 : 200; exige(g, "Seu jogo não está rolando."); const u = h.pg?.n === s.rodada.n ? h.pg : (h.pg = { n: s.rodada.n, ate: 0 }); exige(m >= u.ate, "Seu palpite ainda está valendo.");
    const e = g.ev.find((e) => e[1] === "gol" && e[0] > m && e[0] <= fim); u.ate = e ? e[0] : s.rodada.meio ? 45 : 999; const ok = !!e && e[2] === x; if (ok) h.pts = (h.pts || 0) + 1; return { ok: true, pal: { x, em: e ? e[0] : null, ok } };
  }
  exige(k, "Escolha um clube primeiro.");
  if (t === "palpite") { exige(!s.rodada?.meio && humanosNoDia(s).includes(h), "O palpite é antes do seu jogo."); h.palp = { t: agora(s), x: lim(num(b.x), 0, 9), y: lim(num(b.y), 0, 9) }; return; }
  if (t === "tatica") {
    const x = k.tat; if (b.marca) { exige(MARCACOES.includes(b.marca), "Marcação inválida."); x.marca = b.marca; } if (b.foco) { exige(FOCOS.includes(b.foco), "Foco inválido."); x.foco = b.foco; } if (b.assist != null) x.assist = !!b.assist;
    if (b.bat) { exige(BATEDORES.includes(b.bat), "Função inválida."); const q = b.quem == null ? null : Number(b.quem); exige(q == null || s.j[q]?.[CL] === c, "Jogador inválido."); x.bat[b.bat] = q; }
    if (b.form) { exige(FORMACOES[b.form], "Formação inválida."); x.form = b.form; } if (b.ment != null) x.ment = lim(Math.round(Number(b.ment)) || 0, -1, 1); if (b.estilo) { exige(ESTILOS.includes(b.estilo), "Estilo inválido."); x.estilo = b.estilo; } if (b.treino) { exige(TREINOS.includes(b.treino), "Treino inválido."); x.treino = b.treino; }
    if (b.auto != null) x.auto = !!b.auto; if (Array.isArray(b.xi)) { const v = [...new Set(b.xi.map(Number))]; exige(v.length <= 11 && v.every((i) => s.j[i]?.[CL] === c), "Escalação inválida."); x.xi = v; x.auto = false; }
    const g = s.rodada?.meio && s.rodada.jogos.find((g) => g.a === c || g.b === c);
    if (g) { const lado = g.a === c ? 0 : 1, at = lado ? g.tb : g.ta; if (x.auto || (b.xi && x.guardaAuto === undefined && b.eraAuto)) x.guardaAuto = true; if (x.auto && b.form) { x.xi = [...at.ids]; x.auto = false; } if (b.xi || b.form) { exige(x.xi.filter((i) => !at.ids.includes(i)).length + g.subs[lado] <= 5, "Só 5 trocas por jogo."); exige(!x.xi.some((i) => g.fora.includes(i)), "Alguém da lista já saiu do jogo."); g["novo" + lado] = true; } } else timeDe(s, c); return;
  }
  if (t === "preparar") {
    // compara todas as formações contra o próximo adversário e escolhe o conjunto que rende mais
    const p = proximo(s, c); exige(p, "Não há próximo jogo marcado."); exige(!s.rodada?.meio, "Isso é feito antes do jogo."); const adv = p[1] === c ? p[2] : p[1], tb = timeDe(s, adv), v = new Set(), x = k.tat, casa = p[1] === c; let m = null;
    const guarda = { form: x.form, estilo: x.estilo, foco: x.foco, ment: x.ment }, forte = s.c[adv].f - k.f;
    for (const form of Object.keys(FORMACOES)) for (const estilo of ESTILOS) for (const foco of FOCOS) { Object.assign(x, { form, estilo, foco, ment: 0 }); const ta = melhorTime(s, c, form), [g1, g2] = casa ? esperado(s, c, adv, ta, tb, v, v, false) : esperado(s, adv, c, tb, ta, v, v, false).slice(0, 2).reverse(), n = g1 - g2; if (!m || n > m.n) m = { n, form, estilo, foco, ids: ta.ids }; }
    Object.assign(x, guarda, { form: m.form, estilo: m.estilo, foco: m.foco, ment: forte > 6 ? -1 : forte < -6 ? 1 : 0, xi: m.ids, auto: true }); return { ok: true, msg: `Time pronto para o ${s.nome(adv)}: ${m.form}, ${m.estilo}${m.foco === "misto" ? "" : `, ataque ${m.foco === "lados" ? "pelos lados" : "pelo centro"}`}.` };
  }
  if (t === "patrocinio") { const o = k.ofertas?.[Number(b.v)]; exige(o, "Essa oferta não existe mais."); k.patro = o; delete k.ofertas; return { ok: true, msg: `Fechado com ${o.marca}!` }; }
  if (t === "ingresso") { k.ingresso = lim(Number(b.v) || 1, 0.6, 1.6); return; }
  if (t === "obra") { exige(k.obra[b.id] != null, "Obra inválida."); const n = k.obra[b.id]; exige(n < 5, "Já está no nível máximo."); const p = custoObra(s, c, b.id); exige(k.d >= p, "Caixa insuficiente."); lancar(s, c, -p, `Obra: ${b.id}`); k.obra[b.id]++; return; }
  if (t === "olheiro") { const f = b.f || {}; exige(h.olheiros.filter((o) => !o.pronto).length < 2, "Seus dois olheiros já estão viajando."); const p = Math.round(receitaDe(k.f) * 0.004) + 20; exige(k.d >= p, "Caixa insuficiente."); lancar(s, c, -p, "Viagem do olheiro"); h.olheiros.unshift({ em: agora(s) + 3, f: { pos: "GDMA".includes(f.pos || "-") ? f.pos : "", idade: num(f.idade || 0), preco: num(f.preco || 0), livre: !!f.livre, pais: String(f.pais || "").slice(0, 30), conf: String(f.conf || "").slice(0, 10) } }); h.olheiros.length = Math.min(6, h.olheiros.length); return; }
  const i = Number(b.j), j = s.j[i]; if (["vender", "renovar", "dispensar", "comprar", "emprestar", "pre", "oferecer", "conversa", "chamar", "exercer", "fecharemp"].includes(t)) exige(j && j[CL] !== FORA, "Jogador inválido.");
  if (["vender", "renovar", "dispensar", "oferecer", "fecharemp"].includes(t)) exige(j[CL] === c && j[DO] < 0, "Esse jogador não é seu.");
  if (t === "conversa") {
    exige(j[CL] === c, "Esse jogador não está no seu elenco."); const u = (s.conv ||= {}); exige(!(u[i] > agora(s)), "Vocês já conversaram há pouco. Espere umas semanas."); u[i] = agora(s) + 8;
    const md = j[JG] ? j[NT] / j[JG] : 6.5, bem = md >= 6.7, n = nomeJ(s, i), r = { elogiar: bem ? [7, "agradeceu o elogio e saiu motivado"] : [1, "achou o elogio estranho, porque sabe que não vem bem"], cobrar: bem ? [-6, "não gostou da cobrança: vem jogando bem"] : sorte(65) ? [6, "aceitou a cobrança e prometeu mais"] : [-5, "se fechou com a cobrança"], apoiar: j[MO] < 60 ? [8, "gostou de saber que tem apoio"] : [2, "agradeceu a conversa"] }[b.tom]; exige(r, "Conversa inválida."); j[MO] = lim(j[MO] + r[0]); return { ok: true, msg: `${n} ${r[1]}. Moral ${r[0] > 0 ? "+" : ""}${r[0]}.` };
  }
  if (t === "base") {
    const y = k.jov.find((x) => x.id === Number(b.id));
    if (b.op === "foco") { exige(y && FOCOS_BASE[b.f], "Treino inválido."); y.f = b.f; return; }
    if (b.op === "subir") { exige(y, "Garoto não encontrado."); exige(y.a >= 16, "Só a partir dos 16 anos."); exige(cabe(s, c), "Seu elenco está cheio (55)."); promover(s, c, y); feed(s, `🌱 ${y.n}, ${y.a} anos, subiu para o profissional do ${s.nome(c)}.`); return { ok: true, msg: `${y.n} agora é do profissional. Contrato até ${s.ano + 3}.` }; }
    if (b.op === "dispensar") { exige(y, "Garoto não encontrado."); k.jov = k.jov.filter((x) => x !== y); return { ok: true, msg: `${y.n} deixou a base.` }; }
    if (b.op === "peneira") { exige(!(k.penEm > agora(s)), `A próxima peneira pode ser feita ${semanas(k.penEm - agora(s))}.`); const p = Math.round(receitaDe(k.f) * 0.003) + 15; exige(k.d >= p, "Caixa insuficiente."); lancar(s, c, -p, "Peneira da base"); k.penEm = agora(s) + 26; const antes = k.jov; k.jov = []; for (let q = 0; q < 5; q++) garoto(s, c, rnd(15, 18), rnd(-3, 5)); k.pen = k.jov; k.jov = antes; return { ok: true, msg: "Cinco garotos se destacaram na peneira. Escolha quem fica." }; }
    if (b.op === "trazer") { const x = k.pen?.find((q) => q.id === Number(b.id)); exige(x, "Esse garoto já foi embora."); exige(k.jov.length < 20, "A base está cheia (20). Libere uma vaga."); k.pen = k.pen.filter((q) => q !== x); k.jov.push(x); return { ok: true, msg: `${x.n} entrou para a base.` }; }
    falha("Pedido inválido.");
  }
  if (t === "banco") { exige(!k.banco, "Quite o empréstimo atual primeiro."); const v = num(b.v), m = limiteBanco(s, c); exige(v >= 10 && v <= m, `O banco empresta até ${dinheiro(m)}.`); lancar(s, c, v, "Empréstimo do banco"); const d = Math.round(v * 1.12); k.banco = { deve: d, parc: Math.ceil(d / 40) }; return { ok: true, msg: `Dinheiro na conta. São 40 parcelas semanais de ${dinheiro(k.banco.parc)}.` }; }
  if (t === "quitar") { exige(k.banco, "Você não deve nada."); exige(k.d >= k.banco.deve, "Caixa insuficiente."); lancar(s, c, -k.banco.deve, "Quitação do banco"); delete k.banco; return { ok: true, msg: "Empréstimo quitado." }; }
  if (t === "bicho") { const v = lim(Math.round(Number(b.v)) || 0, 0, 3); k.bicho = v ? Math.round(receitaDe(k.f) * 0.0012 * v) + v : 0; k.bichoN = v; return; }
  if (t === "coletiva") { const q = h.col; exige(q, "A coletiva já acabou."); const r = COLETIVAS[q.q]?.r[Number(b.k)]; exige(r, "Resposta inválida."); delete h.col; const [, to, co, mo, tx] = r; k.torc = lim((k.torc ?? 60) + to); h.conf = lim(h.conf + co); for (const x of elenco(s, c)) s.j[x][MO] = lim(s.j[x][MO] + mo); return { ok: true, msg: tx }; }
  if (s.rodada?.meio) falha("Isso volta depois do jogo.");
  if (t === "amistoso") {
    exige(!(k.amiEm > agora(s)), `O próximo amistoso pode ser ${semanas(k.amiEm - agora(s))}.`); const alvo = k.f + ({ fraco: -7, igual: 0, forte: 7 }[b.n] ?? 0), adv = s.liga.map((g, x) => (x !== c && !donoDe(s, x) && elenco(s, x).length > 13 ? [x, Math.abs(s.c[x].f - alvo) + (s.conf(x) === s.conf(c) ? 0 : 3) + Math.random() * 3] : null)).filter(Boolean).sort((x, y) => x[1] - y[1])[0]?.[0]; exige(adv != null, "Ninguém topou o amistoso.");
    k.amiEm = agora(s) + 12; const ta = timeDe(s, c), tb = timeDe(s, adv), v = new Set(), [la, lb] = esperado(s, c, adv, ta, tb, v, v, false), x = poisson(la), y = poisson(lb), r = Math.round((rec(s, c) * 0.35 / 24) * (b.n === "forte" ? 0.9 : b.n === "fraco" ? 0.35 : 0.55)); lancar(s, c, r, `Amistoso com o ${s.nome(adv)}`);
    for (const q of ta.ids) { s.j[q][EN] = lim(s.j[q][EN] - 7); s.j[q][MO] = lim(s.j[q][MO] + (x > y ? 3 : x < y ? -2 : 1)); } const tx = `🤝 Amistoso: ${s.nome(c)} ${x} × ${y} ${s.nome(adv)}. Renda de ${dinheiro(r)}.`; avisar(s, h, tx); return { ok: true, msg: tx };
  }
  if (t === "oferecer") {
    exige(janela(s), "A janela está fechada."); exige(elenco(s, c).length > 16, "O elenco ficaria pequeno demais."); const q = condEmp(s, b), l = embaralhar(s.liga.map((g, x) => x)).filter((x) => s.liga[x] && x !== c && !donoDe(s, x) && cabe(s, x) && Math.abs(s.c[x].f - j[OV]) < 8 && interesse(s, i, x, true).n >= 40).map((x) => [x, elenco(s, x).filter((y) => posJ(s, y) === posJ(s, i) && s.j[y][OV] > j[OV]).length, s.pais(x) === s.pais(c) ? 0 : 3]).sort((x, y) => x[1] + x[2] - y[1] - y[2]).slice(0, 5);
    if (!l.length) return { ok: false, msg: `Ninguém se interessou por ${nomeJ(s, i)} agora.` }; h.emp = { i, t: agora(s), q, l: l.map(([x, r]) => [x, Math.round(taxaEmp(s, i, q) * rnd(70, 115) / 100), r]) }; return { ok: true, emp: empV(s, h) };
  }
  if (t === "fecharemp") { exige(h.emp && h.emp.t === agora(s) && h.emp.i === i, "Essa oferta já passou. Ofereça de novo."); const x = h.emp.l.find((x) => x[0] === Number(b.clube)); exige(x && cabe(s, x[0]), "Essa oferta não vale mais."); emprestar(s, i, x[0], x[1], h.emp.q); delete h.emp; return { ok: true, msg: `${nomeJ(s, i)} foi emprestado ao ${s.nome(x[0])}.` }; }
  if (t === "chamar") { const e = (s.emps || []).find((e) => e.i === i && e.de === c); exige(e, "Ele não está emprestado por você."); exige(janela(s), "Só dá para chamar de volta com a janela aberta."); const m = Math.round(valor(s, i) * 0.03); exige(k.d >= m, `A multa é de ${dinheiro(m)}.`); lancar(s, c, -m, `Multa: volta de ${nomeJ(s, i)}`); lancar(s, e.para, m, `Multa: ${nomeJ(s, i)}`); voltar(s, e, "chamado"); return { ok: true, msg: `${nomeJ(s, i)} está de volta.` }; }
  if (t === "exercer") { const e = (s.emps || []).find((e) => e.i === i && e.para === c); exige(e?.op, "Esse empréstimo não tem opção de compra."); exige(k.d >= e.op, "Caixa insuficiente."); s.emps = s.emps.filter((x) => x !== e); j[DO] = -1; j[CT] = s.ano + (j[ID] > 31 ? 1 : 3); lancar(s, e.de, e.op, `Venda: ${nomeJ(s, i)}`); lancar(s, c, -e.op, `Compra: ${nomeJ(s, i)}`); const tx = `✍️ ${s.nome(c)} comprou ${nomeJ(s, i)}, que estava emprestado pelo ${s.nome(e.de)}, por ${dinheiro(e.op)}.`; feed(s, tx, "mercado"); const o = donoDe(s, e.de); if (o) avisar(s, o, tx); return { ok: true, msg: `${nomeJ(s, i)} agora é seu.` }; }
  if (t === "contrato") return contrato(s, h, b);
  if (["comprar", "pre", "renovar"].includes(t)) exige(!(h.naoQuer?.[i] > agora(s)), `${nomeJ(s, i)} não quer conversar por enquanto.`);
  if (t === "vender") { j[AV] = j[AV] ? 0 : 1; return; }
  if (t === "renovar") { exige(j[CT] - s.ano < 3, "O contrato ainda é longo."); exige(j[MO] >= 25, `${nomeJ(s, i)} está insatisfeito e não quer renovar agora.`); return abrirNeg(s, h, i, "renovar", 0); }
  if (t === "dispensar") { exige(elenco(s, c).length > 16, "O elenco ficaria pequeno demais."); const m = Math.round(j[SA] * 0.5 * Math.max(1, j[CT] - s.ano + 1)); exige(k.d >= m, `A rescisão custa ${dinheiro(m)}.`); lancar(s, c, -m, `Rescisão: ${nomeJ(s, i)}`); mover(s, i, LIVRE); return; }
  if (t === "pre") {
    exige(j[CL] >= 0 && j[CL] !== c && j[DO] < 0 && !donoDe(s, j[CL]), "Só vale para jogador de clube da máquina."); exige(s.t >= 52 && j[CT] <= s.ano, "Pré-contrato só no segundo semestre, com quem está em fim de contrato."); exige(!(s.pre || []).some((p) => p.i === i), "Ele já assinou pré-contrato.");
    const q = querIr(s, i, c); exige(!q, `${nomeJ(s, i)} ${q}.`); const luva = Math.round(salarioDe(j[OV]) * 0.6); exige(k.d >= luva, `A luva é de ${dinheiro(luva)}.`); return abrirNeg(s, h, i, "pre", luva);
  }
  if (t === "comprar" || t === "emprestar") {
    exige(j[CL] !== c, "Já é seu."); exige(cabe(s, c), "Seu elenco está cheio (55)."); exige(j[DO] < 0, "Está emprestado."); const cond = condEmp(s, b), v = t === "emprestar" ? taxaEmp(s, i, cond) : num(b.v || 0);
    if (j[CL] === LIVRE) { exige(t === "comprar", "Jogador livre assina direto."); const luva = Math.round(j[SA] * 0.4); exige(k.d >= luva, `A luva é de ${dinheiro(luva)}.`); const ql = querIr(s, i, c); exige(!ql, `${nomeJ(s, i)} ${ql}.`); return abrirNeg(s, h, i, "livre", luva); }
    exige(janela(s), "A janela está fechada. Só dá para contratar jogador livre."); const dn = donoDe(s, j[CL]), q = querIr(s, i, c, t === "emprestar"); exige(!q, `${nomeJ(s, i)} ${q}.`); exige(k.d >= v, "Caixa insuficiente.");
    if (dn) { const tr = b.troca != null && b.troca !== "" ? Number(b.troca) : null; if (tr != null) exige(s.j[tr]?.[CL] === c && s.j[tr][DO] < 0, "O jogador da troca não é seu."); exige(!s.propostas.some((p) => p.st === "aberta" && p.de === h.id && p.j === i), "Você já tem uma proposta aberta por ele."); s.propostas.push({ id: s.prox++, de: h.id, clube: c, para: dn.id, j: i, v: t === "emprestar" ? num(b.v || 0) : v, troca: tr, emp: t === "emprestar", cond: t === "emprestar" ? cond : undefined, st: "aberta", ate: agora(s) + 8 }); avisar(s, dn, `📩 ${h.nome} (${s.nome(c)}) fez proposta por ${nomeJ(s, i)}.`); return { ok: true, msg: `Proposta enviada para ${dn.nome}.` }; }
    exige(elenco(s, j[CL]).length > 17, "O clube está sem elenco para liberar ninguém.");
    if (t === "emprestar") { const pos = elenco(s, j[CL]).filter((x) => s.j[x][OV] > j[OV]).length; exige(pos >= (j[ID] < 22 ? 9 : 13), `${s.nome(j[CL])} conta com ele e não empresta.`); emprestar(s, i, c, v, cond); return { ok: true, msg: `${nomeJ(s, i)} chega por empréstimo ${cond.meio ? "por seis meses" : "até o fim do ano"}.` }; }
    h.tent = h.tent?.t === s.t ? h.tent : { t: s.t, n: {} }; h.tent.n[i] = (h.tent.n[i] || 0) + 1; exige(h.tent.n[i] <= 4, `${s.nome(j[CL])} encerrou a conversa por enquanto.`);
    const p = pedida(s, i); if (v >= p * 0.95) { const r = abrirNeg(s, h, i, "comprar", v); h.neg.de = j[CL]; return { ...r, ok: true, msg: `${s.nome(j[CL])} aceitou! Agora acerte o salário.` }; }
    return { ok: false, msg: v >= p * 0.7 ? `${s.nome(j[CL])} fez contraproposta: ${dinheiro(p)}.` : `${s.nome(j[CL])} recusou. A oferta está longe do que eles querem.`, contra: v >= p * 0.7 ? p : null };
  }
  if (t === "responder") {
    const p = s.propostas.find((p) => p.id === b.id && p.para === h.id && p.st === "aberta"); exige(p, "Essa proposta não está mais aberta."); if (!b.aceita) { p.st = "recusada"; const o = s.humanos.find((x) => x.id === p.de); if (o) avisar(s, o, `❌ ${h.nome} recusou sua proposta por ${nomeJ(s, p.j)}.`); return; }
    exige(s.j[p.j][CL] === c && s.j[p.j][DO] < 0, "O jogador não está mais no seu elenco."); exige(janela(s), "A janela está fechada."); exige(elenco(s, c).length > 16, "Seu elenco ficaria pequeno demais."); const o = p.de ? s.humanos.find((x) => x.id === p.de && !x.saiu) : null; if (p.de) exige(o && o.clube === p.clube, "Quem propôs trocou de clube.");
    exige(s.c[p.clube].d >= p.v || !p.de, "O outro clube não tem mais esse dinheiro."); exige(cabe(s, p.clube), "O elenco do outro clube está cheio."); if (p.troca != null) exige(s.j[p.troca][CL] === p.clube && s.j[p.troca][DO] < 0, "O jogador da troca não está mais lá.");
    p.st = "aceita"; const tr = p.troca; p.emp ? emprestar(s, p.j, p.clube, p.v, p.cond || { meio: false, pct: 100, op: false }) : transferir(s, p.j, p.clube, p.v, false); if (tr != null) transferir(s, tr, c, 0, false); return { ok: true, msg: "Negócio fechado!" };
  }
  falha("Pedido inválido.");
}
const proximo = (s, c) => { let m = null; for (const q of s.comps) if (!q.fim) for (const j of q.jogos) if (j[3] == null && (j[1] === c || j[2] === c) && (!m || j[0] < m[0])) m = j; return m; };
const custoObra = (s, c, id) => Math.round(receitaDe(s.c[c].f) * { estadio: 0.22, ct: 0.14, base: 0.1 }[id] * (1 + (s.c[c].obra?.[id] || 0) * 0.6));

/* ---------- O que cada um vê ---------- */
const HASH = (i, k) => { let x = (i * 2654435761 + k * 40503) >>> 0; x ^= x >>> 13; return (x % 13) - 6; };
function fichaJ(s, h, i, completa) {
  const j = s.j[i], c = j[CL], p = posJ(s, i), meu = c === h?.clube, est = marca(s, i);
  const f = { i, n: nomeJ(s, i), p, c, cn: c >= 0 ? s.nome(c) : "Livre", o: Math.round(j[OV]), id: j[ID], v: valor(s, i), ie: !!(est & 2), pe: !!(est & 1), av: j[AV] };
  if (meu) Object.assign(f, { en: Math.round(j[EN]), mo: Math.round(j[MO]), le: Math.max(0, j[LE] - agora(s)), su: j[SU], ct: j[CT], sa: j[SA], emp: j[DO] >= 0 ? s.nome(j[DO]) : null, op: j[DO] >= 0 ? (s.emps || []).find((e) => e.i === i)?.op : 0 });
  if (meu || completa) Object.assign(f, { g: j[GO], a: j[AS], jg: j[JG], ct: j[CT], sa: j[SA], nm: j[JG] ? Math.round((j[NT] / j[JG]) * 10) / 10 : null });
  if (completa && h?.clube != null && !meu) { const r = interesse(s, i, h.clube); f.int = { n: r.n, tx: faixa(r.n), m: r.m }; if (c >= 0) { f.taxa = Object.fromEntries([0, 50, 100].map((p) => [p, [taxaEmp(s, i, { pct: p }), taxaEmp(s, i, { pct: p, meio: true })]])); f.opc = opcaoEmp(s, i); } }
  if (completa && j[DO] >= 0) { const e = (s.emps || []).find((e) => e.i === i); f.dele = j[DO] === h?.clube; if (e) f.cond = { meio: e.meio, pct: e.pct, op: e.op, ate: e.ate - agora(s) }; }
  if (completa && meu) f.conv = Math.max(0, (s.conv?.[i] || 0) - agora(s));
  if (completa) { f.hist = s.hj?.[i]; f.pre = !meu && c >= 0 && !donoDe(s, c) && s.t >= 52 && j[CT] <= s.ano && j[DO] < 0 && !(s.pre || []).some((p) => p.i === i); f.nac = nacJ(s, i); f.pais = c >= 0 ? s.pais(c) : ""; f.liga = c >= 0 && s.liga[c] ? s.nomeLiga(s.liga[c]) : ""; f.dn = c >= 0 ? donoDe(s, c)?.nome : null; f.ped = c >= 0 && !f.dn && !meu ? null : undefined; f.emp = j[DO] >= 0 ? s.nome(j[DO]) : null; f.pt = !s.op.ocultos || meu ? (s.op.ocultos ? [Math.max(f.o, j[PT] - 2), Math.min(95, j[PT] + 2)] : j[PT]) : null;
    const B = { G: [-14, -40, -8, -25, 6, 0], D: [-2, -20, -3, -9, 5, 4], M: [-1, -7, 5, 3, -7, -3], A: [4, 5, -4, 3, -28, 0] }[p]; f.atr = ["Velocidade", "Finalização", "Passe", "Drible", "Defesa", "Físico"].map((n, k) => [n, lim(Math.round(j[OV] + B[k] + HASH(i, k) - (k === 0 || k === 5 ? Math.max(0, j[ID] - 30) : 0)), 10, 99)]); }
  return f;
}
const jogoV = (s, c, j) => ({ comp: c.nome, id: c.id, t: j[0], a: j[1], an: s.nome(j[1]), b: j[2], bn: s.nome(j[2]), x: j[3], y: j[4], pen: j[6], fase: j[8] >= 0 ? C.faseNome(j[5]) : c.grupos?.length > 1 ? c.nomesGrupos?.[j[5]] || `Grupo ${String.fromCharCode(65 + j[5])}` : "" });
function ver(s, h) {
  const c = h.clube, r = { codigo: s.codigo, versao: s.versao, fase: s.fase, ano: s.ano, t: s.t, modo: s.modo, op: s.op, dono: s.dono, janela: janela(s), eu: { id: h.id, nome: h.nome, clube: c, conf: Math.round(h.conf), pronto: h.pronto, avisos: h.avisos, titulos: h.titulos.map(([a, n, k]) => [a, n, s.nome(k)]), convites: h.convites.map((x) => [x, s.nome(x), s.nomeLiga(s.liga[x]), s.pais(x)]), v: h.v, e: h.e, d: h.d, palp: h.palp?.t === agora(s) ? [h.palp.x, h.palp.y] : null },
    humanos: ativos(s).map((x) => ({ id: x.id, nome: x.nome, clube: x.clube, cn: x.clube != null ? s.nome(x.clube) : null, liga: x.clube != null ? s.nomeLiga(s.liga[x.clube]) : null, pronto: x.pronto, on: Date.now() - x.visto < 20000, tit: x.titulos.length, pts: x.pts || 0 })), feed: s.feed.slice(0, 50) };
  if (s.fase !== "jogo") return r;
  r.faltam = faltam(s).map((x) => x.id); r.resumo = s.resumo && { ...s.resumo, premios: s.resumo.premios.map(([n, j, k, x]) => [n, j, s.nome(k), x]), campeoes: s.resumo.campeoes.filter((x) => !x.id.startsWith("UF-") || x.h).map((x) => [x.comp, s.nome(x.c), x.h]), tecnicos: s.resumo.tecnicos.map(([n, k, ...x]) => [n, k != null ? s.nome(k) : "—", ...x]) };
  if (s.rodada) r.rodada = { n: s.rodada.n, meio: s.rodada.meio, reac: s.rodada.reac || [], jogos: s.rodada.jogos.map((g) => ({ comp: s.comps.find((x) => x.id === g.c)?.nome || s.nomeLiga(g.c) || "", a: g.a, b: g.b, an: s.nome(g.a), bn: s.nome(g.b), ga: g.ga, gb: g.gb, pen: g.pen, ev: g.ev.map((e) => e.slice(0, 4)), ha: donoDe(s, g.a)?.nome, hb: donoDe(s, g.b)?.nome, meus: c === g.a ? g.ta.ids : c === g.b ? g.tb.ids : null, fora: g.fora, subs: g.subs, fa: g.ta.form, fb: g.tb.form, na: g.ta.ids.map((i) => nomeJ(s, i).split(" ").pop()), nb: g.tb.ids.map((i) => nomeJ(s, i).split(" ").pop()), est: g.est, pro: g.pro, pens: g.pens, pp: g.pp, cla: classico(s, g.a, g.b), nt: (g.nt || []).filter((q) => (c === g.a ? q[1] === 0 : c === g.b ? q[1] === 1 : false)).map(([i, , n]) => [nomeJ(s, i), n]), palp: g.palp, craque: g.craque && [nomeJ(s, g.craque[0]), g.craque[2]] })) };
  if (c == null) return r; const k = s.c[c];
  if (!s.rodada?.meio) timeDe(s, c);
  r.clube = { id: c, nome: s.nome(c), pais: s.pais(c), f: Math.round(k.f), liga: s.nomeLiga(s.liga[c]), lc: s.liga[c], d: k.d, tat: k.tat, obra: k.obra, custos: Object.fromEntries(Object.keys(k.obra).map((x) => [x, custoObra(s, c, x)])), ingresso: k.ingresso, torc: Math.round(k.torc ?? 60), patro: k.patro, ofertas: k.ofertas, meta: h.meta?.tx, idolos: Object.entries(k.idolos || {}).sort((a, b) => b[1][1] * 2 + b[1][0] - a[1][1] * 2 - a[1][0]).slice(0, 8).map(([i, x]) => [nomeJ(s, i), ...x]), pre: (s.pre || []).filter((p) => p.c === c).map((p) => nomeJ(s, p.i)), caixa: (k.caixa || []).slice(0, 25), receita: Math.round(rec(s, c) * 0.56), folha: folhaDe(s, c), banco: k.banco, bicho: k.bicho, bichoN: k.bichoN || 0, limite: limiteBanco(s, c) };
  r.base = { l: [...k.jov].sort((a, b) => b.o - a.o).map((y) => garotoV(s, k, y)), pen: (k.pen || []).map((y) => garotoV(s, k, y)), penEm: Math.max(0, (k.penEm || 0) - agora(s)), penCusto: Math.round(receitaDe(k.f) * 0.003) + 15, s20: k.s20 };
  r.fora = (s.emps || []).filter((e) => e.de === c).map((e) => ({ ...fichaJ(s, h, e.i), jg: s.j[e.i][JG], g: s.j[e.i][GO], a: s.j[e.i][AS], falta: e.ate - agora(s), pct: e.pct, op: e.op }));
  if (h.col) r.col = { p: COLETIVAS[h.col.q].p, adv: h.col.adv, r: COLETIVAS[h.col.q].r.map((x) => x[0]) }; r.emp = empV(s, h) || null; r.amiEm = Math.max(0, (k.amiEm || 0) - agora(s));
  r.elenco = elenco(s, c).map((i) => fichaJ(s, h, i)); r.prox = []; r.ult = [];
  for (const q of s.comps) for (const j of q.jogos) if (j[1] === c || j[2] === c) (j[3] == null ? r.prox : r.ult).push(jogoV(s, q, j)); r.prox.sort((a, b) => a.t - b.t); r.ult.sort((a, b) => b.t - a.t); r.prox.length = Math.min(r.prox.length, 8); r.ult.length = Math.min(r.ult.length, 10);
  r.joga = !!r.prox[0] && r.prox[0].t === s.t; if (r.prox[0]) { const adv = r.prox[0].a === c ? r.prox[0].b : r.prox[0].a; r.adv = { f: Math.round(s.c[adv].f), dono: donoDe(s, adv)?.nome, form: donoDe(s, adv) ? null : "4-3-3", estilo: donoDe(s, adv) ? null : estiloDe(s, adv), cla: classico(s, c, adv) }; } r.neg = h.neg?.t === agora(s) ? negV(s, h) : null;
  r.comps = s.comps.filter((q) => q.clubes.includes(c)).map((q) => [q.id, q.nome]);
  r.propostas = s.propostas.filter((p) => p.st === "aberta" && (p.para === h.id || p.de === h.id)).map((p) => ({ id: p.id, minha: p.de === h.id, clube: s.nome(p.clube), quem: s.humanos.find((x) => x.id === (p.de === h.id ? p.para : p.de))?.nome, j: p.j, n: nomeJ(s, p.j), v: p.v, vm: valor(s, p.j), troca: p.troca != null ? nomeJ(s, p.troca) : null, emp: p.emp, cond: p.cond }));
  r.olheiros = h.olheiros.map((o) => ({ f: o.f, falta: Math.max(0, o.em - agora(s)), pronto: !!o.pronto, r: (o.r || []).filter(([i]) => s.j[i][CL] !== FORA).map(([i, ov, pt, cf]) => ({ ...fichaJ(s, h, i), eo: ov, pt, cf, ped: pedida(s, i) })) }));
  return r;
}
const semAcento = (x) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const BUSCAS = {}, busca = (s) => (BUSCAS[s.b || 1] ||= BD(s).jogadores.map((j) => semAcento(j[0])));
function consultar(s, h, q) {
  const o = q.get("o"), BASE = BD(s);
  if (o === "clubes") { // para escolher o time
    const l = {}; s.liga.forEach((g, i) => { if (!g) return; (l[g] = l[g] || { id: g, nome: s.nomeLiga(g), pais: s.pais(i), nivel: BASE.clubes[i].nivel, clubes: [] }).clubes.push([i, s.nome(i), Math.round(s.c[i].f), donoDe(s, i)?.nome || null]); });
    return { ligas: Object.values(l).map((x) => ({ ...x, parcial: PARCIAIS.has(x.id), clubes: x.clubes.sort((a, b) => b[2] - a[2]) })) };
  }
  if (o === "jogador") { const i = Number(q.get("i")); exige(s.j[i] && s.j[i][CL] !== FORA, "Jogador não encontrado.", 404); return { j: fichaJ(s, h, i, true) }; }
  if (o === "time") { const c = Number(q.get("c")); exige(BASE.clubes[c], "Clube não encontrado.", 404); return { nome: s.nome(c), pais: s.pais(c), f: Math.round(s.c[c].f), liga: s.liga[c] ? s.nomeLiga(s.liga[c]) : "Clube convidado", dono: donoDe(s, c)?.nome, js: elenco(s, c).map((i) => fichaJ(s, h, i)).sort((a, b) => b.o - a.o), tit: s.historico.filter((x) => x.c === c).map((x) => [x.ano, x.comp]) }; }
  if (o === "mercado") {
    const BUSCA = busca(s), nb = NB(s), n = semAcento(q.get("n") || "").slice(0, 40), pos = q.get("pos"), pais = q.get("pais"), idade = Number(q.get("idade")) || 99, preco = Number(q.get("preco")) || Infinity, min = Number(q.get("min")) || 0, sit = q.get("sit"), pg = Math.max(0, Number(q.get("pg")) || 0), l = [];
    for (let i = 0; i < s.j.length; i++) { const j = s.j[i]; if (j[CL] === FORA || j[CL] === h.clube || j[OV] < min || j[ID] > idade) continue; if (sit === "livre" && j[CL] !== LIVRE) continue; if (sit === "venda" && !j[AV]) continue; if (sit === "fim" && !(j[CL] >= 0 && j[CT] <= s.ano)) continue; if (pos && posJ(s, i) !== pos) continue; if (pais && !(j[CL] >= 0 && s.pais(j[CL]) === pais)) continue; if (n && !(i < nb ? BUSCA[i] : semAcento(nomeJ(s, i))).includes(n)) continue; if (preco < Infinity && valor(s, i) > preco) continue; l.push(i); }
    l.sort((a, b) => s.j[b][OV] - s.j[a][OV]); return { total: l.length, pg, js: l.slice(pg * 25, pg * 25 + 25).map((i) => fichaJ(s, h, i)) };
  }
  if (o === "ranking") {
    const tp = { gols: [GO], passes: [AS], cartoes: [CA], jogos: [JG], nota: [NT] }[q.get("tp")] || [GO], onde = q.get("onde") || "", cl = onde ? new Set(s.liga.map((g, i) => (g === onde ? i : -1))) : null, k = tp[0], min = Math.max(3, Math.floor(s.t / 8));
    const vl = (j) => (k === NT ? (j[JG] >= min ? j[NT] / j[JG] : 0) : j[k]); return { l: s.j.map((j, i) => [i, vl(j)]).filter(([i, v]) => v > 0 && s.j[i][CL] >= 0 && (!cl || cl.has(s.j[i][CL]))).sort((a, b) => b[1] - a[1]).slice(0, 30).map(([i, v]) => [i, nomeJ(s, i), s.nome(s.j[i][CL]), k === NT ? v.toFixed(2).replace(".", ",") : v, donoDe(s, s.j[i][CL])?.nome]) };
  }
  if (o === "comps") return { l: s.comps.map((c) => [c.id, c.nome, c.pais || c.conf || "Mundo", c.campeao != null ? s.nome(c.campeao) : null]) };
  if (o === "comp") {
    const c = s.comps.find((c) => c.id === q.get("id")); exige(c, "Competição não encontrada.", 404); const g = c.grupos ? c.grupos.map((_, k) => ({ nome: c.grupos.length > 1 ? c.nomesGrupos?.[k] || `Grupo ${String.fromCharCode(65 + k)}` : "", t: C.tabela(c, k).map((x) => ({ ...x, n: s.nome(x.c), h: donoDe(s, x.c)?.nome })) })) : [];
    const cl = new Set(c.clubes), art = s.j.map((j, i) => i).filter((i) => cl.has(s.j[i][CL]) && s.j[i][GO] > 0).sort((a, b) => s.j[b][GO] - s.j[a][GO]).slice(0, 10).map((i) => [nomeJ(s, i), s.nome(s.j[i][CL]), s.j[i][GO], s.j[i][AS], i]);
    const datas = [...new Set(c.jogos.map((j) => j[0]))].sort((a, b) => a - b), feitas = datas.filter((d) => c.jogos.some((j) => j[0] === d && j[3] != null)), d = q.get("d") != null ? Number(q.get("d")) : feitas.length ? feitas[feitas.length - 1] : datas[0]; const a = ACESSOS(c, s);
    return { id: c.id, nome: c.nome, g, art, datas, d, jogos: c.jogos.filter((j) => j[0] === d).map((j) => jogoV(s, c, j)), campeao: c.campeao != null ? s.nome(c.campeao) : null, sobe: a[0], cai: a[1], parcial: PARCIAIS.has(c.id), uf: !!c.uf };
  }
  if (o === "historico") return { h: s.historico.filter((x) => !x.id.startsWith("UF-") || x.h).slice(-250).reverse().map((x) => [x.ano, x.comp, s.nome(x.c), x.h]), p: (s.premios || []).slice().reverse().map(([a, n, j, c, x]) => [a, n, j, s.nome(c), x]), m: (s.mercado || []).map(([i, d, p, v, a, t, e]) => [nomeJ(s, i), d >= 0 ? s.nome(d) : "Livre", s.nome(p), v, e]) };
  if (o === "cobertura") return cobertura(s);
  falha("Consulta inválida.", 404);
}
const PARCIAIS = new Set(["MEX1", "COL1", "CHI1", "JAP1", "EQU1", "HOL1", "PER1", "URU1", "BOL1", "PAR1", "VEN1", "BRA4"]);
const ACESSOS = (c, s) => { if (!c.liga) return [0, 0]; const u = C.ACESSO.find((a) => a[1] === c.liga), d = C.ACESSO.find((a) => a[0] === c.liga); return [u && c.grupos?.length === 1 && c.liga !== "BRA3" ? u[2] : 0, d && c.grupos?.length === 1 && c.liga !== "BRA3" ? d[2] : 0]; };
const cobs = {}; function cobertura(s) {
  const v = s.b || 1, BASE = BD(s); if (cobs[v]) return cobs[v]; const ESP = { MEX1: 18, COL1: 20, CHI1: 16, JAP1: 20, EQU1: 16, HOL1: 18, PER1: 18, URU1: 16, BOL1: 16, PAR1: 12, VEN1: 14, BRA4: 96 }, l = {};
  BASE.clubes.forEach((c, i) => { const k = c.liga || "—" + c.pais; (l[k] = l[k] || { nome: c.ligaNome || "Clubes convidados", pais: c.pais, clubes: 0, j: 0, idade: 0, pos: 0, curtos: [] }).clubes++; l[k].ids = [...(l[k].ids || []), i]; });
  const por = BASE.clubes.map(() => 0); for (const j of BASE.jogadores) { por[j[1]]++; const x = l[BASE.clubes[j[1]].liga || "—" + BASE.clubes[j[1]].pais]; x.j++; if (!(j[5] & 2)) x.idade++; if (j[5] & 1) x.pos++; }
  return (cobs[v] = { data: BASE.data, clubes: BASE.clubes.length, jogadores: NB(s), faltamD: BASE.seriesD.faltam, l: Object.entries(l).map(([k, x]) => ({ nome: x.nome, pais: x.pais, clubes: x.clubes, esperados: ESP[k] || (k[0] === "—" ? null : x.clubes), jogadores: x.j, idade: Math.round((x.idade / x.j) * 100), pos: x.pos, curtos: x.ids.filter((i) => por[i] < 20).map((i) => `${BASE.clubes[i].nome} (${por[i]})`) })) });
}
module.exports = { criarSala, entrar, sessao, agir, ver, consultar, ligar, falha, exige, CAMBIO, valor, elenco, tentar, faltam, ativos, interesse, _: { CL, OV, GO, JG, ID, EN, melhorTime, BASE: BASES[2] } };
