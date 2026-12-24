// Regras do mundo aberto. Rodam iguais no servidor (online) e no navegador (sozinho).
import { BOMBAS, CARROS, CHEFE, COISAS, EQUIP, FOGO, LISTA_CARROS, LUGARES, MUN, NOME, OBRAS, PECAS, PERTO, RECEITAS, SLOTS, TETO, ZUMBIS, cabeDe, conta, kgDe, numEq, pesoDe } from './arsenal.js';
import { CHEFES, CIDADES, LARG_R, TAM, Terreno, cidadeEm, daDivisa, daEstrada, dado, doRio, especialEm, naAgua } from './sp.js';

export const VELA = { anda: 3.5, corre: 6.4, caido: 0.9, agua: 1.8, abaixa: 1.7 }, VIDA_MAX = 100, PEDE = 8;
export const VIVO = 0, CAIDO = 1, MORTO = 2;
const TETO_Z = 100, VE = 135; // zumbis ao mesmo tempo e até onde cada pessoa recebe notícia
const ar = v => Math.round(v * 100) / 100, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const giro = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
export const ehNoite = h => h >= 19 || h < 5.5;
export const tem = (p, id) => p.inv[id] || 0;
const existe = id => [COISAS, MUN, PECAS, BOMBAS, PERTO, FOGO, EQUIP].some(t => Object.hasOwn(t, id));

// Chuva: decidida pelo dia, então todo mundo vê a mesma coisa sem precisar avisar. De 0 a 1.
export function clima(dia, h) { if (dia < 2 && h < 12) return 0; let k = 0; for (const d of [dia - 1, dia]) { const s = dado(d, 91, 5); if (s > 0.46) continue; const i = 5 + dado(d, 92, 5) * 17, dura = 2 + dado(d, 93, 5) * 5, x = h + (d < dia ? 24 : 0) - i; if (x > 0 && x < dura) k = Math.max(k, Math.min(1, x * 2, (dura - x) * 2) * (0.45 + dado(d, 94, 5) * 0.55)); } return k; }
export const pesoP = p => pesoDe(p.inv), cabeP = p => cabeDe(p.eq);
// Quão rápido dá para andar com o que a pessoa tem
export const passoP = p => (p.perna ? 0.62 : 1) * (pesoDe(p.inv) > cabeDe(p.eq) + 0.01 ? 0.7 : 1);

// ---------- Movimento, igual para quem joga e para quem confere ----------
export function andaA(T, p, mx, mz, vel, dt) { const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; } if (naAgua(p.x, p.z)) vel = Math.min(vel, VELA.agua); const n = Math.max(1, Math.ceil(vel * dt / 0.3)); for (let i = 0; i < n; i++) { p.x += mx * vel * dt / n; p.z += mz * vel * dt / n; T.empurra(p, 0.35); } }
export const rodasDe = (c, y = c.yaw) => { const C = CARROS[LISTA_CARROS[c.tipo]], s = -Math.sin(y), k = -Math.cos(y), q = C.c / 2 - C.w / 2; return [[c.x + s * q, c.z + k * q], [c.x, c.z], [c.x - s * q, c.z - k * q]]; };
export const raioDe = c => CARROS[LISTA_CARROS[c.tipo]].w / 2;
// c: { tipo, x, z, yaw, v, gas }, e: { g: acelera -1..1, d: vira -1..1, f: freio }. Devolve a força da batida.
export function dirige(T, c, e, dt) {
  const C = CARROS[LISTA_CARROS[c.tipo]], fora = daEstrada(c.x, c.z) > 9 && !T.em(c.x, c.z).ruas, agua = naAgua(c.x, c.z), max = (c.gas > 0 ? C.vmax : 0) * (agua ? 0.1 : fora ? 0.62 : 1) * (c.vida < 60 ? 0.6 : 1); let bate = 0;
  if (e.f) c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), 24 * dt); else if (e.g > 0) { if (c.v < 0) c.v += 20 * dt * e.g; else if (c.v < max) c.v = Math.min(max, c.v + C.pot * e.g * (1 - c.v / (C.vmax * 1.25)) * dt); } else if (e.g < 0) { if (c.v > 0.5) c.v -= 19 * dt * -e.g; else if (max > 0) c.v = Math.max(-7, c.v + C.pot * 0.7 * e.g * dt); }
  c.v -= c.v * (0.16 + (c.v > max ? 1.5 : 0)) * dt; if (Math.abs(c.v) < 0.05 && !e.g) c.v = 0;
  const gira = C.curva * Math.min(1, Math.abs(c.v) / 5) / (1 + Math.abs(c.v) * 0.045); c.yaw -= e.d * gira * Math.sign(c.v || 1) * dt;
  const n = Math.max(1, Math.ceil(Math.abs(c.v) * dt / 0.45)), r = raioDe(c) + 0.06;
  for (let i = 0; i < n; i++) {
    const s = -Math.sin(c.yaw), k = -Math.cos(c.yaw), ax = c.x, az = c.z; c.x += s * c.v * dt / n; c.z += k * c.v * dt / n; let mx = 0, mz = 0;
    for (const [x, z] of rodasDe(c)) { const p = { x, z }; T.empurra(p, r); mx += p.x - x; mz += p.z - z; }
    if (mx || mz) { c.x += mx; c.z += mz; const l = Math.hypot(mx, mz), f = Math.max(0, -(mx * s + mz * k) / l * Math.sign(c.v)); if (f > 0.25) { bate = Math.max(bate, Math.abs(c.v) * f); c.v *= 1 - f * 0.85; if (Math.hypot(c.x - ax, c.z - az) > 1.5) { c.x = ax; c.z = az; c.v = 0; } } }
  }
  return bate;
}

// Dá para construir aqui? Devolve o motivo quando não dá. gente: tudo que ocupa lugar de pé
export function cabeA(T, gente, carros, t, x, z, r) {
  const O = OBRAS[t], w = r ? O.d : O.w, d = r ? O.w : O.d, muro = t === 'muralha' || t === 'portao', fx = muro && !r ? 0.3 : 0.12, fz = muro && r ? 0.3 : 0.12; if (daEstrada(x, z) < 0 || naAgua(x, z) || daDivisa(x, z) < 8) return 'Aqui não dá.'; let ruim = null; const c = { x0: x - w / 2 + fx, z0: z - d / 2 + fz, x1: x + w / 2 - fx, z1: z + d / 2 - fz }, bate = o => o.x1 > c.x0 && o.x0 < c.x1 && o.z1 > c.z0 && o.z0 < c.z1;
  T.cada(x, z, Math.max(w, d) / 2, o => { if (bate(o)) ruim = 'Tem alguma coisa no caminho.'; });
  for (let cx = Math.floor((x - 3) / TAM); cx <= Math.floor((x + 3) / TAM); cx++) for (let cz = Math.floor((z - 3) / TAM); cz <= Math.floor((z + 3) / TAM); cz++) { for (const o of T.porPedaco.get(cx * 1000 + cz) || []) if (bate(o.caixa)) ruim = 'Já tem uma obra aqui.'; for (const o of T.pedaco(cx, cz).portas) if (Math.hypot(o.x - x, o.z - z) < 1.6 + Math.max(w, d) / 2 - 1) ruim ??= 'Isso taparia a porta.'; }
  for (const p of gente) if (!p.fora && p.x > c.x0 - 0.3 && p.x < c.x1 + 0.3 && p.z > c.z0 - 0.3 && p.z < c.z1 + 0.3) ruim ??= 'Tem alguém no caminho.';
  for (const k of carros) if (Math.hypot(k.x - x, k.z - z) < 3) ruim ??= 'Tem um carro no caminho.'; return ruim;
}

const FORMA = { geladeira: 'Abrir geladeira', armario: 'Abrir armário', prateleira: 'Ver prateleira', caixote: 'Abrir caixote', lixeira: 'Revirar lixeira', bomba: 'Pegar gasolina', maca: 'Revistar maca', mesa: 'Abrir gaveta', cofre: 'Abrir cofre', palete: 'Abrir caixas', barraca: 'Revistar barraca', bancada: 'Revistar bancada', estante: 'Ver estante' };
const LUGAR = { geladeira: 'Geladeira', armario: 'Armário', prateleira: 'Prateleira', caixote: 'Caixote', lixeira: 'Lixeira', bomba: 'Bomba de gasolina', maca: 'Maca', mesa: 'Gaveta', cofre: 'Cofre', palete: 'Caixas', barraca: 'Barraca', bancada: 'Bancada', estante: 'Estante' };
// O que o botão "usar" faz aqui. E: { T, jog, carros, vazios, soltos }
export function acaoA(E, p) {
  if (p.estado !== VIVO) return null; const { T } = E; let m = null, nota = 9; const poe = (d, peso, a) => { const n = d + peso; if (n < nota) { nota = n; m = a; } };
  if (p.carro) return { k: 'sai', i: p.carro, t: 'Sair do carro', s: 0.15, pode: true };
  if (p.torre) return { k: 'desceT', i: p.torre, t: 'Descer da torre', s: 0.15, pode: true };
  for (const o of E.jog) if (o.id !== p.id && o.estado === CAIDO && !o.fora) { const d = dist(o, p); if (d < 2.1) poe(d, -5, { k: 'reviver', i: o.id, t: `Reanimar ${o.nome}`, s: 2.4, pode: true }); }
  for (const c of E.carros) {
    if (c.vida <= 0) continue; const C = CARROS[LISTA_CARROS[c.tipo]]; let d = 9; for (const [x, z] of rodasDe(c)) d = Math.min(d, Math.hypot(x - p.x, z - p.z) - C.w / 2); if (d > 1.5) continue; const n = C.nome.toLowerCase();
    { const r = C.c / 2 + 0.5, rx = c.x + Math.sin(c.yaw) * r, rz = c.z + Math.cos(c.yaw) * r, dm = Math.hypot(rx - p.x, rz - p.z); if (!c.tranca && Math.abs(c.v) < 0.5 && dm < 1.25 && c.tipo !== 3) { poe(dm, -1, { k: 'mala', i: c.id, t: 'Abrir porta-malas', s: 0.5, pode: true }); continue; } }
    if (c.tranca) { if (C.luxo) poe(d, 0, { k: 'tranca', i: c.id, t: `Abrir ${n}`, s: 1, pode: tem(p, 'cartao') > 0, falta: 'cartão de carro de luxo', com: 'cartao' }); else { const pe = p.perto === 'pe' || tem(p, 'pe'); poe(d, 0, { k: 'tranca', i: c.id, t: tem(p, 'gazua') ? `Abrir ${n} com gazua` : `Forçar ${n}`, s: tem(p, 'gazua') ? 3 : 1.5, pode: tem(p, 'gazua') > 0 || !!pe, falta: 'gazua ou pé de cabra', com: tem(p, 'gazua') ? 'gazua' : 'pe' }); } }
    else if (c.gas < 40 && tem(p, C.luxo ? 'bateria' : 'gasolina')) poe(d, 0, { k: 'abastece', i: c.id, t: C.luxo ? 'Trocar bateria' : 'Abastecer', s: 1.4, pode: true });
    else if (c.vida < C.vida * 0.45 && tem(p, 'sucata') >= 5) poe(d, 0, { k: 'conserta', i: c.id, t: 'Consertar carro', s: 1.8, pode: true });
    else if (c.banc.filter(Boolean).length < C.lug) poe(d, 0, { k: 'entra', i: c.id, t: c.banc[0] ? `Entrar no carro` : `Dirigir ${n}`, s: 0.25, pode: true });
  }
  for (let cx = Math.floor((p.x - 3) / TAM); cx <= Math.floor((p.x + 3) / TAM); cx++) for (let cz = Math.floor((p.z - 3) / TAM); cz <= Math.floor((p.z + 3) / TAM); cz++) {
    const q = T.pedaco(cx, cz);
    for (const o of q.portas) { if (T.quebradas.has(o.id)) continue; const d = Math.hypot(o.x - p.x, o.z - p.z); if (d > 1.9 + (o.w - 1.6) / 2) continue; const f = !T.abertas.has(o.id), tr = f && !E.destrancadas.has(o.id) ? o.tranca : 0; if (!tr) poe(d, f ? 0 : 1.4, { k: 'porta', i: o.id, t: f ? 'Abrir porta' : 'Fechar porta', s: 0.15, pode: true }); else { const gz = tem(p, 'gazua') >= tr, pe = p.perto === 'pe' || tem(p, 'pe'); poe(d, 0, { k: 'arromba', i: o.id, t: gz ? 'Abrir com gazua' : 'Arrombar porta', s: gz ? 2.2 * tr : 1.4 * tr, pode: gz || !!pe, falta: tr > 1 ? '2 gazuas ou pé de cabra' : 'gazua ou pé de cabra', com: gz ? 'gazua' : 'pe', tr }); } }
    for (const o of q.loot) { if (E.vazios.has(o.id)) continue; const d = Math.hypot(o.x - p.x, o.z - p.z); if (d < 2.1) poe(d, 0.1, { k: 'loot', i: o.id, t: FORMA[o.forma] || 'Procurar', s: o.tab === 'chefe' || o.tab === 'arsenal' ? 2.2 : 1.1, pode: true, x: o.x, z: o.z }); }
    for (const o of T.porPedaco.get(cx * 1000 + cz) || []) {
      const c = o.caixa, d = Math.hypot(p.x - Math.max(c.x0, Math.min(p.x, c.x1)), p.z - Math.max(c.z0, Math.min(p.z, c.z1))); if (d > 1.5) continue; const O = OBRAS[o.t], cheia = o.nivel ? O.vida2 : O.vida;
      if (o.vida < cheia * 0.95 && tem(p, 'madeira')) poe(d, 0.4, { k: 'repara', i: o.id, t: `Consertar ${O.nome.toLowerCase()}`, s: 0.6, pode: true });
      else if (O.abre) poe(d, 0.2, { k: 'portao', i: o.id, t: o.aberto ? 'Fechar portão' : 'Abrir portão', s: 0.15, pode: true }); else if (O.dorme) poe(d, 0.2, { k: 'dorme', i: o.id, t: 'Dormir', s: 0.6, pode: true }); else if (O.guarda) poe(d, 0.2, { k: 'bau', i: o.id, t: O.da ? `Ver ${O.nome.toLowerCase()}` : 'Abrir baú', s: 0.15, pode: true }); else if (O.sobeNela) poe(d, 0.2, { k: 'sobe', i: o.id, t: 'Subir na torre', s: 0.5, pode: true });
    }
  }
  for (const o of E.soltos) { const d = dist(o, p); if (d < 1.9) poe(d, -0.3, { k: 'solto', i: o.id, t: o.caixa ? 'Abrir caixa de suprimentos' : o.nome ? `Pegar as coisas de ${o.nome}` : 'Pegar', s: o.caixa ? 2 : 0.4, pode: true }); }
  if (!m && doRio(p.x, p.z) < LARG_R + 1.5 && (p.sede ?? 0) < 96) m = { k: 'rio', i: 0, t: 'Beber água do rio', s: 1.1, pode: true };
  return m;
}
// Arma longa que não está na mão vai nas costas
const costas = p => { for (const i of [1, 0]) if (i !== p.mao && p.armas[i] && FOGO[p.armas[i].id].l > 0.5) return p.armas[i].id; return 0; };
export const onde = p => { const c = cidadeEm(p.x, p.z); const e = especialEm(Math.floor(p.x / TAM), Math.floor(p.z / TAM)); return { cid: c?.c, esp: e }; };

// O que sai de cada lugar: [coisa, peso, mínimo, máximo]
const T9 = [['m9', 6, 8, 20], ['m38', 4, 5, 12], ['m12', 4, 3, 8], ['m556', 3, 10, 30], ['m762', 3, 8, 24]], ACHA = {
  cozinha: [['lata', 9, 1, 2], ['agua', 9, 1, 2], ['suco', 4, 1, 2], ['fruta', 3, 1, 3], ['faca', 4.5, 1, 1], ['cafe', 3, 1, 2], ['sucata', 2, 1, 2]],
  quarto: [['blusa', 2.6, 1, 1], ['moc1', 3, 1, 1], ['jaqueta', 1, 1, 1], ['calCargo', 0.9, 1, 1], ['botas', 0.8, 1, 1], ['tecido', 8, 1, 3], ['curativo', 4, 1, 2], ['pistola', 1.2, 1, 1], ['m9', 3, 6, 15], ['canivete', 3.4, 1, 1], ['mapa', 2, 1, 1], ['gazua', 2, 1, 2], ['taco', 1.5, 1, 1]], quartoBom: [['moc2', 1.2, 1, 1], ['jaqueta', 2, 1, 1], ['antibiotico', 1.5, 1, 1], ['pistola', 3, 1, 1], ['revolver', 3, 1, 1], ['m38', 5, 6, 12], ['m9', 5, 10, 20], ['doisCanos', 1.6, 1, 1], ['m12', 4, 4, 8], ['remedio', 3, 1, 1], ['cartao', 0.8, 1, 1], ['ponto', 1.5, 1, 1], ['mapa', 3, 1, 1]],
  sala: [['moc1', 0.9, 1, 1], ['blusa', 0.8, 1, 1], ['madeira', 7, 2, 4], ['tecido', 4, 1, 2], ['sucata', 4, 1, 3], ['taco', 2.6, 1, 1], ['salgado', 3, 1, 2], ['mapa', 1, 1, 1]], rua: [['sucata', 8, 1, 3], ['tecido', 3, 1, 2], ['salgado', 2, 1, 1], ['madeira', 3, 1, 2]],
  mercado: [['lata', 9, 2, 4], ['agua', 9, 2, 3], ['suco', 5, 1, 3], ['salgado', 5, 1, 3], ['fruta', 3, 1, 3]], bar: [['agua', 7, 1, 3], ['suco', 6, 1, 3], ['salgado', 7, 1, 3], ['cafe', 4, 1, 2], ['mapa', 1.6, 1, 1]], feira: [['fruta', 9, 2, 4], ['agua', 4, 1, 2], ['suco', 3, 1, 2], ['facao', 1, 1, 1]],
  farmacia: [['antibiotico', 5, 1, 2], ['tala', 3, 1, 1], ['curativo', 9, 2, 3], ['remedio', 4, 1, 1], ['agua', 3, 1, 2]], saude: [['antibiotico', 4, 1, 1], ['tala', 4, 1, 2], ['curativo', 9, 1, 3], ['remedio', 6, 1, 1], ['tecido', 4, 1, 2]], roupa: [['blusa', 5, 1, 1], ['jaqueta', 3.4, 1, 1], ['calCargo', 4, 1, 1], ['botas', 3, 1, 1], ['moc1', 3, 1, 1], ['moc2', 1.6, 1, 1], ['tecido', 10, 2, 5], ['taco', 0.6, 1, 1]],
  ferragem: [['capObra', 3, 1, 1], ['colObra', 3, 1, 1], ['botas', 2, 1, 1], ['sucata', 8, 3, 6], ['gazua', 6, 2, 4], ['pe', 3, 1, 1], ['martelo', 3, 1, 1], ['machado', 1.8, 1, 1], ['marreta', 1.2, 1, 1], ['madeira', 5, 3, 6], ['gasolina', 1.5, 1, 1]], oficina: [['capMoto', 1.8, 1, 1], ['colObra', 1.2, 1, 1], ['sucata', 9, 3, 6], ['gasolina', 5, 1, 2], ['bateria', 2, 1, 1], ['pe', 3, 1, 1], ['gazua', 3, 1, 3], ['marreta', 1, 1, 1], ['penteG', 1, 1, 1]],
  caca: [['moc3', 2, 1, 1], ['jaqMilitar', 1.3, 1, 1], ['calCargo', 2, 1, 1], ['botas', 2, 1, 1], ['m12', 5, 5, 12], ['m38', 5, 8, 16], ['flecha', 4, 4, 8], ['besta', 1.6, 1, 1], ['escopeta', 1.6, 1, 1], ['carabina', 1.8, 1, 1], ['facaCaca', 3, 1, 1], ['facao', 2.5, 1, 1], ['luneta3', 1.4, 1, 1], ['ponto', 1.4, 1, 1], ['barulho', 1.5, 1, 2], ['mapa', 1.5, 1, 1]],
  escola: [['moc1', 5, 1, 1], ['moc2', 2, 1, 1], ['tecido', 4, 1, 2], ['mapa', 5, 1, 1], ['salgado', 5, 1, 2], ['agua', 4, 1, 2], ['sucata', 3, 1, 2]], escritorio: [['mapa', 5, 1, 1], ['cafe', 4, 1, 2], ['cartao', 1.2, 1, 1], ['pistola', 1.4, 1, 1], ['m9', 4, 8, 18], ['gazua', 3, 1, 2]],
  acampa: [['moc3', 2, 1, 1], ['moc2', 2, 1, 1], ['jaqueta', 1.5, 1, 1], ['botas', 1.5, 1, 1], ['lata', 6, 1, 3], ['madeira', 5, 3, 6], ['m12', 3, 3, 8], ['facao', 2, 1, 1], ['machado', 1.6, 1, 1], ['gasolina', 2, 1, 1], ['mapa', 3, 1, 1], ['molotov', 1.6, 1, 2], ['curativo', 3, 1, 2]], fazenda: [['botas', 2, 1, 1], ['moc2', 0.8, 1, 1], ['capObra', 0.8, 1, 1], ['madeira', 8, 4, 8], ['sucata', 5, 2, 4], ['machado', 2.5, 1, 1], ['facao', 2.5, 1, 1], ['gasolina', 4, 1, 1], ['doisCanos', 1.4, 1, 1], ['m12', 4, 4, 8]],
  galpao: [['capObra', 2.4, 1, 1], ['colObra', 2.4, 1, 1], ['moc2', 0.8, 1, 1], ['madeira', 8, 4, 8], ['sucata', 8, 3, 7], ['gasolina', 3, 1, 1], ['bateria', 1.2, 1, 1], ['pe', 2, 1, 1], ['marreta', 1, 1, 1], ['lata', 4, 2, 4]], bomba: [['gasolina', 10, 1, 2]],
  rico: [['jaqueta', 1.5, 1, 1], ['moc3', 1.2, 1, 1], ['capMoto', 1.2, 1, 1], ['cartao', 5, 1, 1], ['revolver', 2, 1, 1], ['m38', 3, 8, 16], ['katana', 1.3, 1, 1], ['remedio', 3, 1, 1], ['luneta6', 0.8, 1, 1], ['silenciador', 1, 1, 1], ['bateria', 3, 1, 1], ['mapa', 2, 1, 1]],
  arsenal: [['colPolicia', 4.4, 1, 1], ['capTatico', 1.4, 1, 1], ['botas', 1, 1, 1], ['pistola', 4, 1, 1], ['sub', 2.6, 1, 1], ['escopeta', 3, 1, 1], ['fuzil556', 1.8, 1, 1], ['metralha', 2, 1, 1], ['ponto', 2.5, 1, 1], ['holo', 2, 1, 1], ['vertical', 2.2, 1, 1], ['angular', 1.8, 1, 1], ['silenciador', 1.6, 1, 1], ['rapido', 1.8, 1, 1], ['penteG', 2, 1, 1], ['granada', 2, 1, 2]], municao: [...T9, ['granada', 1.5, 1, 2]],
  militar: [['moc4', 2.6, 1, 1], ['colTatico', 2.6, 1, 1], ['capTatico', 3, 1, 1], ['jaqMilitar', 2.6, 1, 1], ['calTatica', 2.8, 1, 1], ['botas', 2, 1, 1], ['fuzil556', 4, 1, 1], ['fuzil762', 3.4, 1, 1], ['precisao', 1.6, 1, 1], ['pesada', 1.1, 1, 1], ['luneta3', 2, 1, 1], ['luneta6', 1.4, 1, 1], ['noturna', 1.6, 1, 1], ['silenciador', 2, 1, 1], ['estendido', 2.2, 1, 1], ['compensador', 2.2, 1, 1], ['bipe', 1.8, 1, 1], ['vertical', 2, 1, 1], ['tambor', 1.6, 1, 1], ['granada', 3, 1, 3], ['adesiva', 1.6, 1, 1], ['mina', 1.6, 1, 2]],
  mala: [['sucata', 6, 1, 3], ['gasolina', 3, 1, 1], ['agua', 3, 1, 1], ['pe', 1.6, 1, 1], ['capMoto', 1.6, 1, 1], ['blusa', 1.6, 1, 1], ['moc1', 1.4, 1, 1], ['tecido', 3, 1, 2], ['mapa', 1.5, 1, 1], ['taco', 1, 1, 1], ['curativo', 2, 1, 1], ['salgado', 3, 1, 2]],
  chefe: [['moc4', 3, 1, 1], ['colTatico', 3, 1, 1], ['capTatico', 3, 1, 1], ['fuzil762', 3, 1, 1], ['precisao', 3, 1, 1], ['pesada', 3, 1, 1], ['katana', 2, 1, 1], ['adesiva', 3, 1, 2], ['tambor', 3, 1, 1], ['luneta6', 3, 1, 1], ['silenciador', 3, 1, 1], ['noturna', 2, 1, 1], ['cartao', 3, 1, 1]],
};
const QUANTOS = { chefe: 7, arsenal: 2, militar: 2, municao: 2, quartoBom: 2, rico: 2, mercado: 2, farmacia: 2, caca: 2 };
// Chance de ainda ter alguma coisa em cada móvel. Muita casa já foi revirada por outra pessoa.
const TEM = { chefe: 1, arsenal: 0.72, militar: 0.72, municao: 0.68, bomba: 0.6, caca: 0.6, farmacia: 0.58, saude: 0.55, mercado: 0.55, roupa: 0.6, ferragem: 0.58, oficina: 0.55, rico: 0.7, quartoBom: 0.62, escola: 0.5, acampa: 0.65, fazenda: 0.55, galpao: 0.5, cozinha: 0.52, quarto: 0.5, sala: 0.42, rua: 0.32 };
export const saqueada = (m, o) => { const i = m.predios.findIndex(b => o.x > b.x0 - 1 && o.x < b.x1 + 1 && o.z > b.z0 - 1 && o.z < b.z1 + 1); return i >= 0 && !m.predios[i].nome && dado(m.id, i, 63) < 0.42; };

// Equipamento de um mundo guardado. Quem vem da versão antiga, em que não existia peso, ganha mochila para não perder nada.
function vestido(f, v) { const eq = { cab: null, col: null, jaq: null, cal: null, bot: null, moc: null }, uso = {}; for (const s in eq) { const e = f.eq?.[s]; if (e && Object.hasOwn(EQUIP, e.id) && EQUIP[e.id].slot === s) eq[s] = { id: e.id, v: Number.isFinite(e.v) ? Math.max(1, Math.min(EQUIP[e.id].dura || 1, e.v)) : EQUIP[e.id].dura || 0 }; } if (!(v >= 2) && !f.eq) eq.moc = { id: 'moc4', v: 0 }; for (const [k, q] of Object.entries(f.uso || {}).slice(0, 30)) if (Object.hasOwn(EQUIP, k) && Number.isFinite(q)) uso[k] = Math.max(1, Math.min(EQUIP[k].dura || 1, q)); return { eq, uso, corte: f.corte > 0 ? 20 : 0, perna: f.perna ? 1 : 0, febre: f.febre ? 1 : 0 }; }

export class Aberto {
  constructor({ fogoAmigo = false, aliados = true, sorte = Math.random, save = null } = {}) {
    Object.assign(this, { fogoAmigo, aliadosJa: aliados, sorte, t: 0, hora: 7.5, dia: 1, prox: 1, relogio: 0, fim: false });
    this.T = new Terreno(420); this.jog = new Map(); this.zumbis = []; this.carros = new Map(); this.vazios = new Map(); this.destrancadas = new Set(); this.soltos = []; this.bombas = []; this.fogos = []; this.recados = new Map(); this.ativos = new Set(); this.limpos = new Map(); this.levados = new Set(); this.obraN = 1; this.pedidos = []; this.dentro = new Map(); this.proxCaixa = 14.5;
    this.chefes = CHEFES.map(c => ({ vivo: true, vida: 1, volta: 0, z: null })); this.antigos = {}; this.hordas = 0; const bons = CIDADES.filter(c => ['Jundiaí', 'Taubaté', 'Piracicaba', 'Sorocaba'].includes(c.nome)); this.berco = bons[Math.floor(sorte() * bons.length)].i;
    if (save) this.carrega(save);
  }
  // ---------- Recados: cada pessoa só recebe o que acontece perto dela ----------
  fala(p, ...e) { const r = this.recados.get(p.id); if (r) r.push(e); }
  todos(...e) { for (const p of this.jog.values()) this.fala(p, ...e); }
  perto(x, z, ...e) { for (const p of this.jog.values()) if (Math.hypot(p.x - x, p.z - z) < VE) this.fala(p, ...e); }
  gente() { return [...this.jog.values()].filter(p => !p.fora); }
  amigos(a, b) { return a === b || a.aliados.has(b.id); }
  cabem(p, id, q) { const l = cabeP(p) - pesoP(p) + 0.001; return Math.max(0, Math.min(q, TETO(id) - tem(p, id), Math.floor(l / kgDe(id)))); }
  da(p, id, q = 1) { const n = this.cabem(p, id, q); if (n) { p.inv[id] = tem(p, id) + n; p.v++; } return q - n; }
  tira(p, id, q = 1) { if (tem(p, id) < q) return false; p.inv[id] -= q; if (!p.inv[id]) delete p.inv[id]; p.v++; return true; }

  entra(id, nome, cor) {
    const velho = this.antigos[nome.toLowerCase()], b = CIDADES[this.berco], cx = Math.floor(b.x / TAM), cz = Math.floor(b.z / TAM), n = this.jog.size;
    const p = { id, nome, cor, x: cx * TAM + 3.5 + (n % 2) * 3, z: cz * TAM + 26 + Math.floor(n / 2) * 2.5, yaw: 0, vida: 100, fome: 72, sede: 68, sono: 95, estado: VIVO, inv: { agua: 1, curativo: 1 }, eq: { cab: null, col: null, jaq: null, cal: null, bot: null, moc: null }, uso: {}, corte: 0, perna: 0, febre: 0, frio: 0, armas: [null, null], perto: 'maos', mao: 2, bomba: null, carro: null, banco: 0, aliados: new Set(), mapas: [], cama: null, usa: false, atira: false, corre: false, prog: 0, chave: '', recarga: 0, rec: 0, sangra: 0, credito: 1, fora: false, v: 1, dorme: false, vistos: new Set(), folego: 1, abates: 0, chefes: 0, reviveu: 0, caiu: 0, km: 0, pedindo: null, andou: 0, protegido: 0 };
    if (velho) { for (const k of ['x', 'z', 'vida', 'fome', 'sede', 'sono', 'inv', 'eq', 'uso', 'corte', 'perna', 'febre', 'armas', 'perto', 'bomba', 'mapas', 'cama', 'abates', 'chefes', 'reviveu', 'caiu', 'km']) if (velho[k] !== undefined) p[k] = structuredClone(velho[k]); p.vida = Math.max(30, p.vida); delete this.antigos[nome.toLowerCase()]; }
    const q = { x: p.x, z: p.z }; this.T.empurra(q, 0.4); p.x = q.x; p.z = q.z; p.aparelho = { x: p.x, z: p.z };
    if (this.aliadosJa) for (const o of this.jog.values()) { o.aliados.add(id); p.aliados.add(o.id); o.v++; }
    this.jog.set(id, p); this.recados.set(id, []); return p;
  }
  sai(id) { const p = this.jog.get(id); if (!p) return; if (p.torre) this.desceTorre(p); this.desce(p); this.antigos[p.nome.toLowerCase()] = this.ficha(p); this.jog.delete(id); this.recados.delete(id); for (const o of this.jog.values()) if (o.aliados.delete(id)) o.v++; }
  cai(id) { const p = this.jog.get(id); if (p) { p.fora = true; if (p.carro && !p.banco) { const c = this.carros.get(p.carro); if (c) c.v = 0; } } }
  volta(id) { const p = this.jog.get(id); if (p) { p.fora = false; p.vistos.clear(); p.verC = null; p.v++; } }

  // ---------- O que chega dos aparelhos ----------
  entrada(id, d) {
    const p = this.jog.get(id); if (!p || !Array.isArray(d)) return; const n = v => typeof v === 'number' && Number.isFinite(v) ? v : 0, fl = n(d[4]);
    p.usa = !!(fl & 1); p.atira = !!(fl & 2) && !p.dorme; p.corre = !!(fl & 4); p.mira = !!(fl & 16); p.agacha = !!(fl & 32) && !p.carro && !p.dorme; p.lanterna = !!(fl & 64); p.pitch = Math.max(-60, Math.min(60, n(d[9]) | 0)); if (fl & 8) this.pedeRecarga(p); p.alvo = n(d[5]); const mao = n(d[6]) | 0; if (mao >= 0 && mao < 4 && mao !== p.mao && (mao < 2 ? p.armas[mao] : mao === 2 || p.bomba)) { p.mao = mao; p.rec = 0; p.v++; }
    if (p.estado === MORTO) return; const x = n(d[1]) / 100, z = n(d[2]) / 100, yaw = n(d[3]) / 100;
    if (d[0] === 1) { // dirigindo
      const c = this.carros.get(p.carro); if (!c || p.banco) return; const k = Math.hypot(x - c.x, z - c.z), C = CARROS[LISTA_CARROS[c.tipo]], pode = p.credito * C.vmax * 1.35 + 0.6; if (k > pode + 3) { this.fala(p, 'lugar', ar(c.x), ar(c.z), ar(c.yaw)); return; } p.credito = Math.max(0, p.credito - k / (C.vmax * 1.35));
      const q = { x, z }; this.T.empurra(q, raioDe(c) * 0.8); c.x = q.x; c.z = q.z; c.yaw = yaw; c.v = Math.max(-9, Math.min(C.vmax * 1.05, n(d[7]) / 100)); c.anda = Math.abs(c.v) > 1; c.mexido = true; p.km += k / 1000; if (k > 0.05) c.gas = Math.max(0, c.gas - k * C.gasta / 10); if (n(d[8]) > 5) this.bateCarro(c, n(d[8])); return;
    }
    p.yaw = yaw; if (p.torre || p.carro || p.dorme && Math.hypot(x - p.x, z - p.z) < 0.3) return; if (p.dorme) this.acordaP(p);
    const v = p.estado === CAIDO ? VELA.caido : p.agacha ? VELA.anda : VELA.corre * passoP(p), dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz); if (!l) return; if (l > 12) { this.fala(p, 'lugar', ar(p.x), ar(p.z), ar(p.yaw)); return; }
    const pode = Math.min(l, p.credito * v * 1.3 + 0.08); p.credito = Math.max(0, p.credito - l / (v * 1.3)); const k = Math.ceil(pode / 0.3); for (let i = 0; i < k; i++) { p.x += dx / l * pode / k; p.z += dz / l * pode / k; this.T.empurra(p, 0.34); } p.andou = this.t; p.km += pode / 1000;
  }
  pedeRecarga(p) { const a = p.armas[p.mao]; if (!a || p.mao > 1 || p.rec > 0) return; const f = conta(a.id, a.pecas), m = tem(p, f.mun); if (a.pente >= f.pente || !m) return; p.rec = f.rec; p.v++; this.perto(p.x, p.z, 'recarga', p.id, ar(f.rec)); }

  // Pedidos de menu: mochila, construir, aliança. Devolve um texto quando não deu.
  comando(id, d) {
    const p = this.jog.get(id); if (!p || !d || typeof d.k !== 'string') return; const i = typeof d.i === 'string' && (existe(d.i) || this.jog.has(d.i) || Object.hasOwn(LUGARES, d.i)) ? d.i : '', vivo = p.estado === VIVO;
    if (d.k === 'alianca') { const o = this.jog.get(i); if (!o || o === p) return; if (p.aliados.has(i)) return; if (o.pedindo === p.id) return this.comando(id, { k: 'aceita', i }); p.pedindo = i; this.fala(o, 'pedido', p.id); return `Pedido enviado para ${o.nome}.`; }
    if (d.k === 'aceita') { const o = this.jog.get(i); if (!o || o.pedindo !== p.id) return; o.pedindo = null; o.aliados.add(p.id); p.aliados.add(o.id); o.v++; p.v++; this.todos('alianca', p.id, o.id, 1); return; }
    if (d.k === 'recusa') { const o = this.jog.get(i); if (o?.pedindo === p.id) { o.pedindo = null; this.fala(o, 'recusou', p.id); } return; }
    if (d.k === 'rompe') { const o = this.jog.get(i); if (o && p.aliados.delete(i)) { o.aliados.delete(p.id); o.v++; p.v++; this.todos('alianca', p.id, o.id, 0); } return; }
    if (!vivo) return;
    if (d.k === 'usa') return this.usaCoisa(p, i);
    if (d.k === 'solta') { const q = Math.min(tem(p, i), Math.max(1, d.q | 0)); if (!q) return; this.tira(p, i, q); this.solta(p.x - Math.sin(p.yaw), p.z - Math.cos(p.yaw), { [i]: q }); return; }
    if (d.k === 'peca') { const a = p.armas[d.s === 1 ? 1 : 0], o = PECAS[i]; if (!a || !o || !tem(p, i)) return; if (!FOGO[a.id].cabe.includes(o.lugar)) return `${o.nome} não cabe nesta arma.`; const antes = a.pecas[o.lugar]; this.tira(p, i); a.pecas[o.lugar] = i; if (antes) this.guarda(p, antes); this.sobra(p, a); p.v++; this.fala(p, 'som', 'prega'); return; }
    if (d.k === 'tirapeca') { const a = p.armas[d.s === 1 ? 1 : 0], q = a?.pecas[i]; if (!q) return; delete a.pecas[i]; this.guarda(p, q); this.sobra(p, a); p.v++; return; }
    if (d.k === 'guardaarma') { const s = d.s === 1 ? 1 : 0, a = p.armas[s]; if (!a) return; this.desmonta(p, a); p.armas[s] = null; if (p.mao === s) p.mao = 2; p.v++; return; }
    if (d.k === 'faz') { const r = RECEITAS[d.n | 0]; if (!r) return; if (r.onde && !this.pertoDe(p, r.onde)) return `Chegue perto de uma ${r.onde}.`; for (const [c, q] of Object.entries(r.custa)) if (tem(p, c) < q) return `Falta ${NOME(c).toLowerCase()}.`; for (const [c, q] of Object.entries(r.custa)) this.tira(p, c, q); if (PERTO[r.faz] || EQUIP[r.faz]) { if (this.pega(p, r.faz, 1)) this.solta(p.x, p.z, { [r.faz]: 1 }); } else { const s = this.da(p, r.faz, r.quanto); if (s) this.solta(p.x, p.z, { [r.faz]: s }); } this.fala(p, 'som', 'prega'); this.ruido(p.x, p.z, 10); return; }
    if (d.k === 'obra') return this.constroi(p, d);
    if (d.k === 'melhora') { const o = this.T.obras.get(d.n | 0), O = o && OBRAS[o.t]; if (!o || !O.sobe || o.nivel || dist(o, p) > 5) return; for (const [c, q] of Object.entries(O.sobe)) if (tem(p, c) < q) return `Falta ${NOME(c).toLowerCase()} (${q}).`; for (const [c, q] of Object.entries(O.sobe)) this.tira(p, c, q); o.nivel = 1; o.vida = O.vida2; this.perto(o.x, o.z, 'obra', this.verObra(o)); this.fala(p, 'som', 'prega'); return; }
    if (d.k === 'desfaz') { const o = this.T.obras.get(d.n | 0); if (!o || dist(o, p) > 5) return; const dono = this.jog.get(o.dono); if (o.dono !== p.id && !(dono && this.amigos(dono, p)) && o.nomeDono !== p.nome) return 'Essa obra não é sua.'; const c = Object.entries(OBRAS[o.t].custa).map(([k, q]) => [k, Math.floor(q / 2)]).filter(x => x[1]); for (const [k, q] of c) this.guarda(p, k, q); this.quebraObra(o, true); return; }
    if (d.k === 'bau') { const L = this.lugar(p, d.b); if (!L) return; const q = Math.max(1, d.q | 0); if (d.poe) { if (!L.poe) return; const n = Math.min(q, tem(p, i), Math.floor((L.cabe - pesoDe(L.tem) + 0.001) / kgDe(i))); if (n <= 0) return tem(p, i) ? 'Não cabe mais nada aqui.' : undefined; if (Object.keys(L.tem).length < 30 || L.tem[i]) { this.tira(p, i, n); L.tem[i] = (L.tem[i] || 0) + n; } } else { const n = Math.min(q, L.tem[i] || 0); if (!n) return; const s = this.pega(p, i, n); if (s === n) { this.contaBau(p, d.b); return this.naoCabe(p, i); } if (s) L.tem[i] = s; else delete L.tem[i]; } this.fala(p, 'som', 'pega'); this.contaBau(p, d.b); return; }
    if (d.k === 'tudo') { const L = this.lugar(p, d.b); if (!L) return; let ruim = ''; for (const [k, q] of this.ordem(L.tem)) { const s = this.pega(p, k, q); if (s) { L.tem[k] = s; ruim ||= k; } else delete L.tem[k]; } this.fala(p, 'som', 'pega'); this.contaBau(p, d.b); return ruim ? this.naoCabe(p, ruim) : undefined; }
    if (d.k === 'despe') { const s = Object.hasOwn(SLOTS, d.s) ? d.s : '', e = p.eq[s]; if (!e) return; const E = EQUIP[e.id], novo = cabeP(p) - (E.cabe || 0); if (d.larga ? pesoP(p) > novo + 0.001 : pesoP(p) + E.kg > novo + 0.001) return E.cabe ? `Esvazie ${s === 'moc' ? 'a mochila' : 'os bolsos'} primeiro: sem isso só dá para levar ${novo} kg.` : 'Não cabe na mochila. Você pode largar no chão.'; p.eq[s] = null; if (E.dura) p.uso[e.id] = Math.round(e.v); if (d.larga) this.solta(p.x - Math.sin(p.yaw), p.z - Math.cos(p.yaw), { [e.id]: 1 }); else p.inv[e.id] = tem(p, e.id) + 1; p.v++; this.fala(p, 'som', 'prega'); return; }
    if (d.k === 'conserta') { const e = Object.hasOwn(SLOTS, d.s) ? p.eq[d.s] : null; if (!e) return; const E = EQUIP[e.id], [c, q] = d.s === 'cab' || d.s === 'col' ? ['sucata', 3] : ['tecido', 2]; if (!E.dura || e.v >= E.dura) return 'Isso está inteiro.'; if (!this.tira(p, c, q)) return `Falta ${NOME(c).toLowerCase()} (${q}).`; e.v = Math.min(E.dura, e.v + E.dura * 0.5); p.v++; this.fala(p, 'som', 'prega'); return; }
    if (d.k === 'marca') { p.marca = Number.isFinite(d.x) && Number.isFinite(d.z) ? { x: Math.round(d.x), z: Math.round(d.z) } : null; for (const o of this.jog.values()) if (this.amigos(o, p)) this.fala(o, 'marca', p.id, p.marca); return; }
  }
  pertoDe(p, t) { const cx = Math.floor(p.x / TAM), cz = Math.floor(p.z / TAM); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const o of this.T.porPedaco.get((cx + a) * 1000 + cz + b) || []) if (o.t === t && dist(o, p) < 3.5) return o; return null; }
  guarda(p, id, q = 1) { const s = this.da(p, id, q); if (s) { this.solta(p.x - Math.sin(p.yaw) * 0.8, p.z - Math.cos(p.yaw) * 0.8, { [id]: s }); this.fala(p, 'nao', `${NOME(id)}: não coube e ficou no chão.`); } }
  sobra(p, a) { const f = conta(a.id, a.pecas); if (a.pente > f.pente) { this.guarda(p, f.mun, a.pente - f.pente); a.pente = f.pente; } }
  desmonta(p, a) { for (const q of Object.values(a.pecas)) this.guarda(p, q); if (a.pente) this.guarda(p, FOGO[a.id].mun, a.pente); this.guarda(p, a.id); }
  naoCabe(p, i) { return tem(p, i) >= TETO(i) ? `Você já tem ${NOME(i).toLowerCase()} demais.` : `Não cabe: você leva ${pesoP(p).toFixed(1).replace('.', ',')} de ${cabeP(p)} kg.${p.eq.moc ? '' : ' Procure uma mochila.'}`; }
  // O que vale mais vem primeiro: mochila, roupa, arma, remédio, comida
  ordem(o) { const n = k => EQUIP[k] ? (EQUIP[k].slot === 'moc' ? 0 : 1) : FOGO[k] ? 2 : PERTO[k] ? 3 : ['curativo', 'remedio', 'antibiotico', 'tala'].includes(k) ? 4 : MUN[k] ? 5 : BOMBAS[k] || PECAS[k] ? 6 : COISAS[k]?.[2] ? 7 : 8; return Object.entries(o).sort((a, b) => n(a[0]) - n(b[0])); }
  // Pega uma coisa: veste ou põe na mão se for melhor do que a que tem; o resto vai para a mochila. Devolve quantas sobraram.
  pega(p, id, q) {
    if (EQUIP[id]) { const E = EQUIP[id], a = p.eq[E.slot], A = a && EQUIP[a.id]; if (!a || A.n < E.n && (!A.kg || pesoP(p) + A.kg <= cabeP(p) - (A.cabe || 0) + (E.cabe || 0) + 0.001)) { p.eq[E.slot] = { id, v: p.uso[id] ?? E.dura ?? 0 }; delete p.uso[id]; p.v++; this.fala(p, 'vestiu', id); if (a) { if (A.dura) p.uso[a.id] = Math.round(a.v); if (this.da(p, a.id)) this.solta(p.x, p.z, { [a.id]: 1 }); } return q > 1 ? this.da(p, id, q - 1) : 0; } return this.da(p, id, q); }
    if (FOGO[id]) { const s = p.armas[0] ? p.armas[1] ? -1 : 1 : 0; if (s < 0) return this.da(p, id, q); p.armas[s] = { id, pente: 0, pecas: {} }; if (p.mao > 1) p.mao = s; p.v++; return q > 1 ? this.da(p, id, q - 1) : 0; }
    if (PERTO[id]) { if (p.perto === id) return this.da(p, id, q); if (PERTO[id].dano > PERTO[p.perto].dano) { const v = p.perto; p.perto = id; p.v++; if (v !== 'maos' && this.da(p, v)) this.solta(p.x, p.z, { [v]: 1 }); return q > 1 ? this.da(p, id, q - 1) : 0; } return this.da(p, id, q); }
    if (BOMBAS[id] && !p.bomba) { const s = this.da(p, id, q); if (s < q) { p.bomba = id; p.v++; } return s; } return this.da(p, id, q);
  }
  // Baú (o), móvel (l), porta-malas (c) ou coisas no chão (s): todos abrem do mesmo jeito
  lugar(p, b) {
    if (typeof b !== 'string') return null; const n = +b.slice(1), perto = (x, z, d = 4) => Math.hypot(x - p.x, z - p.z) < d;
    if (b[0] === 'o') { const o = this.T.obras.get(n); return o?.tem && perto(o.x, o.z) ? { tem: o.tem, cabe: OBRAS[o.t].da ? 0 : 160, poe: !OBRAS[o.t].da, nome: OBRAS[o.t].nome } : null; }
    if (b[0] === 'l') { const o = this.dentro.get(n); return o && perto(o.x, o.z) ? { tem: o.tem, cabe: 0, poe: false, nome: o.nome } : null; }
    if (b[0] === 'c') { const c = this.carros.get(n); return c?.mala && !c.morto && perto(c.x, c.z, 5.5) ? { tem: c.mala, cabe: CARROS[LISTA_CARROS[c.tipo]].mala, poe: true, nome: 'Porta-malas' } : null; }
    if (b[0] === 's') { const o = this.soltos.find(o => o.id === n); return o && perto(o.x, o.z) ? { tem: o.coisas, cabe: 0, poe: false, nome: o.caixa ? 'Caixa de suprimentos' : o.nome ? `Coisas de ${o.nome}` : 'No chão' } : null; } return null;
  }
  contaBau(p, b, abre = 0) {
    const L = this.lugar(p, b), n = +b.slice(1), vazio = L && !Object.keys(L.tem).length; if (!L) return this.fala(p, 'bau', b, null); if (vazio && b[0] === 'l') { this.dentro.delete(n); this.vazios.set(n, this.t); this.perto(p.x, p.z, 'vazio', n); } if (vazio && b[0] === 's') { const i = this.soltos.findIndex(o => o.id === n); if (i >= 0) this.soltos.splice(i, 1); }
    if (b[0] === 'c') { const c = this.carros.get(n); c.mexido = true; this.levados.add(n); } this.fala(p, 'bau', b, vazio && !L.poe ? null : L.tem, abre, L.nome, L.poe ? L.cabe : 0);
  }
  usaCoisa(p, i) {
    if (!tem(p, i)) return;
    if (EQUIP[i]) { const E = EQUIP[i], a = p.eq[E.slot], A = a && EQUIP[a.id]; if (a && pesoP(p) - E.kg + A.kg > cabeP(p) - (A.cabe || 0) + (E.cabe || 0) + 0.001) return 'Trocar por essa não dá: suas coisas não cabem nela.'; this.tira(p, i); p.eq[E.slot] = { id: i, v: p.uso[i] ?? E.dura ?? 0 }; delete p.uso[i]; if (a) { if (A.dura) p.uso[a.id] = Math.round(a.v); p.inv[a.id] = tem(p, a.id) + 1; } p.v++; this.fala(p, 'som', 'prega'); return; }
    if (i === 'tala') { if (!p.perna) return 'Sua perna está boa.'; this.tira(p, i); p.perna = 0; p.v++; this.fala(p, 'som', 'levanta'); return; }
    if (i === 'antibiotico') { if (!p.febre) return 'Você não está com infecção.'; this.tira(p, i); p.febre = 0; p.v++; this.fala(p, 'som', 'levanta'); return; }
    if (FOGO[i]) { const s = !p.armas[0] ? 0 : !p.armas[1] ? 1 : p.mao < 2 ? p.mao : 0; this.tira(p, i); if (p.armas[s]) this.desmonta(p, p.armas[s]); p.armas[s] = { id: i, pente: 0, pecas: {} }; p.mao = s; p.v++; this.fala(p, 'som', 'prega'); return; }
    if (PERTO[i]) { this.tira(p, i); const v = p.perto; p.perto = i; if (v !== 'maos') this.guarda(p, v); p.mao = 2; p.v++; return; }
    if (BOMBAS[i]) { p.bomba = i; p.mao = 3; p.v++; return; }
    if (i === 'mapa') { const falta = CIDADES.map(c => ({ c, d: dist(c, p) })).filter(o => !p.mapas.includes(o.c.i)).sort((a, b) => a.d - b.d)[0]; if (!falta) return 'Você já conhece o estado inteiro.'; this.tira(p, 'mapa'); p.mapas.push(falta.c.i); const f = CHEFES.filter(c => dist(c, falta.c) < 900); p.v++; this.fala(p, 'mapa', falta.c.i, f.length ? f[0].i : -1); return; }
    const f = COISAS[i]?.[2]; if (!f) return 'Isso é usado sozinho na hora certa.'; if (f.vida && p.vida >= 100 && !f.fome && !p.corte) return 'Você já está com a vida cheia.'; if (f.vida && !f.fome) p.corte = 0; if (i === 'remedio') { p.febre = 0; p.perna = 0; }
    this.tira(p, i); for (const [k, q] of Object.entries(f)) p[k] = Math.max(0, Math.min(100, p[k] + q)); p.v++; this.fala(p, 'som', f.vida ? 'levanta' : 'pega'); this.fala(p, 'usou', i);
  }
  solta(x, z, coisas, nome = '') { const q = { x, z }; this.T.empurra(q, 0.3); const o = { id: this.prox++, x: ar(q.x), z: ar(q.z), coisas, nome, t: this.t }; this.soltos.push(o); if (this.soltos.length > 60) this.soltos.shift(); return o; }

  // ---------- Construir ----------
  constroi(p, d) {
    const O = Object.hasOwn(OBRAS, d.t) ? OBRAS[d.t] : null; if (!O || p.carro || p.torre) return; const x = Math.round(+d.x * 2) / 2, z = Math.round(+d.z * 2) / 2, r = d.r ? 1 : 0; if (!Number.isFinite(x + z) || Math.hypot(x - p.x, z - p.z) > 6) return 'Longe demais.';
    for (const [c, q] of Object.entries(O.custa)) if (tem(p, c) < q) return `Falta ${NOME(c).toLowerCase()} (${q}).`; const e = cabeA(this.T, [...this.jog.values(), ...this.zumbis], this.carros.values(), d.t, x, z, r); if (e) return e; if (this.T.obras.size > 900) return 'O mundo já tem obras demais.';
    for (const [c, q] of Object.entries(O.custa)) this.tira(p, c, q); const o = { id: this.obraN++, t: d.t, x, z, r, w: O.w, d: O.d, h: O.h, vida: O.vida, nivel: 0, dono: p.id, nomeDono: p.nome, aberto: false }; if (O.guarda) o.tem = {}; this.T.poeObra(o); if (O.dorme) { p.cama = { x, z }; } else if (d.t === 'bandeira' && !p.cama) p.cama = { x: x + 1, z: z + 1 };
    this.perto(x, z, 'obra', this.verObra(o)); this.perto(x, z, 'som', 'prega', x, z); this.ruido(x, z, 22);
  }
  verObra(o) { return [o.id, o.t, o.x, o.z, o.r, Math.round(o.vida), o.nivel, o.aberto ? 1 : 0, o.nomeDono]; }
  quebraObra(o, quieto) { this.T.tiraObra(o.id); for (const p of this.jog.values()) if (p.torre === o.id) { this.desceTorre(p, true); this.fere(p, 14); } this.perto(o.x, o.z, 'obraFim', o.id, quieto ? 1 : 0); if (o.tem && Object.keys(o.tem).length) this.solta(o.x, o.z, o.tem); for (const p of this.jog.values()) if (p.cama && Math.hypot(p.cama.x - o.x, p.cama.z - o.z) < 1.6 && o.t === 'cama') p.cama = null; }
  fereObra(o, q) { o.vida -= q; if (o.vida <= 0) this.quebraObra(o); else if (this.t - (o.av || 0) > 0.3) { o.av = this.t; this.perto(o.x, o.z, 'obraVida', o.id, Math.round(o.vida)); } }

  // ---------- Passo do mundo ----------
  passo(dt) {
    this.t += dt; const dorm = this.gente().length && this.gente().every(p => p.dorme || p.estado === MORTO), antes = this.hora; this.hora += dt * (dorm ? 0.35 : ehNoite(this.hora) ? 10.5 / 270 : 13.5 / 600); if (this.hora >= 24) { this.hora -= 24; this.dia++; }
    if (antes < 19 && this.hora >= 19) { this.todos('noite', this.dia); this.hordas = 0; } if (antes < 5.5 && this.hora >= 5.5 && this.hora < 6) { this.todos('manha', this.dia); for (const p of this.jog.values()) if (p.dorme) this.acordaP(p); }
    for (const p of this.jog.values()) this.pessoa(p, dt);
    if ((this.relogio -= dt) <= 0) { this.relogio = 0.5; this.cuida(); }
    if (antes < this.proxCaixa && this.hora >= this.proxCaixa && this.dia >= (this.diaCaixa ?? 1)) this.caiCaixa();
    for (const p of this.jog.values()) if (!p.fora && p.estado !== MORTO && (p.semCampo = (p.semCampo ?? 0) - dt) <= 0) { p.semCampo = 0.45 + this.sorte() * 0.1; if (this.zumbis.some(z => Math.abs(z.x - p.x) < 40 && Math.abs(z.z - p.z) < 40)) this.fazCampo(p); }
    this.andaZumbis(dt); this.andaCarros(dt); this.andaBombas(dt);
  }
  // Um avião solta uma caixa boa perto de alguém: todo mundo vê a fumaça, e os zumbis também
  caiCaixa() {
    const g = this.gente().filter(p => p.estado !== MORTO); this.diaCaixa = this.dia + 2; this.proxCaixa = 9 + this.sorte() * 8; if (!g.length) return; const p = g[Math.floor(this.sorte() * g.length)];
    for (let i = 0; i < 30; i++) { const a = this.sorte() * 6.28, d = 220 + this.sorte() * 260, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (daDivisa(x, z) < 30 || naAgua(x, z) || this.T.em(x, z).predios.some(b => x > b.x0 - 2 && x < b.x1 + 2 && z > b.z0 - 2 && z < b.z1 + 2)) continue; const c = {}; for (let j = 0; j < 4; j++) this.sorteia('militar', c); this.sorteia('municao', c); this.sorteia('saude', c); c.lata = 2; c.agua = 2; const o = this.solta(x, z, c); o.caixa = true; for (const q of g) if (dist(q, o) < 1200) this.fala(q, 'caixa', o.x, o.z); this.ruido(o.x, o.z, 90); for (let j = 0; j < 6 && this.zumbis.length < TETO_Z; j++) this.nasce(this.qual(p), o.x + (this.sorte() - 0.5) * 24, o.z + (this.sorte() - 0.5) * 24); return; }
  }
  sorteia(tab, c, pouco = 1) { const T = ACHA[tab] || ACHA.rua; let tot = 0; for (const t of T) tot += t[1]; let s = this.sorte() * tot, t = T[0]; for (const q of T) if ((s -= q[1]) <= 0) { t = q; break; } const [id, , a, b] = t; if (c[id]) return; c[id] = a + Math.floor(this.sorte() * (b - a + 1) * pouco); if (FOGO[id] && this.sorte() < 0.75) c[FOGO[id].mun] = (c[FOGO[id].mun] || 0) + Math.ceil(FOGO[id].pente * (0.2 + this.sorte() * 0.6)); }
  // Duas vezes por segundo: quais pedaços estão vivos, quantos zumbis cabem, chefes por perto
  cuida() {
    const g = this.gente(), vivos = new Set(); for (const p of g) { const cx = Math.floor(p.x / TAM), cz = Math.floor(p.z / TAM); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) vivos.add((cx + a) * 1000 + cz + b); }
    for (const k of vivos) if (!this.ativos.has(k)) this.acende(k); for (const k of this.ativos) if (!vivos.has(k)) this.apaga(k); this.ativos = vivos;
    // Cada pessoa fica sabendo do que mudou em cada pedaço quando chega perto
    for (const p of g) { const cx = Math.floor(p.x / TAM), cz = Math.floor(p.z / TAM), v = new Set(); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const k = (cx + a) * 1000 + cz + b; v.add(k); if (!p.vistos.has(k)) this.contaPedaco(p, k); } p.vistos = v; }
    for (const p of g) { const c = cidadeEm(p.x, p.z); if (c && !p.mapas.includes(c.c.i)) { p.mapas.push(c.c.i); p.v++; } }
    const noite = ehNoite(this.hora); let zs = this.zumbis;
    this.zumbis = zs = zs.filter(z => { let d = 1e9; for (const p of g) d = Math.min(d, dist(p, z)); if (d < 125) return true; if (z.chefe >= 0) { this.chefes[z.chefe].vida = z.vida / z.cheia; this.chefes[z.chefe].z = null; } return false; });
    for (const p of g) {
      if (p.estado === MORTO) continue; const m = this.T.em(p.x, p.z), n = zs.filter(z => dist(z, p) < 72).length, alvo = Math.round((3 + m.pop * 13) * (noite ? 1.5 : 1) * (0.5 + Math.min(this.dia - 1, 9) * 0.09));
      for (let i = n; i < alvo && i < n + 2 && zs.length < TETO_Z; i++) this.brota(p, noite);
      // À noite, às vezes um bando sai atrás de alguém
      if (noite && !p.dorme && this.hordas < 2 * g.length && this.sorte() < 0.004) { this.hordas++; const a = this.sorte() * 6.28, q = Math.min(18, 7 + this.dia * 2); let ok = 0; for (let i = 0; i < q && zs.length < TETO_Z; i++) { const z = this.nasce(this.qual(p, true), p.x + Math.cos(a) * 52 + (this.sorte() - 0.5) * 14, p.z + Math.sin(a) * 52 + (this.sorte() - 0.5) * 14); if (z) { z.acorda = 40; z.som = { x: p.x, z: p.z }; ok++; } } if (ok) this.fala(p, 'horda', ar(Math.cos(a)), ar(Math.sin(a))); }
    }
    CHEFES.forEach((c, i) => { const s = this.chefes[i]; if (!s.vivo) { if (this.dia >= s.volta) { s.vivo = true; s.vida = 1; } return; } if (s.z || !g.some(p => dist(p, c) < 80)) return; const z = this.nasce(CHEFE, c.x, c.z, true); z.chefe = i; z.cheia = ZUMBIS[CHEFE].vida * c.vida * (1 + 0.35 * (g.length - 1)); z.vida = z.cheia * s.vida; z.vel = ZUMBIS[CHEFE].vel * c.vel; z.golpeE = 6; s.z = z; });
    const limite = this.t - 420; this.soltos = this.soltos.filter(o => o.t > limite || o.nome || o.caixa && o.t > this.t - 1100); for (const [k, v] of this.vazios) if (v < this.t - 2700) this.vazios.delete(k); for (const [k, o] of this.dentro) if (o.t < this.t - 1800) this.dentro.delete(k);
    const chove = clima(this.dia, this.hora) > 0.15; for (const o of this.T.obras.values()) { const O = OBRAS[o.t]; if (!O.da) continue; if (O.chuva && !chove) continue; o.cresce = (o.cresce || 0) + 0.5 * (o.t === 'horta' && chove ? 2 : 1); if (o.cresce >= O.cada) { o.cresce = 0; if ((o.tem[O.da] || 0) < O.max) o.tem[O.da] = (o.tem[O.da] || 0) + 1; } }
    this.fogos = this.fogos.filter(f => f.ate > this.t);
  }
  acende(k) {
    const m = this.T.pedaco(Math.floor(k / 1000), k % 1000); for (const c of m.carros) if (!this.carros.has(c.id) && !this.levados.has(c.id)) { const t = LISTA_CARROS.indexOf(c.tipo), s = dado(c.id, 3), C = CARROS[c.tipo]; this.carros.set(c.id, { id: c.id, tipo: t, x: c.x, z: c.z, yaw: c.yaw, v: 0, vida: C.vida * (0.45 + s * 0.55), gas: c.tipo === 'luxo' ? 100 : 15 + dado(c.id, 4) * 60, tranca: c.tranca, cor: C.cores[c.cor % C.cores.length], banc: [], mexido: false }); }
    // Tem alguém dormindo dentro das casas
    if (m.pop > 0.3 && (this.limpos.get(k) ?? -999) < this.t - 700) { this.limpos.set(k, this.t); m.predios.forEach((b, i) => { if (this.zumbis.length > TETO_Z - 25) return; const n = b.nome ? 1 + Math.floor(this.sorte() * 3 * m.pop) : this.sorte() < 0.35 * m.pop + 0.08 ? 1 : 0; for (let j = 0; j < n; j++) this.nasce(this.sorte() < 0.12 ? 2 : this.sorte() < 0.08 ? 3 : 0, b.x0 + 1.5 + this.sorte() * (b.x1 - b.x0 - 3), b.z0 + 1.5 + this.sorte() * (b.z1 - b.z0 - 3), true); }); }
  }
  apaga(k) { for (const c of this.carros.values()) if (!c.mexido && Math.floor(c.x / TAM) * 1000 + Math.floor(c.z / TAM) === k) this.carros.delete(c.id); }
  contaPedaco(p, k) { const m = this.T.pedaco(Math.floor(k / 1000), k % 1000), ab = [], de = [], qb = [], vz = [], ob = []; for (const o of m.portas) { if (this.T.abertas.has(o.id)) ab.push(o.id); if (this.T.quebradas.has(o.id)) qb.push(o.id); if (this.destrancadas.has(o.id)) de.push(o.id); } for (const o of m.loot) if (this.vazios.has(o.id)) vz.push(o.id); for (const o of this.T.porPedaco.get(k) || []) ob.push(this.verObra(o)); if (ab.length || qb.length || de.length || vz.length || ob.length || p.conhece?.has(k)) this.fala(p, 'terra', k, ab, qb, de, vz, ob); (p.conhece ??= new Set()).add(k); }
  qual(p, horda) { const noite = ehNoite(this.hora), s = this.sorte(), pesos = ZUMBIS.slice(0, 5).map((z, i) => z.vem * (i === 1 && noite ? 1.7 : i === 3 && this.dia < 2 ? 0.3 : i === 4 ? (noite && !horda && this.dia > 1 && !this.zumbis.some(z => z.tipo === 4) ? 1.6 : 0) : 1)), t = pesos.reduce((a, b) => a + b, 0); let k = s * t; for (let i = 0; i < pesos.length; i++) if ((k -= pesos[i]) <= 0) return i; return 0; }
  brota(p, noite) { for (let i = 0; i < 6; i++) { const a = this.sorte() * 6.28, d = 34 + this.sorte() * 30, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (daDivisa(x, z) < 6 || naAgua(x, z)) continue; if (this.gente().some(o => dist(o, { x, z }) < 26)) continue; const m = this.T.em(x, z); if (m.predios.some(b => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1)) continue; if (this.T.enxerga(p.x, p.z, x, z) && d < 48 && this.sorte() < 0.75) continue; return this.nasce(this.qual(p), x, z); } }
  nasce(tipo, x, z, dorme = false) { if (daDivisa(x, z) < 4) return null; const t = ZUMBIS[tipo], q = { x, z }; this.T.empurra(q, Math.min(0.5, t.r)); const f = 1 + Math.min(this.dia - 1, 12) * 0.06, z1 = { id: this.prox++ % 60000 + 1, tipo, x: q.x, z: q.z, yaw: this.sorte() * 6.28, vida: t.vida * f, cheia: t.vida * f, vel: t.vel * (0.86 + this.sorte() * 0.3), bate: 0, recarga: 0, tonto: 0, dorme, acorda: 0, som: null, alvo: null, preso: 0, chefe: -1, vaga: this.sorte() * 6 }; this.zumbis.push(z1); return z1; }
  // Um barulho: quem escuta vai ver o que é
  ruido(x, z, raio, quem = null) { for (const o of this.zumbis) { const d = Math.hypot(o.x - x, o.z - z), T = ZUMBIS[o.tipo], lim = raio * T.ouve * (o.dorme ? 0.55 : 1); if (d > Math.min(lim, 150)) continue; if (o.dorme) { o.dorme = false; this.perto(o.x, o.z, 'geme', o.id); } o.som = { x: x + (this.sorte() - 0.5) * d * 0.12, z: z + (this.sorte() - 0.5) * d * 0.12 }; o.acorda = Math.max(o.acorda, 9 + 8 * (1 - d / lim)); if (quem && T.ve === 0 && d < lim * 0.75) { o.alvo = quem.id; o.larga = this.t + 4.5; } } }

  // ---------- Pessoas ----------
  pessoa(p, dt) {
    p.credito = Math.min(1, p.credito + dt); p.recarga -= dt; if (p.fora) return;
    if (p.estado === MORTO) { p.sangra -= dt; if (p.sangra <= 0) this.renasce(p); return; }
    if (p.estado === CAIDO) { if (!p.ajuda || this.t - p.ajuda > 0.3) { p.sangra -= dt * (p.sozinho ? 1 : 1); if (p.sangra <= 0) this.morre(p); } return; }
    // Fome, sede e cansaço
    const c = p.corre && this.t - p.andou < 0.3 ? 1.7 : 1; p.fome = Math.max(0, p.fome - dt / 1320 * 100 * (c > 1 ? 1.35 : 1)); p.sede = Math.max(0, p.sede - dt / 960 * 100 * c); if (!p.dorme) p.sono = Math.max(0, p.sono - dt / 1700 * 100); else { p.sono = Math.min(100, p.sono + dt * 5.5); p.vida = Math.min(100, p.vida + dt * 1.4); if (p.sono >= 100 && !ehNoite(this.hora)) this.acordaP(p); }
    if (p.corte > 0) { p.corte = Math.max(0, p.corte - dt); this.fere(p, dt * 0.9, null, true); if (p.estado !== VIVO) return; if ((p.pinga = (p.pinga ?? 0) - dt) <= 0) { p.pinga = 1.4; this.perto(p.x, p.z, 'pinga', ar(p.x), ar(p.z)); } if (!p.corte) p.v++; }
    if (p.febre > 0) { p.sede = Math.max(0, p.sede - dt * 0.09); p.sono = Math.max(0, p.sono - dt * 0.07); if (p.vida > 45) p.vida = Math.max(45, p.vida - dt * 0.12); }
    if ((p.vento = (p.vento ?? 0) - dt) <= 0) { p.vento = 1; this.sente(p); }
    if (p.fome <= 0 || p.sede <= 0) this.fere(p, dt * 1.1, null, true); else if (p.fome > 55 && p.sede > 55 && p.vida < 100 && !p.corte && !p.febre && p.frio < 60) p.vida = Math.min(100, p.vida + dt * 0.55);
    if (p.rec > 0) { p.rec -= dt; if (p.rec <= 0) { const a = p.armas[p.mao]; if (a) { const f = conta(a.id, a.pecas), q = Math.min(f.pente - a.pente, tem(p, f.mun)); if (q > 0) { this.tira(p, f.mun, q); a.pente += q; } } p.v++; } }
    // Quem anda faz barulho
    if (!p.carro && this.t - p.andou < 0.2 && (p.passo = (p.passo ?? 0) - dt) <= 0) { p.passo = 0.5; this.ruido(p.x, p.z, (p.agacha ? 1.4 : p.corre ? 13 : 5) * (p.eq.bot ? EQUIP[p.eq.bot.id].quieta : 1), p); }
    const E = this.vista(), a = p.usa && !p.dorme ? acaoA(E, p) : null, k = a ? a.k + a.i : ''; if (k !== p.chave) { p.chave = k; p.prog = 0; if (p.soltou !== false && a) p.soltou = false; }
    if (!p.usa) { p.soltou = true; p.travado = false; }
    if (a && !p.travado) { if (!a.pode) { if (!p.avisado || this.t - p.avisado > 1.6) { p.avisado = this.t; this.fala(p, 'falta', a.falta); } p.prog = 0; } else { if (a.k === 'reviver') { const o = this.jog.get(a.i); if (o) o.ajuda = this.t; } p.prog += dt / a.s; if (p.prog >= 1) { p.prog = 0; if (!['loot', 'repara', 'rio'].includes(a.k)) p.travado = true; this.faz(p, a); } } }
    if (p.atira && p.recarga <= 0 && !p.carro) this.ataca(p); if (!p.atira) p.gatilho = true;
  }
  // Frio: noite e chuva esfriam; roupa, casa, carro e fogueira esquentam
  sente(p) { const m = this.T.em(p.x, p.z), dentro = m.predios.some(b => p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1), chuva = clima(this.dia, this.hora), roupa = p.eq.jaq ? EQUIP[p.eq.jaq.id].quente || 0 : 0, alvo = Math.max(0, Math.min(100, (ehNoite(this.hora) ? 48 : 0) + (dentro || p.carro ? 0 : chuva * 62) - roupa * 27 - (dentro ? 26 : 0) - (p.carro ? 40 : 0) - (this.pertoDe(p, 'fogueira') ? 90 : 0))), antes = p.frio >= 60; p.frio += Math.max(-4, Math.min(0.9, alvo - p.frio)); if (p.frio >= 60) { p.fome = Math.max(0, p.fome - 0.05); p.sono = Math.max(0, p.sono - 0.06); } if (antes !== p.frio >= 60) { p.v++; if (!antes) this.fala(p, 'nao', 'Você está com frio. Vista uma blusa, entre em uma casa ou acenda uma fogueira.'); } }
  vista() { return this._v ??= { T: this.T, vazios: this.vazios, destrancadas: this.destrancadas, get jog() { return this.d.jog.values(); }, get carros() { return this.d.carros.values(); }, get soltos() { return this.d.soltos; }, d: this }; }
  faz(p, a) {
    const T = this.T;
    if (a.k === 'reviver') { const o = this.jog.get(a.i); if (o?.estado === CAIDO) { o.estado = VIVO; o.vida = 40; o.corte = 0; o.protegido = this.t + 2; p.reviveu++; o.v++; this.perto(o.x, o.z, 'levantou', o.id, p.id); } }
    else if (a.k === 'porta') { const f = !T.abertas.has(a.i); if (f) T.abertas.add(a.i); else { const o = T.porta(a.i), c = Terreno.caixaPorta(o); for (const q of [...this.jog.values(), ...this.zumbis]) if (q.x > c.x0 - 0.35 && q.x < c.x1 + 0.35 && q.z > c.z0 - 0.35 && q.z < c.z1 + 0.35) return; T.abertas.delete(a.i); } this.perto(p.x, p.z, 'porta', a.i, f ? 1 : 0); this.ruido(p.x, p.z, 7); }
    else if (a.k === 'arromba') { if (a.com === 'gazua') { this.tira(p, 'gazua', a.tr); this.ruido(p.x, p.z, 5); } else this.ruido(p.x, p.z, 30); this.destrancadas.add(a.i); T.abertas.add(a.i); this.perto(p.x, p.z, 'destranca', a.i); this.perto(p.x, p.z, 'porta', a.i, 1); }
    else if (a.k === 'tranca') { const c = this.carros.get(a.i); if (!c) return; if (a.com === 'pe') { this.ruido(c.x, c.z, 45); this.perto(c.x, c.z, 'alarme', c.id); } else this.tira(p, a.com); c.tranca = 0; c.mexido = true; this.levados.add(c.id); this.fala(p, 'som', 'levanta'); }
    else if (a.k === 'abastece') { const c = this.carros.get(a.i), l = CARROS[LISTA_CARROS[c.tipo]].luxo; if (this.tira(p, l ? 'bateria' : 'gasolina')) { c.gas = Math.min(100, c.gas + (l ? 100 : 50)); c.mexido = true; this.levados.add(c.id); this.fala(p, 'som', 'pega'); } }
    else if (a.k === 'conserta') { const c = this.carros.get(a.i); if (this.tira(p, 'sucata', 5)) { c.vida = Math.min(CARROS[LISTA_CARROS[c.tipo]].vida, c.vida + 170); c.mexido = true; this.levados.add(c.id); this.fala(p, 'som', 'prega'); this.ruido(c.x, c.z, 18); } }
    else if (a.k === 'entra') { const c = this.carros.get(a.i); if (!c) return; const C = CARROS[LISTA_CARROS[c.tipo]]; let b = 0; while (c.banc[b]) b++; if (b >= C.lug) return; c.banc[b] = p.id; p.carro = c.id; p.banco = b; c.mexido = true; this.levados.add(c.id); p.v++; p.rec = 0; this.perto(c.x, c.z, 'entrou', p.id, c.id, b); }
    else if (a.k === 'sai') this.desce(p);
    else if (a.k === 'loot') this.acha(p, a);
    else if (a.k === 'solto') { const o = this.soltos.find(o => o.id === a.i); if (!o) return; if (o.caixa) return this.contaBau(p, 's' + o.id, 1); const L = []; for (const [k, q] of this.ordem(o.coisas)) { const s = this.pega(p, k, q); if (q - s > 0) L.push([k, q - s]); if (s > 0) o.coisas[k] = s; else delete o.coisas[k]; } if (L.length) this.fala(p, 'achou', L); if (Object.keys(o.coisas).length) { this.contaBau(p, 's' + o.id, 1); if (!L.length) this.fala(p, 'nao', this.naoCabe(p, Object.keys(o.coisas)[0])); } else this.soltos.splice(this.soltos.indexOf(o), 1); }
    else if (a.k === 'mala') { const c = this.carros.get(a.i); if (!c) return; if (!c.mala) { c.mala = {}; if (this.sorte() < 0.4) { this.sorteia('mala', c.mala, 0.7); if (this.sorte() < 0.35) this.sorteia('mala', c.mala, 0.7); } } this.contaBau(p, 'c' + c.id, 1); this.ruido(c.x, c.z, 8); }
    else if (a.k === 'portao') { const o = T.obras.get(a.i); if (!o) return; o.aberto = !o.aberto; T.v++; this.perto(o.x, o.z, 'obra', this.verObra(o)); }
    else if (a.k === 'repara') { const o = T.obras.get(a.i); if (o && this.tira(p, 'madeira')) { const O = OBRAS[o.t]; o.vida = Math.min(o.nivel ? O.vida2 : O.vida, o.vida + 70); this.perto(o.x, o.z, 'obraVida', o.id, Math.round(o.vida)); this.perto(o.x, o.z, 'som', 'prega', o.x, o.z); } }
    else if (a.k === 'dorme') { const o = T.obras.get(a.i); if (this.zumbis.some(z => !z.dorme && z.alvo && dist(z, p) < 22)) { this.fala(p, 'nao', 'Tem zumbi por perto. Não dá para dormir.'); return; } if (!ehNoite(this.hora) && p.sono > 92) { this.fala(p, 'nao', 'Você não está com sono.'); return; } p.dorme = true; p.cama = { x: o.x, z: o.z }; p.v++; this.fala(p, 'dormiu'); }
    else if (a.k === 'sobe') { const o = T.obras.get(a.i); if (!o) return; if ([...this.jog.values()].some(q => q.torre === o.id)) { this.fala(p, 'nao', 'Já tem alguém lá em cima.'); return; } p.torre = o.id; p.x = o.x; p.z = o.z; p.v++; this.fala(p, 'lugar', ar(p.x), ar(p.z), ar(p.yaw)); }
    else if (a.k === 'desceT') this.desceTorre(p);
    else if (a.k === 'bau') { const o = T.obras.get(a.i); if (o?.tem) { if (OBRAS[o.t].da && !Object.keys(o.tem).length) this.fala(p, 'nao', o.t === 'coletor' ? 'Vazio. Ele enche quando chove.' : 'Ainda não deu nada. Volte mais tarde.'); else this.contaBau(p, 'o' + o.id, 1); } }
    else if (a.k === 'rio') { p.sede = Math.min(100, p.sede + 24); if (this.sorte() < 0.35) { p.vida = Math.max(5, p.vida - 9); this.fala(p, 'nao', 'A água estava suja: você passou mal.'); } p.v++; this.fala(p, 'som', 'pega'); }
  }
  desce(p) { const c = this.carros.get(p.carro); p.carro = null; p.v++; if (!c) return; if (c.banc[p.banco] === p.id) c.banc[p.banco] = null; if (!p.banco) c.v = 0; p.banco = 0; const C = CARROS[LISTA_CARROS[c.tipo]], s = Math.cos(c.yaw), k = -Math.sin(c.yaw); for (const l of [-1, 1, -1.6, 1.6]) { const q = { x: c.x + s * (C.w / 2 + 0.6) * l, z: c.z + k * (C.w / 2 + 0.6) * l }, a = q.x, b = q.z; this.T.empurra(q, 0.35); p.x = q.x; p.z = q.z; if (Math.hypot(q.x - a, q.z - b) < 0.5) break; } this.perto(p.x, p.z, 'saiu', p.id, c.id); this.fala(p, 'lugar', ar(p.x), ar(p.z), ar(p.yaw)); }
  desceTorre(p, caiu) { const o = this.T.obras.get(p.torre); p.torre = null; p.v++; if (o && !caiu) { const q = { x: o.x, z: o.z + 1.45 }; this.T.empurra(q, 0.35); p.x = q.x; p.z = q.z; } this.fala(p, 'lugar', ar(p.x), ar(p.z), ar(p.yaw)); }
  acordaP(p) { if (!p.dorme) return; p.dorme = false; p.v++; this.fala(p, 'acordou'); }
  acha(p, a) {
    if (this.vazios.has(a.i)) return; const k = Math.floor(a.i / 32), m = this.T.pedaco(Math.floor(k / 1000), k % 1000), o = m.loot.find(o => o.id === a.i); if (!o) return;
    if (o.tab === 'chefe') { const c = CHEFES.findIndex(c => c.cx === m.cx && c.cz === m.cz); if (c >= 0 && this.chefes[c].vivo) { this.fala(p, 'nao', `${CHEFES[c].nome} guarda este cofre.`); p.travado = true; return; } }
    this.ruido(p.x, p.z, 5); if (!this.dentro.has(a.i)) {
      const c = {}, s = TEM[o.tab] ?? 0.5; if (this.sorte() < s * (saqueada(m, o) ? 0.22 : 1)) { const n = QUANTOS[o.tab] || 1; for (let i = 0; i < n; i++) if (!i || o.tab === 'chefe' || this.sorte() < 0.6) this.sorteia(o.tab, c, o.tab === 'chefe' ? 1 : 0.62); }
      if (!Object.keys(c).length) { this.vazios.set(a.i, this.t); this.perto(o.x, o.z, 'vazio', a.i); this.fala(p, 'nada'); return; } this.dentro.set(a.i, { tem: c, x: o.x, z: o.z, t: this.t, nome: LUGAR[o.forma] || 'Aqui dentro' });
    } this.contaBau(p, 'l' + a.i, 1);
  }
  fere(p, dano, quem = null, fraco = false) {
    if (p.estado !== VIVO || !fraco && p.protegido > this.t) return;
    if (!fraco) { // onde pegou: cabeça, tronco, braços ou pernas. A roupa daquele lugar segura uma parte e gasta
      const s = this.sorte(), l = s < 0.18 ? 0 : s < 0.62 ? 1 : s < 0.78 ? 2 : 3; let seg = 0; for (const k in p.eq) { const e = p.eq[k], E = e && EQUIP[e.id], q = E?.seg?.[l]; if (!q) continue; seg = 1 - (1 - seg) * (1 - q); if (E.dura && (e.v -= dano * q * 1.5) <= 0) { p.eq[k] = null; p.v++; this.fala(p, 'nao', `${E.nome}: estragou de vez.`); } } const ini = dano; dano *= 1 - seg;
      if (ini > 7) { const r = 1 - seg; if (!p.corte && this.sorte() < 0.17 * r) { p.corte = 60; this.fala(p, 'corte'); } else if (l === 3 && !p.perna && ini > 9 && this.sorte() < 0.13 * r) { p.perna = 1; this.fala(p, 'perna'); } else if (!quem && !p.febre && ini < 60 && this.sorte() < 0.035 * r) { p.febre = 1; this.fala(p, 'febre'); } } p.v++;
    }
    p.vida -= dano; if (!fraco) { p.prog = 0; this.acordaP(p); this.fala(p, 'ferido', Math.round(dano)); } if (p.vida > 0) return;
    p.vida = 0; p.v++; p.caiu++; if (p.carro) this.desce(p); const ajuda = this.gente().some(o => o !== p && o.estado === VIVO && this.amigos(o, p)); if (p.torre) this.desceTorre(p); p.estado = CAIDO; p.sangra = ajuda ? 40 : 6; this.perto(p.x, p.z, 'caiu', p.id, quem?.id || ''); for (const o of this.jog.values()) if (o !== p && this.amigos(o, p)) this.fala(o, 'ajuda', p.id);
  }
  morre(p) {
    p.estado = MORTO; p.sangra = 5; const c = { ...p.inv }; for (const a of p.armas) if (a) { c[a.id] = (c[a.id] || 0) + 1; for (const q of Object.values(a.pecas)) c[q] = (c[q] || 0) + 1; if (a.pente) c[FOGO[a.id].mun] = (c[FOGO[a.id].mun] || 0) + a.pente; } if (p.perto !== 'maos') c[p.perto] = (c[p.perto] || 0) + 1; for (const k in p.eq) if (p.eq[k]) { c[p.eq[k].id] = (c[p.eq[k].id] || 0) + 1; if (EQUIP[p.eq[k].id].dura) p.uso[p.eq[k].id] = Math.round(p.eq[k].v); p.eq[k] = null; } p.inv = {}; p.armas = [null, null]; p.perto = 'maos';
    if (Object.keys(c).length) { const o = this.solta(p.x, p.z, c, p.nome); p.bolsa = { x: o.x, z: o.z }; } this.perto(p.x, p.z, 'morreu', p.id); this.fala(p, 'bolsa', p.bolsa || null); p.v++;
  }
  renasce(p) { const b = p.cama || (() => { const c = CIDADES.slice().sort((a, b) => dist(a, p) - dist(b, p))[0]; return { x: Math.floor(c.x / TAM) * TAM + 4, z: Math.floor(c.z / TAM) * TAM + 28 }; })(); const q = { x: b.x + 1, z: b.z + 1.2 }; this.T.empurra(q, 0.4); Object.assign(p, { x: q.x, z: q.z, vida: 70, fome: 60, sede: 60, sono: 70, estado: VIVO, inv: { agua: 1, curativo: 1 }, eq: { cab: null, col: null, jaq: null, cal: null, bot: null, moc: null }, corte: 0, perna: 0, febre: 0, frio: 0, armas: [null, null], perto: 'maos', mao: 2, bomba: null, protegido: this.t + 4, rec: 0 }); p.v++; this.fala(p, 'lugar', ar(p.x), ar(p.z), 0); this.fala(p, 'renasceu', p.cama ? 1 : 0); }

  // ---------- Combate ----------
  ataca(p) {
    if (p.mao === 3) { if (!p.gatilho || !p.bomba || !tem(p, p.bomba)) return; p.gatilho = false; p.recarga = 0.9; const B = BOMBAS[p.bomba]; this.tira(p, p.bomba); this.bombas.push({ id: this.prox++, t: p.bomba, x: p.x - Math.sin(p.yaw) * 0.6, z: p.z - Math.cos(p.yaw) * 0.6, vx: -Math.sin(p.yaw) * B.v, vz: -Math.cos(p.yaw) * B.v, h: 1.5, vh: B.v > 5 ? 4.5 : 1, pavio: B.pavio, de: p.id, nasceu: this.t }); this.perto(p.x, p.z, 'joga', p.id); if (!tem(p, p.bomba)) { p.bomba = Object.keys(BOMBAS).find(b => tem(p, b)) || null; if (!p.bomba) p.mao = p.armas[0] ? 0 : p.armas[1] ? 1 : 2; p.v++; } return; }
    const arma = p.mao < 2 ? p.armas[p.mao] : null; if (arma) {
      if (p.rec > 0) return; const f = conta(arma.id, arma.pecas, this.t - p.andou > 0.25); if (!f.auto && !p.gatilho) return; if (arma.pente <= 0) { if (tem(p, f.mun)) this.pedeRecarga(p); else if (p.gatilho) { p.gatilho = false; this.fala(p, 'seco'); } return; } p.gatilho = false; arma.pente--; p.recarga = f.cad; this.ruido(p.x, p.z, f.som, p); this.atirou(p, f, arma); if (!arma.pente && tem(p, f.mun)) this.pedeRecarga(p); return;
    }
    const f = PERTO[p.perto]; p.recarga = f.cad * (p.sono < 15 ? 1.4 : 1); this.ruido(p.x, p.z, 7); const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), certos = [];
    for (const o of this.alvos(p)) { const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz) - o.raio; if (d > f.alc) continue; const a = Math.abs(Math.atan2(dx * fz - dz * fx, dx * fx + dz * fz)); if (d > 0.6 && a > 1) continue; if (d > 0.8 && !this.T.enxerga(p.x, p.z, o.x, o.z, 1.2)) continue; certos.push([d, o]); } certos.sort((a, b) => a[0] - b[0]);
    this.perto(p.x, p.z, 'taco', p.id); for (const [, o] of certos.slice(0, f.alvos)) this.acerta(p, o, f.dano, { perto: f, forte: f.forma === 'machado' }); if (!certos.length) this.bateEmTudo(p, f);
  }
  bateEmTudo(p, f) { // porta trancada, obra dos outros e árvore também apanham
    const x = p.x - Math.sin(p.yaw) * 1.1, z = p.z - Math.cos(p.yaw) * 1.1; let q = null; this.T.cada(x, z, 0.4, c => { if (c.t === 'porta' || c.t === 'obra' || c.t === 'arvore' || c.t === 'cana') q ??= c; }); if (!q) return; this.ruido(x, z, 16);
    if (q.t === 'porta') this.fereporta(q.porta, f.dano * (f.arromba ? 2 : 0.8)); else if (q.t === 'obra') { const o = this.T.obras.get(q.obra), d = this.jog.get(o?.dono); if (o && !(d && this.amigos(d, p)) && o.nomeDono !== p.nome) this.fereObra(o, f.dano * 0.5); }
    else if (q.t === 'arvore') { q.corte = (q.corte || 0) + 1; const n = f.corta ? 3 : f.forma === 'lamina' ? 2 : q.corte % 2 ? 0 : 1; this.perto(x, z, 'lasca', ar(x), ar(z)); if (n) { if (q.corte > 24) { if (q.corte === 26) this.fala(p, 'nao', 'Esta árvore já deu o que tinha.'); return; } const s = this.da(p, 'madeira', n); if (n - s > 0) this.fala(p, 'achou', [['madeira', n - s]]); else if (p.gatilho) this.fala(p, 'nao', this.naoCabe(p, 'madeira')); } }
  }
  fereporta(id, q) { this.pv ??= new Map(); const v = (this.pv.get(id) ?? 130) - q; this.pv.set(id, v); const o = this.T.porta(id); if (!o) return; this.perto(o.x, o.z, 'som', 'bate', ar(o.x), ar(o.z)); if (v <= 0) { this.T.quebradas.add(id); this.pv.delete(id); this.perto(o.x, o.z, 'portaFim', id); } }
  alvos(p) { const L = this.zumbis.map(z => Object.assign(z, { raio: ZUMBIS[z.tipo].r })); for (const o of this.jog.values()) if (o !== p && !o.fora && o.estado === VIVO && !o.carro && (!this.amigos(o, p) || this.fogoAmigo)) { o.raio = 0.36; L.push(o); } return L; }
  atirou(p, f, arma) {
    const alvoZ = this.zumbis.find(z => z.id === p.alvo), corre = this.t - p.andou < 0.25 ? p.corre ? 2.2 : 1.35 : 1, mira = p.mira ? 0.55 : 1; let yaw = p.yaw; if (alvoZ && Math.abs(giro(p.yaw, Math.atan2(-(alvoZ.x - p.x), -(alvoZ.z - p.z)))) < 0.6) yaw = Math.atan2(-(alvoZ.x - p.x), -(alvoZ.z - p.z)); const L = this.alvos(p), certos = [];
    if (f.alvos > 2) { const fx = -Math.sin(yaw), fz = -Math.cos(yaw); for (const o of L) { const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz) - o.raio; if (d > f.alc) continue; const a = Math.abs(Math.atan2(dx * fz - dz * fx, dx * fx + dz * fz)); if (a > f.abre * mira + Math.atan2(o.raio, d + 0.3) || d > 0.8 && !this.T.enxerga(p.x, p.z, o.x, o.z)) continue; certos.push([d, o, Math.max(0.3, 1 - d / f.alc * 0.75)]); } }
    else { yaw += (this.sorte() + this.sorte() - 1) * f.abre * corre * mira * 1.5; const fx = -Math.sin(yaw), fz = -Math.cos(yaw); for (const o of L) { const dx = o.x - p.x, dz = o.z - p.z, k = dx * fx + dz * fz; if (k < 0 || k > f.alc) continue; const l = Math.abs(dx * fz - dz * fx); if (l < o.raio + 0.1) certos.push([k, o, 1]); } }
    certos.sort((a, b) => a[0] - b[0]); let fim = f.alc, n = 0; for (const [d, o, k] of certos) { if (n >= f.alvos) break; if (f.alvos <= 2 && !this.T.enxerga(p.x, p.z, o.x, o.z)) break; n++; if (f.alvos <= 2) fim = d; const cab = f.alvos <= 2 && this.sorte() < (p.mira ? 0.22 : 0.1); this.acerta(p, o, f.dano * k * (cab ? 1.9 : 1), { fura: arma.id === 'precisao', cab }); }
    this.perto(p.x, p.z, 'tiro', p.id, ar(p.x - Math.sin(yaw) * fim), ar(p.z - Math.cos(yaw) * fim), arma.id, f.som < 25 ? 1 : 0);
  }
  acerta(p, o, dano, { perto = null, fura = false, cab = false, forte = false } = {}) {
    if (o.nome) { this.fere(o, dano * 0.42, p); return; } const T = ZUMBIS[o.tipo], c = T.couro * (fura ? 0.15 : forte ? 0.45 : 1); if (o.dorme && perto) dano *= 2.4; dano *= 1 - c; o.vida -= dano; o.dorme = false; o.alvo = p.id; o.larga = this.t + 9; o.acorda = 12; o.som = { x: p.x, z: p.z };
    if (T.e < 2) { o.tonto = perto ? 0.34 : 0.1; const l = Math.max(0.3, dist(o, p)), k = (perto ? perto.empurra : 0.12) / T.e; o.x += (o.x - p.x) / l * k; o.z += (o.z - p.z) / l * k; this.T.empurra(o, Math.min(0.42, T.r)); }
    if (o.vida <= 0) this.mata(o, p); else this.perto(o.x, o.z, 'dano', o.id, Math.round(dano), c > 0.3 ? 1 : cab ? 2 : 0);
  }
  mata(z, p) {
    const i = this.zumbis.indexOf(z); if (i < 0) return; this.zumbis.splice(i, 1); if (p) p.abates++; this.perto(z.x, z.z, 'morte', z.id, ar(z.x), ar(z.z), z.tipo, p?.id || '', z.chefe);
    if (z.chefe >= 0) { const s = this.chefes[z.chefe]; s.vivo = false; s.z = null; s.volta = this.dia + 6; s.vencido = true; for (const o of this.gente()) if (dist(o, z) < 90) o.chefes++; this.todos('chefe', z.chefe, p?.id || '', this.chefes.filter(c => c.vencido).length); }
    else if (this.sorte() < (z.tipo === 4 ? 1 : z.tipo === 3 ? 0.35 : 0.07)) { const L = z.tipo === 4 ? [['remedio', 1], ['m762', 20], ['granada', 1]] : [this.sorte() < 0.5 ? ['tecido', 1] : ['m9', 6]]; this.solta(z.x, z.z, Object.fromEntries(L)); }
  }

  // ---------- Carros e bombas ----------
  bateCarro(c, f) { c.vida -= Math.max(0, f - 7) * 5; this.ruido(c.x, c.z, 28); this.perto(c.x, c.z, 'som', 'bate', ar(c.x), ar(c.z)); if (f > 16) for (const i of c.banc) { const p = i && this.jog.get(i); if (p) this.fere(p, (f - 14) * 1.8); } if (c.vida <= 0) this.explodeCarro(c); }
  explodeCarro(c) { if (c.morto) return; c.morto = this.t; c.vida = 0; for (const i of [...c.banc]) { const p = i && this.jog.get(i); if (p) { this.desce(p); this.fere(p, 30); } } this.explode(c.x, c.z, 5.5, 150, 110, null); }
  andaCarros(dt) {
    for (const c of this.carros.values()) {
      if (c.morto) { if (this.t - c.morto > 60) this.carros.delete(c.id); continue; } const mot = c.banc[0] && this.jog.get(c.banc[0]); if (c.banc.some(Boolean)) for (const i of c.banc) { const p = i && this.jog.get(i); if (p) { p.x = c.x; p.z = c.z; } }
      if (!mot) { if (c.v) c.v *= 0.9; continue; } const v = Math.abs(c.v), C = CARROS[LISTA_CARROS[c.tipo]]; if ((c.barulho = (c.barulho ?? 0) - dt) <= 0) { c.barulho = 0.6; this.ruido(c.x, c.z, C.luxo ? 12 + v * 0.4 : 22 + v * 1.1, mot); } if (v < 3.5) continue;
      const rs = rodasDe(c), r = raioDe(c); for (const z of [...this.zumbis]) { if (Math.abs(z.x - c.x) > 6 || Math.abs(z.z - c.z) > 6 || z.atrop > this.t) continue; const T = ZUMBIS[z.tipo]; if (!rs.some(([x, y]) => Math.hypot(z.x - x, z.z - y) < r + T.r + 0.1)) continue; z.atrop = this.t + 0.5; const f = v * 13; c.vida -= T.e > 2 ? v * 4 : 4 + v * 0.35; z.vida -= f * (1 - T.couro * 0.5); z.dorme = false; z.x -= Math.sin(c.yaw) * v * 0.09; z.z -= Math.cos(c.yaw) * v * 0.09; z.tonto = 0.7; this.T.empurra(z, 0.4); this.fala(mot, 'freia', T.e > 2 ? 0.25 : 0.93); if (z.vida <= 0) this.mata(z, mot); else this.perto(z.x, z.z, 'dano', z.id, Math.round(f), 0); }
      for (const o of this.jog.values()) if (!o.carro && !o.fora && o.estado === VIVO && !(o.atrop > this.t) && (!this.amigos(o, mot) || this.fogoAmigo) && rs.some(([x, y]) => Math.hypot(o.x - x, o.z - y) < r + 0.35)) { o.atrop = this.t + 1; this.fere(o, v * 2.6, mot); }
      if (c.vida <= 0) this.explodeCarro(c);
    }
  }
  andaBombas(dt) {
    for (const b of [...this.bombas]) {
      const B = BOMBAS[b.t]; if (b.h > 0 || b.vh > 0) { b.vh -= 11 * dt; b.h += b.vh * dt; if (b.h <= 0.1) { b.h = 0; b.vh = 0; b.vx *= 0.35; b.vz *= 0.35; if (b.t === 'molotov') { this.bombas.splice(this.bombas.indexOf(b), 1); this.fogos.push({ x: ar(b.x), z: ar(b.z), r: B.raio, ate: this.t + B.fogo, de: b.de, dano: B.dano }); this.ruido(b.x, b.z, B.som); this.perto(b.x, b.z, 'fogo', ar(b.x), ar(b.z), B.raio, B.fogo); continue; } } } else { b.vx *= 1 - dt * 3; b.vz *= 1 - dt * 3; }
      const ax = b.x, az = b.z; b.x += b.vx * dt; b.z += b.vz * dt; const q = { x: b.x, z: b.z }; if (this.T.empurra(q, 0.12)) { b.x = ax + (q.x - ax) * 0.5; b.z = az + (q.z - az) * 0.5; b.vx *= -0.3; b.vz *= -0.3; } b.pavio -= dt;
      if (B.chama) { if ((b.som = (b.som ?? 0.8) - dt) <= 0) { b.som = 1.1; this.ruido(b.x, b.z, B.som); this.perto(b.x, b.z, 'apita', ar(b.x), ar(b.z)); } if (b.pavio <= 0) this.bombas.splice(this.bombas.indexOf(b), 1); continue; }
      const dono = this.jog.get(b.de); if (B.espera) { if (this.t - b.nasceu < 1.5 || !(this.zumbis.some(z => dist(z, b) < 1.5) || [...this.jog.values()].some(p => p.id !== b.de && !p.fora && p.estado === VIVO && dono && !this.amigos(p, dono) && dist(p, b) < 1.3))) continue; } else if (b.pavio > 0) continue;
      this.bombas.splice(this.bombas.indexOf(b), 1); this.explode(b.x, b.z, B.raio, B.dano, B.som, dono);
    }
    if ((this.queima = (this.queima ?? 0) - dt) <= 0) { this.queima = 0.4; for (const f of this.fogos) { if (f.ate < this.t) continue; const d = this.jog.get(f.de); for (const z of [...this.zumbis]) if (dist(z, f) < f.r) { z.vida -= f.dano * (1 - ZUMBIS[z.tipo].couro * 0.4); z.dorme = false; if (z.vida <= 0) this.mata(z, d); } for (const p of this.jog.values()) if (!p.fora && p.estado === VIVO && !p.carro && dist(p, f) < f.r) this.fere(p, 5); } }
    // Estacas furam quem passa
    if ((this.fura = (this.fura ?? 0) - dt) <= 0) { this.fura = 0.5; for (const z of [...this.zumbis]) { const k = Math.floor(z.x / TAM) * 1000 + Math.floor(z.z / TAM); for (const o of this.T.porPedaco.get(k) || []) if (o.t === 'estacas' && z.x > o.caixa.x0 - 0.6 && z.x < o.caixa.x1 + 0.6 && z.z > o.caixa.z0 - 0.6 && z.z < o.caixa.z1 + 0.6) { z.vida -= OBRAS.estacas.fura; this.fereObra(o, 2); if (z.vida <= 0) this.mata(z, this.jog.get(o.dono)); break; } } }
  }
  explode(x, z, raio, dano, som, dono) {
    this.perto(x, z, 'boom', ar(x), ar(z), raio); this.ruido(x, z, som); const f = d => Math.max(0, 1 - d / raio) ** 0.6;
    for (const o of [...this.zumbis]) { const d = Math.hypot(o.x - x, o.z - z); if (d > raio) continue; o.vida -= dano * f(d); o.dorme = false; o.tonto = 0.8; if (o.vida <= 0) this.mata(o, dono); else this.perto(o.x, o.z, 'dano', o.id, Math.round(dano * f(d)), 0); }
    for (const p of this.jog.values()) { const d = Math.hypot(p.x - x, p.z - z); if (d > raio || p.fora || p.carro) continue; const am = dono && this.amigos(dono, p) && !this.fogoAmigo && p !== dono; if (!am) this.fere(p, dano * f(d) * 0.35, dono); }
    for (const c of this.carros.values()) { const d = Math.hypot(c.x - x, c.z - z); if (d < raio && !c.morto) { c.vida -= dano * f(d); c.mexido = true; this.levados.add(c.id); if (c.vida <= 0) { c.vida = 0; c.morto = this.t; for (const i of [...c.banc]) { const p = i && this.jog.get(i); if (p) { this.desce(p); this.fere(p, 45, dono); } } } } }
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const m = this.T.pedaco(Math.floor(x / TAM) + a, Math.floor(z / TAM) + b); for (const o of m.portas) if (this.T.fechada(o) && Math.hypot(o.x - x, o.z - z) < raio) this.fereporta(o.id, dano); for (const o of [...this.T.porPedaco.get(m.id) || []]) { const d = dist(o, { x, z }); if (d < raio) this.fereObra(o, dano * f(d)); } }
  }

  // ---------- Zumbis ----------
  // Caminho até a pessoa em volta dela. Portas fechadas e obras custam caro, mas dá para quebrar
  fazCampo(p) {
    const N = 76, M = N / 2, ox = Math.floor(p.x) - M, oz = Math.floor(p.z) - M, c = p.campo ??= new Uint16Array(N * N), g = this._g ??= new Uint8Array(N * N); p.cx = ox; p.cz = oz; c.fill(65535); g.fill(0);
    for (let cx = Math.floor(ox / TAM); cx <= Math.floor((ox + N - 1) / TAM); cx++) for (let cz = Math.floor(oz / TAM); cz <= Math.floor((oz + N - 1) / TAM); cz++) {
      const m = this.T.pedaco(cx, cz), G = this.T.grade(m); for (let z = Math.max(oz, m.z0); z < Math.min(oz + N, m.z0 + TAM); z++) for (let x = Math.max(ox, m.x0); x < Math.min(ox + N, m.x0 + TAM); x++) if (G[(z - m.z0) * TAM + x - m.x0]) g[(z - oz) * N + x - ox] = 1;
      const poe = k => { for (let z = Math.floor(k.z0); z <= Math.floor(k.z1 - 0.01); z++) for (let x = Math.floor(k.x0); x <= Math.floor(k.x1 - 0.01); x++) if (x >= ox && z >= oz && x < ox + N && z < oz + N && g[(z - oz) * N + x - ox] !== 1) g[(z - oz) * N + x - ox] = 2; }; for (const o of m.portas) if (this.T.fechada(o)) poe(Terreno.caixaPorta(o)); for (const o of this.T.porPedaco.get(m.id) || []) if (!o.aberto && o.h >= 0.5) poe(o.caixa);
    }
    const B = [], poe = (i, d) => { if (d < c[i]) { c[i] = d; (B[d] ??= []).push(i); } }; poe(M * N + M, 0); for (let d = 0; d < B.length && d < 1400; d++) { const b = B[d]; if (!b) continue; for (const i of b) { if (c[i] !== d) continue; const x = i % N, z = (i - x) / N; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dz) continue; const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= N || Z >= N) continue; const j = Z * N + X; if (g[j] === 1) continue; if (dx && dz && (g[z * N + X] || g[Z * N + x])) continue; poe(j, d + (dx && dz ? 14 : 10) + (g[j] === 2 ? 70 : 0)); } } }
  }
  rumo(z, p) { if (!p.campo) return null; const N = 76, x = Math.floor(z.x) - p.cx, y = Math.floor(z.z) - p.cz; if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1) return null; const c = p.campo; let m = c[y * N + x], r = null; if (m === 65535) m = 65534; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; if (dx && dy && (c[y * N + x + dx] === 65535 || c[(y + dy) * N + x] === 65535)) continue; const v = c[(y + dy) * N + x + dx]; if (v < m) { m = v; r = [p.cx + x + dx + 0.5 - z.x, p.cz + y + dy + 0.5 - z.z]; } } return r; }
  andaZumbis(dt) {
    const g = this.gente().filter(p => p.estado === VIVO), noite = ehNoite(this.hora), L = this.zumbis; this.vez = (this.vez || 0) + 1;
    for (let n = L.length - 1; n >= 0; n--) {
      const z = L[n]; if (!z) continue; const T = ZUMBIS[z.tipo]; z.recarga -= dt; z.tonto -= dt; z.acorda -= dt;
      // Olhar em volta: cada um a cada seis passos
      if ((this.vez + z.id) % 6 === 0) {
        let m = null, md = 1e9; for (const p of g) { const d = dist(p, z); if (d < md) { md = d; m = p; } } z.longe = md;
        const ve = T.ve * (noite ? 0.72 : 1) * (z.dorme ? 0.3 : 1) * (m?.dorme ? 0.4 : 1) * (m?.agacha && !z.alvo ? 0.5 : 1) * (m?.lanterna && noite && !z.alvo ? 1.35 : 1) * (z.alvo ? 1.5 : 1); if (m && T.ve && md < ve && (md < 2.5 || this.T.enxerga(z.x, z.z, m.x, m.z, 1.5))) { if (z.dorme || !z.alvo) { if (md < 40) this.perto(z.x, z.z, 'geme', z.id); } z.dorme = false; z.alvo = m.id; z.larga = this.t + 7; z.acorda = 9; z.som = { x: m.x, z: m.z }; }
        else if (m && !T.ve && md < 1.7) { z.dorme = false; z.alvo = m.id; z.larga = this.t + 2.5; }
        if (z.alvo && (this.t > z.larga || !g.some(p => p.id === z.alvo))) z.alvo = null;
      }
      if (z.dorme) continue; if (z.bate > 0) { z.bate -= dt; if (z.bate <= 0 && z.quer) this.golpeia(z, T); continue; } if (z.tonto > 0) continue;
      const p = z.alvo && this.jog.get(z.alvo); let mx = 0, mz = 0, vel = z.vel, parado = false; const golpe = q => { z.quer = q; z.bate = T.chefe || T.e > 2 ? 0.55 : 0.4; z.recarga = T.e > 2 ? 1.5 : 1.1; };
      if (z.chefe >= 0) this.poderes(z, p, dt);
      if (p && p.estado === VIVO) {
        const car = p.carro && this.carros.get(p.carro), d = dist(p, z), alc = (car ? raioDe(car) + 1 : 0.45) + T.r + 0.45; let dd = d; if (car) dd = Math.min(...rodasDe(car).map(([x, y]) => Math.hypot(x - z.x, y - z.z)));
        if (dd < alc && (car || d < 1 || this.T.enxerga(z.x, z.z, p.x, p.z, 0.9))) { z.yaw = Math.atan2(-(p.x - z.x), -(p.z - z.z)); if (z.recarga <= 0) golpe(car ? ['c', car.id] : ['p', p.id]); continue; }
        if (d < 6 && this.T.enxerga(z.x, z.z, p.x, p.z, 0.9)) { mx = p.x - z.x; mz = p.z - z.z; } else { const r = this.rumo(z, p); if (r) [mx, mz] = r; else { mx = p.x - z.x; mz = p.z - z.z; } } if (z.inv > 0) vel *= 2.4;
      } else if (z.acorda > 0 && z.som) { mx = z.som.x - z.x; mz = z.som.z - z.z; if (Math.hypot(mx, mz) < 1.6) { z.som = null; parado = true; } vel *= 0.85; }
      else { if (z.longe > 90) continue; z.vaga -= dt; if (z.vaga <= 0) { z.vaga = 2 + this.sorte() * 6; z.dir = this.sorte() < 0.45 ? null : this.sorte() * 6.28; } if (z.dir == null) { parado = true; } else { mx = Math.cos(z.dir); mz = Math.sin(z.dir); vel = Math.min(0.75, vel * 0.35); } }
      if (parado) continue; const l = Math.hypot(mx, mz) || 1; mx /= l; mz /= l; let ax = 0, az = 0; for (const o of L) { if (o === z) continue; const dx = z.x - o.x, dz = z.z - o.z; if (dx > 2 || dx < -2 || dz > 2 || dz < -2) continue; const q = dx * dx + dz * dz, m = T.r + ZUMBIS[o.tipo].r + 0.1; if (q < m * m && q > 1e-6) { const k = Math.sqrt(q); ax += dx / k * (m - k) * 3; az += dz / k * (m - k) * 3; } }
      if (naAgua(z.x, z.z)) vel *= 0.45; const x0 = z.x, z0 = z.z; z.yaw += giro(z.yaw, Math.atan2(-mx, -mz)) * Math.min(1, dt * 7); z.x += (mx + ax) * vel * dt; z.z += (mz + az) * vel * dt; const b = this.T.empurra(z, Math.min(0.44, T.r));
      // Empacou: se for porta, obra ou carro no caminho, quebra
      if (Math.hypot(z.x - x0, z.z - z0) < vel * dt * 0.45) z.preso += dt; else z.preso = Math.max(0, z.preso - dt * 2); if (b && z.preso > 0.25 && z.recarga <= 0) { if (b.t === 'porta') { golpe(['d', b.porta]); z.yaw = Math.atan2(-mx, -mz); } else if (b.t === 'obra') { golpe(['o', b.obra]); z.yaw = Math.atan2(-mx, -mz); } } if (z.preso > 2.5) { z.preso = 0; if (!z.alvo) { z.som = null; z.dir = this.sorte() * 6.28; z.vaga = 2; } else { const a = this.sorte() * 6.28; z.x += Math.cos(a) * 0.4; z.z += Math.sin(a) * 0.4; this.T.empurra(z, Math.min(0.44, T.r)); } }
    }
  }
  golpeia(z, T) {
    const [k, i] = z.quer; z.quer = null; if (k === 'p') { const p = this.jog.get(i); if (p && dist(p, z) < 1.2 + T.r + 0.5) this.fere(p, T.dano * (1 + Math.min(this.dia, 12) * 0.03), null); }
    else if (k === 'd') { if (this.T.fechada(this.T.porta(i))) this.fereporta(i, T.bate); } else if (k === 'o') { const o = this.T.obras.get(i); if (o) { this.fereObra(o, T.bate); this.perto(o.x, o.z, 'som', 'bate', o.x, o.z); } }
    else if (k === 'c') { const c = this.carros.get(i); if (c && !c.morto && dist(c, z) < 5) { c.vida -= T.bate * 0.8; this.perto(c.x, c.z, 'som', 'bate', ar(c.x), ar(c.z)); for (const j of c.banc) { const p = j && this.jog.get(j); if (p && this.sorte() < 0.35) this.fere(p, T.dano * 0.4); } if (c.vida <= 0) this.explodeCarro(c); } }
  }
  poderes(z, p, dt) { // chefes correm para cima e chamam os outros
    z.golpeE -= dt; if (z.inv > 0) z.inv -= dt; const q = z.vida / z.cheia; for (const m of [0.66, 0.33]) if (q < m && !(z.gritou <= m)) { z.gritou = m; this.perto(z.x, z.z, 'grito', z.id); for (let i = 0; i < 5 && this.zumbis.length < TETO_Z; i++) { const a = this.sorte() * 6.28, n = this.nasce(i === 0 ? 1 : 0, z.x + Math.cos(a) * 9, z.z + Math.sin(a) * 9); if (n && p) { n.alvo = p.id; n.larga = this.t + 15; n.acorda = 15; } } return; }
    if (z.golpeE <= 0 && p && dist(p, z) > 4 && dist(p, z) < 26) { z.golpeE = 8; z.inv = 1.1; this.perto(z.x, z.z, 'investe', z.id); }
  }

  // ---------- O que vai para a tela de cada um ----------
  // Números pequenos, contados a partir de um ponto perto da pessoa. Quem está longe ou parado vai menos vezes: a rede fica leve.
  retrato(id) {
    const eu = this.jog.get(id); if (!eu) return null; const bx = Math.round(eu.x / TAM) * TAM, bz = Math.round(eu.z / TAM) * TAM, X = v => Math.round((v - bx) * 50), Y = v => Math.round((v - bz) * 50), A = v => Math.round(((v % 6.28319 + 6.28319) % 6.28319) * 30), pt = o => Math.abs(o.x - eu.x) < VE && Math.abs(o.z - eu.z) < VE, P = [], Z = [], C = [], n = eu.quadro = (eu.quadro || 0) + 1; let chefe = null;
    for (const p of this.jog.values()) if (p === eu || pt(p) || eu.aliados.has(p.id)) { const a = p.mao < 2 ? p.armas[p.mao]?.id : p.mao === 2 ? p.perto : p.bomba; P.push([p.id, X(p.x), Y(p.z), A(p.yaw), Math.ceil(p.vida), p.estado, a || 'maos', (p.fora ? 1 : 0) | (p.usa && p.prog > 0 ? 2 : 0) | (p.dorme ? 4 : 0) | (p.rec > 0 ? 8 : 0) | (eu.aliados.has(p.id) ? 16 : 0) | (p.mao > 1 ? 32 : 0) | (p.torre ? 64 : 0) | (p.mira ? 128 : 0) | (p.agacha ? 256 : 0) | (p.corte ? 512 : 0) | (p.lanterna ? 1024 : 0), p.carro || 0, p.banco, p.estado ? Math.ceil(p.sangra) : 0, numEq(p.eq), costas(p), p.pitch || 0]); }
    for (const z of this.zumbis) if (pt(z)) { const d = Math.abs(z.x - eu.x) + Math.abs(z.z - eu.z), pula = z.dorme ? 12 : d > 90 ? 4 : d > 50 ? 2 : 1; if ((n + z.id) % pula === 0) Z.push(z.id, z.tipo + (z.bate > 0 ? 8 : 0) + (z.dorme ? 16 : 0) + (z.alvo ? 32 : 0) + (z.chefe + 1) * 64, X(z.x), Y(z.z), A(z.yaw), Math.max(1, Math.round(z.vida / z.cheia * 99))); if (z.chefe >= 0 && dist(z, eu) < 70) chefe = [z.chefe, Math.max(1, Math.round(z.vida / z.cheia * 1000)), z.alvo ? 1 : 0]; }
    for (const k of this.carros.values()) if (pt(k) && (k.banc[0] || k.id === eu.carro || Math.abs(k.v) > 0.1 || (n + k.id) % 24 === 0 || eu.verC?.get(k.id) !== k.tranca * 1e6 + Math.round(k.vida) * 200 + Math.round(k.gas))) { (eu.verC ??= new Map()).set(k.id, k.tranca * 1e6 + Math.round(k.vida) * 200 + Math.round(k.gas)); C.push(k.id, k.tipo, X(k.x), Y(k.z), A(k.yaw), Math.round(k.v * 10), Math.round(Math.max(0, k.vida)), Math.round(k.gas), k.cor, (k.tranca ? 1 : 0) | (k.morto ? 2 : 0) | (k.banc[0] ? 4 : 0) | k.banc.filter(Boolean).length * 8); }
    const r = { t: Math.round(this.t * 1000), o: [bx, bz], h: Math.round(this.hora * 100), d: this.dia, p: P, z: Z, c: C, n: [Math.ceil(eu.fome), Math.ceil(eu.sede), Math.ceil(eu.sono), Math.round(eu.prog * 100), ar(eu.rec), eu.mao < 2 && eu.armas[eu.mao] ? eu.armas[eu.mao].pente : -1], k: chefe, s: this.soltos.filter(pt).map(o => [o.id, o.x, o.z, o.caixa ? 2 : o.nome ? 1 : 0, o.nome]), b: this.bombas.filter(pt).map(b => [b.id, b.t, X(b.x), Y(b.z), Math.round(b.h * 50)]) };
    if (eu.mandou !== eu.v) { eu.mandou = eu.v; r.eu = { inv: eu.inv, eq: eu.eq, corte: eu.corte > 0 ? 1 : 0, perna: eu.perna, febre: eu.febre, frio: eu.frio >= 60 ? 1 : 0, armas: eu.armas, perto: eu.perto, mao: eu.mao, bomba: eu.bomba, mapas: eu.mapas, aliados: [...eu.aliados], carro: eu.carro, banco: eu.banco, torre: eu.torre || 0, dorme: eu.dorme, cama: eu.cama, chefes: this.chefes.map(c => c.vencido ? 1 : 0), abates: eu.abates }; }
    return r;
  }
  placar() { return [...this.jog.values()].map(p => ({ id: p.id, nome: p.nome, abates: p.abates, chefes: p.chefes, reviveu: p.reviveu, caiu: p.caiu, km: ar(p.km) })); }

  // ---------- Guardar e abrir o mundo ----------
  ficha(p) { const r = {}; for (const k of ['x', 'z', 'vida', 'fome', 'sede', 'sono', 'inv', 'eq', 'uso', 'corte', 'perna', 'febre', 'armas', 'perto', 'bomba', 'mapas', 'cama', 'abates', 'chefes', 'reviveu', 'caiu', 'km']) r[k] = structuredClone(p[k]); r.x = ar(p.x); r.z = ar(p.z); return r; }
  salva() { const gente = { ...this.antigos }; for (const p of this.jog.values()) gente[p.nome.toLowerCase()] = this.ficha(p); return { v: 2, jogo: 'vigilia-sp', diaCaixa: this.diaCaixa || 1, hora: ar(this.hora), dia: this.dia, berco: this.berco, gente, chefes: this.chefes.map(c => ({ vivo: c.vivo, volta: c.volta, vencido: !!c.vencido })), abertas: [...this.T.abertas].slice(-1500), quebradas: [...this.T.quebradas].slice(-1500), destrancadas: [...this.destrancadas].slice(-1500), vazios: [...this.vazios.keys()].slice(-2500), levados: [...this.levados].slice(-800), obras: [...this.T.obras.values()].map(o => ({ t: o.t, x: o.x, z: o.z, r: o.r, vida: Math.round(o.vida), nivel: o.nivel, nomeDono: o.nomeDono, aberto: o.aberto, tem: o.tem })), carros: [...this.carros.values()].filter(c => c.mexido && !c.morto).map(c => ({ id: c.id, tipo: c.tipo, x: ar(c.x), z: ar(c.z), yaw: ar(c.yaw), vida: Math.round(c.vida), gas: Math.round(c.gas), tranca: c.tranca, cor: c.cor, mala: c.mala })) }; }
  carrega(s) {
    if (!s || s.jogo !== 'vigilia-sp') return; const n = (v, a, b, d) => typeof v === 'number' && Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d, ids = L => (Array.isArray(L) ? L : []).filter(Number.isInteger); this.hora = n(s.hora, 0, 23.99, 7.5); this.dia = Math.floor(n(s.dia, 1, 9999, 1)); this.diaCaixa = Math.floor(n(s.diaCaixa, 1, 9999, 1)); this.berco = Math.floor(n(s.berco, 0, CIDADES.length - 1, this.berco));
    this.T.abertas = new Set(ids(s.abertas)); this.T.quebradas = new Set(ids(s.quebradas)); this.destrancadas = new Set(ids(s.destrancadas)); this.vazios = new Map(ids(s.vazios).map(i => [i, 0])); this.levados = new Set(ids(s.levados)); (s.chefes || []).slice(0, CHEFES.length).forEach((c, i) => { this.chefes[i].vivo = c.vivo !== false; this.chefes[i].volta = n(c.volta, 0, 99999, 0); this.chefes[i].vencido = !!c.vencido; });
    const limpa = o => { const r = {}; for (const [k, q] of Object.entries(o || {})) if (existe(k) && Number.isInteger(q) && q > 0) r[k] = Math.min(q, 999); return r; };
    for (const o of (Array.isArray(s.obras) ? s.obras : []).slice(0, 900)) { const O = o && Object.hasOwn(OBRAS, o.t) ? OBRAS[o.t] : null; if (!O || !Number.isFinite(o.x + o.z)) continue; const q = { id: this.obraN++, t: o.t, x: o.x, z: o.z, r: o.r ? 1 : 0, w: O.w, d: O.d, h: O.h, vida: n(o.vida, 1, O.vida2 || O.vida, O.vida), nivel: o.nivel ? 1 : 0, dono: '', nomeDono: String(o.nomeDono || '').slice(0, 14), aberto: !!o.aberto }; if (O.guarda) q.tem = limpa(o.tem); this.T.poeObra(q); }
    for (const c of (Array.isArray(s.carros) ? s.carros : []).slice(0, 200)) if (CARROS[LISTA_CARROS[c?.tipo]] && Number.isInteger(c.id) && Number.isFinite(c.x + c.z)) { this.carros.set(c.id, { id: c.id, tipo: c.tipo, x: c.x, z: c.z, yaw: n(c.yaw, -99, 99, 0), v: 0, mala: c.mala ? limpa(c.mala) : undefined, vida: n(c.vida, 1, 999, 200), gas: n(c.gas, 0, 100, 30), tranca: c.tranca ? 1 : 0, cor: n(c.cor, 0, 0xffffff, 0x5c7d95), banc: [], mexido: true }); this.levados.add(c.id); }
    for (const [k, f] of Object.entries(s.gente || {}).slice(0, 60)) if (f && Number.isFinite(f.x + f.z)) this.antigos[k.slice(0, 14)] = { x: f.x, z: f.z, vida: n(f.vida, 1, 100, 80), fome: n(f.fome, 0, 100, 60), sede: n(f.sede, 0, 100, 60), sono: n(f.sono, 0, 100, 80), inv: limpa(f.inv), ...vestido(f, s.v), armas: [0, 1].map(i => { const a = f.armas?.[i]; if (!a || !Object.hasOwn(FOGO, a.id)) return null; const pc = {}; for (const [l, q] of Object.entries(a.pecas || {})) if (existe(q) && PECAS[q]?.lugar === l) pc[l] = q; return { id: a.id, pente: Math.floor(n(a.pente, 0, conta(a.id, pc).pente, 0)), pecas: pc }; }), perto: Object.hasOwn(PERTO, f.perto) ? f.perto : 'maos', bomba: f.bomba && Object.hasOwn(BOMBAS, f.bomba) ? f.bomba : null, mapas: ids(f.mapas).filter(i => i >= 0 && i < CIDADES.length), cama: f.cama && Number.isFinite(f.cama.x + f.cama.z) ? { x: f.cama.x, z: f.cama.z } : null, abates: n(f.abates, 0, 1e6, 0), chefes: n(f.chefes, 0, 1e4, 0), reviveu: n(f.reviveu, 0, 1e5, 0), caiu: n(f.caiu, 0, 1e5, 0), km: n(f.km, 0, 1e6, 0) };
  }
}
