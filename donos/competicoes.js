"use strict";
// Competições do Donos da Bola: formatos, tabelas, sorteios, datas e vagas.
// O ano tem 52 semanas, com duas datas cada: meio de semana (par) e fim de semana (ímpar).
const DATAS = 104;
const FIM = Array.from({ length: 46 }, (_, i) => 2 * (i + 4) + 1);
const MEIO = Array.from({ length: 46 }, (_, i) => 2 * (i + 4));
const CONTINENTAL = MEIO.filter((_, i) => i % 2 === 0), COPA = MEIO.filter((_, i) => i % 2 === 1);
const SUPERCOPA = COPA[0], JANEIRO = [0, 1, 2, 3, 4, 5, 6, 7];
const embaralhar = (l) => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const TIME_B = new Set(["Real Sociedad B", "Celta Fortuna", "Benfica B", "Porto B", "Sporting CP B"]);
// liga de cima, liga de baixo, quantos trocam
const ACESSO = [["BRA1", "BRA2", 4], ["BRA2", "BRA3", 4], ["BRA3", "BRA4", 4], ["ENG1", "ENG2", 3], ["ESP1", "ESP2", 3], ["ITA1", "ITA2", 3], ["ALE1", "ALE2", 2], ["FRA1", "FRA2", 2], ["POR1", "POR2", 2]];
const COPAS = { Brasil: ["Copa do Brasil", "Supercopa do Brasil"], Inglaterra: ["FA Cup", "Community Shield"], Espanha: ["Copa del Rey", "Supercopa da Espanha"], "Itália": ["Coppa Italia", "Supercoppa Italiana"], Alemanha: ["DFB-Pokal", "Supercopa da Alemanha"], "França": ["Coupe de France", "Trophée des Champions"], Portugal: ["Taça de Portugal", "Supertaça Cândido de Oliveira"], Argentina: ["Copa Argentina", "Supercopa Argentina"], "Arábia Saudita": ["King's Cup", "Supercopa Saudita"], "EUA e Canadá": ["US Open Cup", null] };
const ESTADUAL = { SP: "Paulista", RJ: "Carioca", MG: "Mineiro", RS: "Gaúcho", PR: "Paranaense", SC: "Catarinense", BA: "Baiano", CE: "Cearense", PE: "Pernambucano", GO: "Goiano", ES: "Capixaba", PA: "Paraense", AM: "Amazonense", MA: "Maranhense", AL: "Alagoano", SE: "Sergipano", RN: "Potiguar", PB: "Paraibano", PI: "Piauiense", MT: "Mato-Grossense", MS: "Sul-Mato-Grossense", DF: "Brasiliense", TO: "Tocantinense", AC: "Acreano", AP: "Amapaense", RO: "Rondoniense", RR: "Roraimense" };
const REGIAO = { N: "AC AM AP PA RO RR TO", NE: "AL BA CE MA PB PE PI RN SE", CO: "DF GO MS MT", SE: "ES MG RJ SP", S: "PR RS SC" };
// vagas por país nas copas continentais
const VAGAS = {
  LIB: { nome: "Copa Libertadores", conf: "CONMEBOL", n: 32, v: { Brasil: 7, Argentina: 6 } }, SUL: { nome: "Copa Sul-Americana", conf: "CONMEBOL", n: 32, v: { Brasil: 6, Argentina: 6 } },
  UCL: { nome: "Champions League", conf: "UEFA", n: 36, v: { Inglaterra: 5, Espanha: 5, "Itália": 4, Alemanha: 4, "França": 3, Portugal: 2 } }, UEL: { nome: "Europa League", conf: "UEFA", n: 36, v: { Inglaterra: 4, Espanha: 4, "Itália": 3, Alemanha: 3, "França": 3, Portugal: 2 } },
  AFC: { nome: "AFC Champions League Elite", conf: "AFC", n: 16, v: { "Arábia Saudita": 4 } }, CCC: { nome: "CONCACAF Champions Cup", conf: "CONCACAF", n: 16, v: { "EUA e Canadá": 7 } }, CAF: { nome: "CAF Champions League", conf: "CAF", n: 8, v: {} },
};

// Turno pelo método do círculo, com mando alternado.
function turno(clubes) {
  const l = [...clubes]; if (l.length % 2) l.push(-1);
  const n = l.length, r = [];
  for (let k = 0; k < n - 1; k++) {
    const jogos = [];
    for (let i = 0; i < n / 2; i++) { const a = l[i], b = l[n - 1 - i]; if (a >= 0 && b >= 0) jogos.push((i === 0 ? k % 2 : i % 2) ? [b, a] : [a, b]); }
    r.push(jogos); l.splice(1, 0, l.pop());
  }
  return r;
}
const rodadasGrupo = (n, turnos) => (n % 2 ? n : n - 1) * turnos;
function distribuir(clubes, g) { const r = Array.from({ length: g }, () => []); clubes.forEach((c, i) => { const v = Math.floor(i / g) % 2, k = i % g; r[v ? g - 1 - k : k].push(c); }); return r; }
function rodadasMata(n, e) { let r = 0; while (n > (e.ate || 1)) { const p = 2 ** Math.ceil(Math.log2(n)); r += p === 2 && !e.finalDupla ? 1 : e.pernas; n = p / 2; } return r; }
function rodadas(plano, n) {
  let r = 0;
  for (const e of plano) {
    if (e.t === "grupos") { r += rodadasGrupo(Math.ceil(n / e.g), e.turnos); if (e.passam) n = e.passam * e.g; }
    else if (e.t === "suico") { r += e.rod; n = 24; }
    else { r += rodadasMata(n, e); n = (e.ate || 1) + (e.diretos || 0); }
  }
  return r;
}
const espalhar = (datas, n) => (n >= datas.length ? datas.slice(0, n) : Array.from({ length: n }, (_, i) => datas[Math.floor((i * datas.length) / n)]));

function criar(s, id, nome, clubes, plano, datas, extra = {}) {
  const r = rodadas(plano, clubes.length);
  if (r > datas.length) throw new Error(`Faltam datas em ${nome}: ${r} de ${datas.length}`);
  const c = { id, nome, clubes, plano, datas: espalhar(datas, r), p: 0, e: -1, jogos: [], tab: null, ...extra };
  s.comps.push(c); proximaEtapa(s, c, clubes);
  return c;
}
// jogo: [data, mandante, visitante, gols, gols, grupo, pênaltis(0/1/2), etapa, confronto]
function proximaEtapa(s, c, vivos) {
  c.e++;
  const e = c.plano[c.e];
  if (!e) { if (c.campeao == null) c.campeao = vivos[0]; c.fim = true; return; }
  if (e.t === "mata") {
    c.guarda = e.diretos ? vivos.slice(0, e.diretos) : null;
    return rodadaMata(s, c, e.diretos ? vivos.slice(e.diretos) : vivos, true);
  }
  let rods;
  if (e.t === "suico") {
    let melhor = null, menor = 1e9;
    for (let i = 0; i < 30; i++) { const t = turno(embaralhar(vivos)).slice(0, e.rod), x = t.flat().filter(([a, b]) => s.pais(a) === s.pais(b)).length; if (x < menor) { menor = x; melhor = t; } }
    // metade em casa, metade fora
    const casa = {}; rods = melhor.map((r) => r.map(([a, b]) => { const d = (casa[a] || 0) - (casa[b] || 0); const [x, y] = d > 0 || (d === 0 && Math.random() < 0.5) ? [b, a] : [a, b]; casa[x] = (casa[x] || 0) + 1; casa[y] = (casa[y] || 0) - 1; return [x, y, 0]; }));
    c.grupos = [vivos];
  } else {
    c.grupos = c.montados && c.e === 0 ? c.montados : distribuir(vivos, e.g); delete c.montados;
    rods = [];
    c.grupos.forEach((g, gi) => { const t = turno(embaralhar(g)); for (let k = 0; k < e.turnos; k++) t.forEach((r, i) => { const d = k * t.length + i; (rods[d] = rods[d] || []).push(...r.map(([a, b]) => (k % 2 ? [b, a, gi] : [a, b, gi]))); }); });
  }
  const reservadas = rodadasGrupo(Math.ceil(vivos.length / (e.g || 1)), e.turnos || 0);
  rods.forEach((r, i) => r.forEach(([a, b, g]) => c.jogos.push([c.datas[c.p + i], a, b, null, null, g, 0, c.e, -1])));
  c.p += e.t === "suico" ? e.rod : Math.max(reservadas, rods.length);
}
function rodadaMata(s, c, vivos, primeira) {
  const e = c.plano[c.e];
  if (vivos.length <= (e.ate || 1)) {
    if (c.guarda) { const g = c.guarda; c.guarda = null; return proximaEtapa(s, c, [...g, ...vivos]); }
    if (vivos.length === 1) c.campeao = vivos[0];
    if (e.ate > 1) c.subiram = vivos;
    return proximaEtapa(s, c, vivos);
  }
  const p = 2 ** Math.ceil(Math.log2(vivos.length)), folga = p - vivos.length;
  const passa = vivos.slice(0, folga), jogam = vivos.slice(folga), m = jogam.length / 2;
  if (vivos.length === (e.sobem || 0)) c.subiram = [...vivos];
  const pernas = p === 2 && !e.finalDupla ? 1 : e.pernas;
  // primeira fase: melhor contra pior; depois, sorteio
  const ord = primeira ? jogam : embaralhar(jogam);
  c.espera = passa; c.fase = p; c.rod = (c.rod || 0) + 1;
  for (let i = 0; i < m; i++) {
    const a = ord[i], b = ord[jogam.length - 1 - i];
    c.jogos.push([c.datas[c.p], pernas === 2 ? b : a, pernas === 2 ? a : b, null, null, p, 0, c.e, c.rod * 1000 + i]);
    if (pernas === 2) c.jogos.push([c.datas[c.p + 1], a, b, null, null, p, 0, c.e, c.rod * 1000 + i]);
  }
  c.p += pernas;
}
function tabela(c, g = 0, etapa = c.jogos.reduce((m, j) => (c.plano[j[7]].t !== "mata" ? Math.max(m, j[7]) : m), 0)) {
  const js = c.jogos.filter((j) => j[7] === etapa && j[5] === g), t = new Map();
  const l = (x) => { if (!t.has(x)) t.set(x, { c: x, j: 0, v: 0, e: 0, d: 0, gp: 0, gc: 0, p: 0 }); return t.get(x); };
  for (const [, a, b, x, y] of js) {
    const A = l(a), B = l(b); if (x == null) continue;
    A.j++; B.j++; A.gp += x; A.gc += y; B.gp += y; B.gc += x;
    if (x > y) { A.v++; B.d++; A.p += 3; } else if (y > x) { B.v++; A.d++; B.p += 3; } else { A.e++; B.e++; A.p++; B.p++; }
  }
  return [...t.values()].sort((a, b) => b.p - a.p || b.v - a.v || b.gp - b.gc - (a.gp - a.gc) || b.gp - a.gp || a.c - b.c);
}
function vencedor(c, conf) {
  const js = c.jogos.filter((j) => j[8] === conf), u = js[js.length - 1]; let a = 0, b = 0;
  for (const j of js) { if (j[1] === u[1]) { a += j[3]; b += j[4]; } else { a += j[4]; b += j[3]; } }
  return a > b ? u[1] : b > a ? u[2] : u[6] === 1 ? u[1] : u[2];
}
// Empate no jogo que decide vai para os pênaltis.
function precisaPenaltis(c, j) {
  if (j[8] < 0) return false;
  const js = c.jogos.filter((x) => x[8] === j[8]); if (js[js.length - 1] !== j) return false;
  let a = 0, b = 0; for (const x of js) { if (x[1] === j[1]) { a += x[3]; b += x[4]; } else { a += x[4]; b += x[3]; } }
  return a === b;
}
function andar(s, c) {
  while (!c.fim && c.jogos.every((j) => j[3] != null)) {
    const e = c.plano[c.e];
    if (e.t === "mata") {
      const ids = [...new Set(c.jogos.filter((j) => j[7] === c.e && j[8] >= c.rod * 1000).map((j) => j[8]))];
      rodadaMata(s, c, [...(c.espera || []), ...ids.map((i) => vencedor(c, i))], false);
    } else {
      const ts = c.grupos.map((_, g) => tabela(c, g, c.e));
      if (!c.tab) c.tab = ts.length === 1 ? ts[0].map((x) => x.c) : ts.flat().sort((a, b) => b.p - a.p || b.gp - b.gc - (a.gp - a.gc)).map((x) => x.c);
      if (e.t === "suico") proximaEtapa(s, c, ts[0].slice(0, 24).map((x) => x.c));
      else if (e.passam) {
        const v = []; for (let k = 0; k < e.passam; k++) v.push(...ts.map((t) => t[k]).filter(Boolean).sort((a, b) => b.p - a.p).map((x) => x.c));
        if (e.sobe) c.subiram = v; proximaEtapa(s, c, v);
      } else { c.campeao = ts[0][0].c; proximaEtapa(s, c, [ts[0][0].c]); }
    }
  }
}
const faseNome = (p) => ({ 2: "Final", 4: "Semifinal", 8: "Quartas de final", 16: "Oitavas de final", 32: "16 avos de final" }[p] || `Fase de ${p}`);

/* ---------- Montagem da temporada ---------- */
function montar(s, ant) {
  s.comps = [];
  const porForca = (l) => [...l].sort((a, b) => s.forca(b) - s.forca(a));
  const daLiga = (cod) => s.liga.map((l, i) => (l === cod ? i : -1)).filter((i) => i >= 0);
  const ligas = [...new Set(s.liga.filter(Boolean))].sort();
  for (const cod of ligas) {
    const cl = porForca(daLiga(cod)), nome = s.nomeLiga(cod);
    let plano, extra = { liga: cod, pais: s.pais(cl[0]) };
    if (cod === "BRA3") plano = [{ t: "grupos", g: 1, turnos: 1, passam: 8 }, { t: "grupos", g: 2, turnos: 2, passam: 2, sobe: true }, { t: "mata", pernas: 1 }];
    else if (cod === "BRA4") {
      const reg = Object.values(REGIAO).flatMap((r) => r.split(" ")), l = [...cl].sort((a, b) => reg.indexOf(s.uf(a)) - reg.indexOf(s.uf(b)));
      extra.montados = Array.from({ length: 16 }, (_, i) => l.slice(Math.floor((i * l.length) / 16), Math.floor(((i + 1) * l.length) / 16)));
      plano = [{ t: "grupos", g: 16, turnos: 2, passam: 2 }, { t: "mata", pernas: 2, finalDupla: true, sobem: 4 }];
    } else if (cod === "MLS1" || cod === "ARG1") {
      extra.montados = cod === "MLS1" ? ["Leste", "Oeste"].map((x) => cl.filter((c) => s.lado(c) === x)) : distribuir(cl, 2);
      extra.nomesGrupos = cod === "MLS1" ? ["Conferência Leste", "Conferência Oeste"] : ["Zona A", "Zona B"];
      plano = [{ t: "grupos", g: 2, turnos: 2, passam: 8 }, { t: "mata", pernas: 1 }];
    } else plano = [{ t: "grupos", g: 1, turnos: cl.length >= 14 ? 2 : Math.max(2, 2 * Math.floor(15 / (cl.length % 2 ? cl.length : cl.length - 1))) }];
    criar(s, cod, nome, cl, plano, FIM, extra);
  }
  // Copas nacionais e supercopas
  for (const [pais, [copa, sup]] of Object.entries(COPAS)) {
    const cl = porForca(s.liga.map((l, i) => (l && s.pais(i) === pais && !TIME_B.has(s.nome(i)) ? i : -1)).filter((i) => i >= 0));
    if (cl.length < 8) continue;
    criar(s, "CP-" + pais, copa, cl, [{ t: "mata", pernas: 1 }], COPA.slice(1), { pais, copa: true });
    if (!sup) continue;
    const a = ant?.campeoes?.[s.ligaTopo(pais)] ?? cl[0]; let b = ant?.campeoes?.["CP-" + pais] ?? cl[1]; if (a === b) b = ant?.vices?.[s.ligaTopo(pais)] ?? cl.find((x) => x !== a);
    criar(s, "SC-" + pais, sup, [a, b], [{ t: "mata", pernas: 1 }], [SUPERCOPA], { pais, copa: true });
  }
  // Continentais: as vagas vêm do ano anterior; no primeiro ano, da força.
  const usados = new Set();
  const ordemPais = (pais) => ant?.ordem?.[pais] || porForca(s.liga.map((l, i) => (l === s.ligaTopo(pais) && s.pais(i) === pais ? i : -1)).filter((i) => i >= 0));
  for (const [id, k] of Object.entries(VAGAS)) {
    const l = [];
    const poe = (c) => { if (c != null && c >= 0 && l.length < k.n && !usados.has(c)) { usados.add(c); l.push(c); } };
    if (ant) { poe(ant.campeoes[id]); if (id === "LIB") { poe(ant.campeoes.SUL); poe(ant.campeoes["CP-Brasil"]); poe(ant.campeoes["CP-Argentina"]); } if (id === "UCL") poe(ant.campeoes.UEL); if (id === "UEL") for (const p of ["Inglaterra", "Espanha", "Itália", "Alemanha", "França", "Portugal"]) poe(ant.campeoes["CP-" + p]); }
    for (const [p, n] of Object.entries(k.v)) { let q = 0; for (const c of ordemPais(p)) { if (q >= n) break; if (!usados.has(c)) { poe(c); q++; } } }
    const resto = s.liga.map((_, i) => i).filter((i) => s.conf(i) === k.conf && !(s.pais(i) in k.v) && !usados.has(i)).map((i) => [i, s.forca(i) + Math.random() * 5]).sort((a, b) => b[1] - a[1]);
    for (const [c] of resto) poe(c);
    if (l.length < k.n) for (const p of Object.keys(k.v)) for (const c of ordemPais(p)) poe(c);
    if (l.length < k.n) continue;
    const cl = porForca(l);
    const plano = k.n === 36 ? [{ t: "suico", rod: 8 }, { t: "mata", pernas: 2, ate: 8, diretos: 8 }, { t: "mata", pernas: 2 }] : [{ t: "grupos", g: k.n / 4, turnos: 2, passam: 2 }, { t: "mata", pernas: 2 }];
    criar(s, id, k.nome, cl, plano, CONTINENTAL, { conf: k.conf, continental: true });
  }
  // Copa do Mundo de Clubes a cada quatro anos, em janeiro
  let mundial = new Set();
  if (s.ano % 4 === 1) {
    const l = []; for (const [c, n] of [["UEFA", 12], ["CONMEBOL", 6], ["CONCACAF", 5], ["AFC", 4], ["CAF", 4], ["OFC", 1]]) { const pp = {}; let q = 0; const camp = (s.historico || []).filter((h) => ["LIB", "UCL", "AFC", "CCC", "CAF"].includes(h.id) && s.conf(h.c) === c).map((h) => h.c); for (const x of [...new Set([...camp, ...porForca(s.liga.map((_, i) => i).filter((i) => s.conf(i) === c))])]) { if (q >= n) break; const lim = camp.includes(x) ? 9 : 2; if ((pp[s.pais(x)] || 0) >= lim) continue; pp[s.pais(x)] = (pp[s.pais(x)] || 0) + 1; l.push(x); q++; } }
    if (l.length === 32) { criar(s, "MUN", "Copa do Mundo de Clubes", porForca(l), [{ t: "grupos", g: 8, turnos: 1, passam: 2 }, { t: "mata", pernas: 1 }], JANEIRO, { continental: true }); mundial = new Set(l); }
  }
  // Estaduais, com os clubes que a base tem
  for (const [uf, nome] of Object.entries(ESTADUAL)) {
    const cl = porForca(s.liga.map((l, i) => (s.uf(i) === uf && !mundial.has(i) ? i : -1)).filter((i) => i >= 0)), n = cl.length; if (n < 2) continue;
    const plano = n === 2 ? [{ t: "mata", pernas: 2, finalDupla: true }] : n === 3 ? [{ t: "grupos", g: 1, turnos: 2 }] : n <= 6 ? [{ t: "grupos", g: 1, turnos: 1, passam: 4 }, { t: "mata", pernas: 1 }] : n <= 12 ? [{ t: "grupos", g: 2, turnos: 1, passam: 2 }, { t: "mata", pernas: 1 }] : [{ t: "grupos", g: 4, turnos: 1, passam: 2 }, { t: "mata", pernas: 1 }];
    criar(s, "UF-" + uf, "Campeonato " + nome, cl, plano, JANEIRO, { pais: "Brasil", uf });
  }
}
// Depois das finais: supercopas continentais e Intercontinental
function fimDeAno(s) {
  const camp = (id) => s.comps.find((c) => c.id === id)?.campeao;
  const par = (id, nome, a, b) => { if (a != null && b != null && a !== b) criar(s, id, nome, [a, b], [{ t: "mata", pernas: 1 }], [100], { continental: true }); };
  par("REC", "Recopa Sul-Americana", camp("LIB"), camp("SUL")); par("SUE", "Supercopa da UEFA", camp("UCL"), camp("UEL"));
  const ofc = s.liga.findIndex((_, i) => s.conf(i) === "OFC");
  const l = [camp("UCL"), camp("LIB"), camp("AFC"), camp("CCC"), camp("CAF"), ofc].filter((x) => x != null && x >= 0);
  if (l.length >= 4) criar(s, "INT", "Copa Intercontinental", l, [{ t: "mata", pernas: 1 }], [101, 102, 103], { continental: true });
}
module.exports = { DATAS, ACESSO, COPAS, TIME_B, VAGAS, montar, fimDeAno, andar, tabela, vencedor, precisaPenaltis, faseNome, embaralhar };
