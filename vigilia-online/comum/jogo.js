// Regras do Última Vigília. Este arquivo roda igual no servidor (online) e no navegador (jogo local).
import { ABRIGO, ALT, CHEGADAS, COMECO, ENTRADAS, GERADOR, LARG, LIM, POSTOS, caixas, casaDe, casas, coletas, empurra, enxerga, grade, tranca } from './mapa.js';

export const MAX_JOGADORES = 8, NOITES = 5, VIDA = 100;
export const VEL = { anda: 4.3, corre: 6.6, caido: 0.9 };
export const ARMAS = [
  { nome: 'Pistola', dano: 30, alc: 24, cad: 0.3, alvos: 1, custo: 0 },
  { nome: 'Espingarda', dano: 46, alc: 13, cad: 0.75, alvos: 4, custo: 10 },
  { nome: 'Rifle', dano: 34, alc: 32, cad: 0.13, alvos: 1, custo: 18 },
];
export const TACO = { dano: 38, alc: 2.3, cad: 0.55, alvos: 3 };
export const TIPOS_Z = [
  { nome: 'andarilho', vida: 70, vel: 2.15, dano: 12, bate: 12, r: 0.38, e: 1 },
  { nome: 'corredor', vida: 48, vel: 4.7, dano: 10, bate: 9, r: 0.34, e: 0.94 },
  { nome: 'bruto', vida: 360, vel: 1.6, dano: 30, bate: 45, r: 0.62, e: 1.5 },
];
export const NIVEIS_B = [0, 100, 180, 280];     // quanto aguenta cada nível de barricada
export const FASES = { dia: 0, noite: 1, fim: 2 };
const VIVO = 0, CAIDO = 1, MORTO = 2;
const TETO_Z = 42;                              // zumbis ao mesmo tempo, para continuar leve
const arred = v => Math.round(v * 100) / 100;
const giro = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

// Anda e bate nas paredes. O navegador usa isto para o próprio jogador, e o servidor confere.
export function anda(p, mx, mz, vel, dt) {
  const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
  const passos = Math.max(1, Math.ceil(vel * dt / 0.3));
  for (let i = 0; i < passos; i++) { p.x += mx * vel * dt / passos; p.z += mz * vel * dt / passos; empurra(p, 0.35); }
}

// O que o botão "usar" faz aqui? v: { rec:[m,s,c], barr:[[vida,max,nivel]], loot:[qtd], ger, jog:[{id,x,z,estado}] }
export function acaoPerto(v, eu) {
  if (eu.estado !== VIVO) return null;
  const d = (x, z) => Math.hypot(eu.x - x, eu.z - z);
  let melhor = null, dist = 2.1;
  for (const o of v.jog) if (o.id !== eu.id && o.estado === CAIDO && d(o.x, o.z) < dist) { dist = d(o.x, o.z); melhor = { k: 'reviver', i: o.id, t: `Reanimar ${o.nome}`, s: 2.4, pode: true }; }
  if (melhor) return melhor;
  dist = 2.2;
  ENTRADAS.forEach((e, i) => {
    const k = d(e.x, e.z); if (k >= dist) return; const [vida, max, nivel] = v.barr[i];
    if (vida < max) { dist = k; melhor = { k: 'barr', i, t: 'Reforçar barricada', custo: [1, 0, 0], s: 0.6 }; }
    else if (nivel < 3) { dist = k; melhor = { k: 'nivel', i, t: nivel === 1 ? 'Pôr chapa de metal' : 'Pôr chapa dupla', custo: [2, 4, 0], s: 1.2 }; }
  });
  if (!melhor) POSTOS.forEach((o, i) => {
    const k = d(o.x, o.z); if (k >= o.r) return;
    if (o.t === 'gerador' && v.ger < 100) melhor = { k: 'gerador', i, t: 'Consertar gerador', custo: [0, 2, 0], s: 0.9 };
    else if (o.t === 'arma' && eu.arma < 2) melhor = { k: 'arma', i, t: `Montar ${ARMAS[eu.arma + 1].nome.toLowerCase()}`, custo: [0, ARMAS[eu.arma + 1].custo, 0], s: 1.6 };
    else if (o.t === 'balas') melhor = eu.balas < 120 ? { k: 'balas', i, t: 'Fazer 10 balas', custo: [0, 2, 0], s: 0.7 } : null;
    else if (o.t === 'mesa' && eu.vida < eu.max) melhor = { k: 'mesa', i, t: 'Comer', custo: [0, 0, 1], s: 0.8 };
  });
  if (!melhor) { dist = 2.7; coletas.forEach((c, i) => { const k = d(c.x, c.z); if (v.loot[i] > 0 && k < dist) { dist = k; melhor = { k: 'pegar', i, t: ['Pegar madeira', 'Pegar sucata', 'Pegar comida'][c.tipo], s: 0.75 }; } }); }
  if (melhor) melhor.pode = !melhor.custo || melhor.custo.every((q, i) => v.rec[i] >= q);
  return melhor;
}

export class Jogo {
  constructor({ fogoAmigo = false, noites = NOITES, dia = 80, sorte = Math.random } = {}) {
    Object.assign(this, { fogoAmigo, noites, duraDia: dia, sorte, t: 0, fase: FASES.dia, noite: 1, resta: dia + 15, onda: 0, ondas: 0, venceu: false });
    this.rec = [6, 2, 2]; this.ger = 100; this.jog = new Map(); this.zumbis = []; this.ev = []; this.prox = 1; this.fila = []; this.espera = 0; this.semCampo = 0;
    this.barr = ENTRADAS.map(() => [50, NIVEIS_B[1], 1]); this.loot = coletas.map(c => c.max);
    this.campo = new Uint16Array(LARG * ALT).fill(65535);
  }
  diz(...e) { this.ev.push(e); }
  ativos() { return [...this.jog.values()].filter(p => !p.fora); }

  entra(id, nome, cor) {
    const [x, z] = COMECO[this.jog.size % COMECO.length];
    const p = { id, nome, cor, x, z, yaw: 0, vida: VIDA, max: VIDA, estado: VIVO, arma: 0, balas: 26, usa: false, atira: false, corre: false, anda: 0, prog: 0, chave: '', recarga: 0, sangra: 0, folego: 1, fora: false, credito: 1, visto: this.t,
      abates: 0, reviveu: 0, pegou: 0, caiu: 0, modo: 0 };
    this.jog.set(id, p); return p;
  }
  sai(id) { this.jog.delete(id); }

  // O que o jogador está fazendo agora. A posição vem do aparelho dele, e aqui só passa o que dá para andar.
  entrada(id, e) {
    const p = this.jog.get(id); if (!p || !e || this.fase === FASES.fim) return;
    const n = v => typeof v === 'number' && Number.isFinite(v) ? v : 0;
    p.yaw = n(e.yaw) % (Math.PI * 2); p.usa = e.usa === true; p.atira = e.atira === true; p.modo = e.modo === 1 ? 1 : 0; p.alvo = Number.isInteger(e.alvo) ? e.alvo : 0;
    if (p.estado === MORTO) return;
    const v = p.estado === CAIDO ? VEL.caido : VEL.corre, dx = n(e.x) - p.x, dz = n(e.z) - p.z, d = Math.hypot(dx, dz);
    if (!d) return;
    const pode = Math.min(d, p.credito * v * 1.25 + 0.05); p.credito = Math.max(0, p.credito - d / (v * 1.25));
    const passos = Math.ceil(pode / 0.3); for (let i = 0; i < passos; i++) { p.x += dx / d * pode / passos; p.z += dz / d * pode / passos; empurra(p, 0.34); }
    p.anda = this.t; p.corre = e.corre === true;
  }

  passo(dt) {
    if (this.fase === FASES.fim) return;
    this.t += dt; this.resta -= dt;
    for (const p of this.jog.values()) this.jogador(p, dt);
    if (this.fase === FASES.dia) { if (this.resta <= 0) this.anoitece(); } else this.cuidaDaNoite(dt);
    if (this.zumbis.length) { this.semCampo -= dt; if (this.semCampo <= 0) { this.semCampo = 0.35; this.fazCampo(); } this.andaZumbis(dt); }
    const gente = this.ativos();
    if (gente.length && gente.every(p => p.estado !== VIVO && !(p.estado === CAIDO && p.levanta))) this.acaba(false, 'O grupo inteiro caiu.');
    else if (this.ger <= 0) this.acaba(false, 'O gerador foi destruído e o abrigo ficou no escuro.');
  }

  // ---------- Dia e noite ----------
  anoitece() {
    this.fase = FASES.noite; this.resta = 150; this.onda = 0; this.ondas = 2 + Math.floor(this.noite / 2); this.espera = 2.5; this.fila = [];
    const n = Math.max(1, this.ativos().length), total = Math.round((8 + 7 * this.noite) * (0.48 + 0.44 * n)); this.porOnda = Math.max(2, Math.round(total / this.ondas));
    this.diz('fase', FASES.noite, this.noite);
  }
  novaOnda() {
    this.onda++; this.diz('onda', this.onda, this.ondas);
    const lados = [0, 1, 2].map(() => CHEGADAS[Math.floor(this.sorte() * CHEGADAS.length)]);
    for (let i = 0; i < this.porOnda; i++) {
      const s = this.sorte(); let tipo = 0;
      if (this.noite >= 2 && s < 0.12 + this.noite * 0.045) tipo = 1;
      if (this.noite >= 3 && i % 11 === 0) tipo = 2;
      this.fila.push([tipo, lados[i % (this.noite < 2 ? 1 : this.noite < 4 ? 2 : 3)]]);
    }
  }
  cuidaDaNoite(dt) {
    this.espera -= dt;
    if (this.fila.length) { this.conta = (this.conta || 0) - dt; if (this.conta <= 0 && this.zumbis.length < TETO_Z) { this.conta = Math.max(0.16, 0.5 - this.ativos().length * 0.05); const [tipo, [x, z]] = this.fila.shift(); this.zumbi(tipo, x + (this.sorte() - 0.5) * 3, z + (this.sorte() - 0.5) * 3); } }
    else if (this.onda < this.ondas && (this.espera <= 0 || this.onda && !this.zumbis.length && this.espera < 20)) { this.novaOnda(); this.espera = 21; }
    else if (this.onda >= this.ondas && !this.zumbis.length || this.resta <= 0) this.amanhece();
  }
  amanhece() {
    for (const z of this.zumbis) this.diz('morte', z.id, arred(z.x), arred(z.z), z.tipo, 0);
    this.zumbis = []; this.fila = [];
    if (this.noite >= this.noites) return this.acaba(true, 'O dia nasceu e o resgate chegou.');
    this.noite++; this.fase = FASES.dia; this.resta = this.duraDia;
    // Cada pessoa come uma comida ao acordar. Se faltar, passa o dia mais fraca.
    for (const p of this.jog.values()) {
      const come = this.rec[2] > 0; if (come) this.rec[2]--; p.max = come ? VIDA : 65;
      if (p.estado !== VIVO) { [p.x, p.z] = COMECO[0]; p.vida = 50; p.volta = true; } else p.vida = Math.min(p.max, p.vida + 25);
      p.vida = Math.min(p.vida, p.max); p.estado = VIVO; p.folego = 1; p.levanta = 0; p.balas = Math.max(p.balas, 14); if (!come) this.diz('fome', p.id);
    }
    this.loot = this.loot.map((q, i) => Math.min(coletas[i].max, q + 1 + Math.floor(this.sorte() * 2)));
    // De dia, alguns zumbis ficam perdidos dentro das casas
    const n = Math.min(6, 1 + this.noite); for (let i = 0; i < n; i++) { const c = casas[Math.floor(this.sorte() * casas.length)]; this.zumbi(0, (c.x0 + c.x1) / 2, (c.z0 + c.z1) / 2 + 1.2 * (this.sorte() - 0.5), true); }
    this.diz('fase', FASES.dia, this.noite);
  }
  acaba(venceu, motivo) { if (this.fase === FASES.fim) return; this.venceu = venceu; this.motivo = motivo; this.fase = FASES.fim; this.diz('fim', venceu, motivo); }

  // ---------- Jogadores ----------
  jogador(p, dt) {
    p.credito = Math.min(1, p.credito + dt); p.recarga -= dt;
    if (p.fora) return;
    if (p.estado === CAIDO) {
      if (p.levanta) { p.levanta -= dt; if (p.levanta <= 0) { p.levanta = 0; this.levanta(p, 40); } return; }
      if (!p.sendoAjudado || this.t - p.sendoAjudado > 0.3) { p.sangra -= dt; if (p.sangra <= 0) { p.estado = MORTO; this.diz('morreu', p.id); } }
      return;
    }
    if (p.estado !== VIVO) return;
    // usar: segura o botão até completar
    const a = p.usa ? acaoPerto(this.visao(), p) : null, chave = a ? a.k + a.i : '';
    if (chave !== p.chave) { p.chave = chave; p.prog = 0; }
    if (a) {
      if (!a.pode) { if (!p.avisado || this.t - p.avisado > 1.5) { p.avisado = this.t; this.diz('falta', p.id, a.custo); } p.prog = 0; }
      else { if (a.k === 'reviver') { const o = this.jog.get(a.i); if (o) o.sendoAjudado = this.t; } p.prog += dt / a.s; if (p.prog >= 1) { p.prog = 0; this.faz(p, a); } }
    }
    if (p.atira && p.recarga <= 0) this.ataca(p);
  }
  visao() { return { rec: this.rec, barr: this.barr, loot: this.loot, ger: this.ger, jog: [...this.jog.values()] }; }
  faz(p, a) {
    if (a.custo) a.custo.forEach((q, i) => this.rec[i] -= q);
    const b = this.barr[a.i];
    if (a.k === 'reviver') { const o = this.jog.get(a.i); if (o && o.estado === CAIDO) { this.levanta(o, 50); p.reviveu++; this.diz('salvou', p.id, o.id); } }
    else if (a.k === 'barr') { b[0] = Math.min(b[1], b[0] + 25); this.diz('reforco', a.i, p.id); }
    else if (a.k === 'nivel') { b[2]++; b[1] = NIVEIS_B[b[2]]; b[0] = b[1]; this.diz('reforco', a.i, p.id); }
    else if (a.k === 'gerador') { this.ger = Math.min(100, this.ger + 20); this.diz('reforco', -1, p.id); }
    else if (a.k === 'arma') { p.arma++; p.balas += 20; this.diz('arma', p.id, p.arma); }
    else if (a.k === 'balas') { p.balas = Math.min(120, p.balas + 10); this.diz('balas', p.id); }
    else if (a.k === 'mesa') { p.vida = Math.min(p.max, p.vida + 45); this.diz('comeu', p.id); }
    else if (a.k === 'pegar') { const c = coletas[a.i], q = 2 + (this.sorte() < 0.4 ? 1 : 0); this.loot[a.i]--; this.rec[c.tipo] += q; p.pegou += q; this.diz('pegou', p.id, c.tipo, q); }
  }
  levanta(p, vida) { p.estado = VIVO; p.vida = Math.min(p.max, vida); p.protegido = this.t + 1.5; this.diz('levantou', p.id); }
  fere(p, dano) {
    if (p.estado !== VIVO || p.protegido > this.t) return;
    p.vida -= dano; p.prog = 0; this.diz('ferido', p.id, Math.round(dano));
    if (p.vida > 0) return;
    p.vida = 0; p.estado = CAIDO; p.sangra = 30; p.caiu++; p.levanta = 0;
    // Sozinho, a pessoa se levanta sem ajuda uma vez por noite
    if (this.ativos().length === 1 && p.folego > 0) { p.folego--; p.levanta = 4; }
    this.diz('caiu', p.id, p.levanta ? 1 : 0);
  }

  ataca(p) {
    const taco = p.modo === 1 || p.balas <= 0, a = taco ? TACO : ARMAS[p.arma]; p.recarga = a.cad;
    if (!taco) p.balas--;
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), cone = taco ? 1.05 : a.alvos > 1 ? 0.3 : 0.42, certos = [];
    for (const z of this.zumbis) {
      const dx = z.x - p.x, dz = z.z - p.z, d = Math.hypot(dx, dz), r = TIPOS_Z[z.tipo].r; if (d - r > a.alc) continue;
      const ang = Math.abs(Math.atan2(dx * fz - dz * fx, dx * fx + dz * fz)), folga = Math.atan2(r + 0.12, d);
      if (d > 0.9 && ang > cone + folga) continue;
      // Tiro certeiro: o alvo que a pessoa estava mirando, ou quem está bem na frente
      if (!taco && a.alvos === 1 && z.id !== p.alvo && ang > folga) continue;
      if (d > 1 && !enxerga(p.x, p.z, z.x, z.z)) continue;
      certos.push([a.alvos === 1 && z.id === p.alvo ? -1 : d, z, d]);
    }
    certos.sort((x, y) => x[0] - y[0]);
    let alvos = certos.slice(0, a.alvos), fim = alvos.length ? alvos[0][2] : a.alc;
    // Fogo amigo: um colega na linha do tiro leva no lugar do zumbi
    if (this.fogoAmigo) {
      let c = null, cd = fim; const mira = alvos[0] ? Math.atan2(-(alvos[0][1].x - p.x), -(alvos[0][1].z - p.z)) : p.yaw, mx = -Math.sin(mira), mz = -Math.cos(mira);
      for (const o of this.jog.values()) { if (o === p || o.fora || o.estado !== VIVO) continue; const dx = o.x - p.x, dz = o.z - p.z, f = dx * mx + dz * mz, l = Math.abs(dx * mz - dz * mx); if (f > 0.2 && f < cd && l < (taco ? 0.8 : 0.42) && enxerga(p.x, p.z, o.x, o.z)) { c = o; cd = f; } }
      if (c) { this.diz(taco ? 'taco' : 'tiro', p.id, arred(c.x), arred(c.z), p.arma); this.fere(c, a.dano * 0.4); return; }
    }
    const [tx, tz] = alvos.length ? [alvos[0][1].x, alvos[0][1].z] : [p.x + fx * a.alc, p.z + fz * a.alc];
    this.diz(taco ? 'taco' : 'tiro', p.id, arred(tx), arred(tz), p.arma);
    for (const [, z, d] of alvos) {
      const dano = a.dano * (a.alvos > 1 && !taco ? Math.max(0.35, 1 - d / a.alc * 0.7) : 1); z.vida -= dano; z.acorda = true; z.tonto = taco ? 0.35 : 0.12;
      const l = Math.max(0.3, Math.hypot(z.x - p.x, z.z - p.z)), k = (taco ? 0.55 : 0.16) / TIPOS_Z[z.tipo].e; z.x += (z.x - p.x) / l * k; z.z += (z.z - p.z) / l * k; empurra(z, TIPOS_Z[z.tipo].r);
      if (z.vida <= 0) { p.abates++; this.zumbis.splice(this.zumbis.indexOf(z), 1); this.diz('morte', z.id, arred(z.x), arred(z.z), z.tipo, p.id); } else this.diz('dano', z.id, Math.round(dano));
    }
  }

  // ---------- Zumbis ----------
  zumbi(tipo, x, z, dorme = false) {
    const t = TIPOS_Z[tipo], p = empurra({ x, z }, t.r), forca = 1 + (this.noite - 1) * 0.13;
    this.zumbis.push({ id: this.prox++ % 30000 + 1, tipo, x: p.x, z: p.z, yaw: this.sorte() * 6.28, vida: t.vida * forca, cheia: t.vida * forca, vel: t.vel * (0.85 + this.sorte() * 0.35) * (1 + this.noite * 0.03), bate: 0, recarga: 0, tonto: 0, acorda: !dorme, parado: 0 });
  }
  // Distância de cada casa da grade até o alvo mais perto. Os zumbis só descem esse "morro".
  fazCampo() {
    const c = this.campo, baldes = [], poe = (i, d) => { if (d < c[i]) { c[i] = d; (baldes[d] ??= []).push(i); } }; c.fill(65535);
    for (const p of this.jog.values()) if (!p.fora && p.estado === VIVO) poe(casaDe(p.x, p.z), 0);
    poe(casaDe(GERADOR.x, GERADOR.z + 1.4), 60);
    for (let d = 0; d < baldes.length && d < 4000; d++) {
      const b = baldes[d]; if (!b) continue;
      for (const i of b) {
        if (c[i] !== d) continue; const x = i % LARG, z = (i - x) / LARG;
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dz) continue; const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= LARG || Z >= ALT) continue;
          const j = Z * LARG + X, g = grade[j]; if (g === 1) continue;
          if (dx && dz && (grade[z * LARG + X] === 1 || grade[Z * LARG + x] === 1)) continue;
          poe(j, d + (dx && dz ? 14 : 10) + (g > 1 && this.barr[g - 2][0] > 0 ? 25 + Math.round(this.barr[g - 2][0] / 5) : 0));
        }
      }
    }
  }
  rumo(z) {
    const x = Math.floor(z.x + LIM.x), y = Math.floor(z.z + LIM.z); let m = this.campo[casaDe(z.x, z.z)], r = null;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue; const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= LARG || Y >= ALT) continue;
      if (dx && dy && (grade[y * LARG + X] === 1 || grade[Y * LARG + x] === 1)) continue;
      const v = this.campo[Y * LARG + X]; if (v < m) { m = v; r = [X - LIM.x + 0.5 - z.x, Y - LIM.z + 0.5 - z.z]; }
    }
    return r;
  }
  andaZumbis(dt) {
    const gente = this.ativos().filter(p => p.estado === VIVO), L = this.zumbis, presas = tranca.filter((_, i) => this.barr[i][0] > 0);
    for (const z of L) {
      const t = TIPOS_Z[z.tipo]; z.recarga -= dt; z.tonto -= dt;
      let alvo = null, d = 99; for (const p of gente) { const k = Math.hypot(p.x - z.x, p.z - z.z); if (k < d) { d = k; alvo = p; } }
      if (!z.acorda) { if (alvo && d < 9 && enxerga(z.x, z.z, alvo.x, alvo.z)) { z.acorda = true; this.diz('geme', z.id); } else continue; }
      // Golpe em andamento: acerta quem ainda estiver perto
      if (z.bate > 0) {
        z.bate -= dt;
        if (z.bate <= 0 && z.quer) {
          const [k, i] = z.quer; z.quer = null;
          if (k === 'p') { const p = this.jog.get(i); if (p && Math.hypot(p.x - z.x, p.z - z.z) < 1.45 + t.r) this.fere(p, t.dano * (1 + this.noite * 0.05)); }
          else if (k === 'b') { const b = this.barr[i]; if (b[0] > 0) { b[0] = Math.max(0, b[0] - t.bate); this.diz('bate', i); if (!b[0]) { if (b[2] > 1) { b[2]--; b[1] = NIVEIS_B[b[2]]; } this.diz('quebrou', i); this.semCampo = 0; } } }
          else { this.ger = Math.max(0, this.ger - t.bate * 0.45); this.diz('bate', -1); }
        }
        continue;
      }
      if (z.tonto > 0) continue;
      const pronto = z.recarga <= 0, golpe = quer => { z.quer = quer; z.bate = 0.42; z.recarga = 1.15; };
      let mx = 0, mz = 0;
      if (alvo && d < 0.85 + t.r + 0.35 && !this.separa(z, alvo, presas)) { z.yaw = Math.atan2(-(alvo.x - z.x), -(alvo.z - z.z)); if (pronto) golpe(['p', alvo.id]); continue; }
      if (alvo && d < 7 && enxerga(z.x, z.z, alvo.x, alvo.z, 0.9) && !this.separa(z, alvo, presas)) { mx = alvo.x - z.x; mz = alvo.z - z.z; }
      else {
        const gx = GERADOR.x - z.x, gz = GERADOR.z - z.z; if (Math.hypot(gx, gz) < 1.75) { z.yaw = Math.atan2(-gx, -gz); if (pronto) golpe(['g']); continue; }
        // Encostou em uma barricada que está no caminho?
        const e = ENTRADAS.findIndex((o, i) => this.barr[i][0] > 0 && Math.hypot(o.x - z.x, o.z - z.z) < 1.55 + t.r * 0.5);
        const r = this.rumo(z);
        if (e >= 0) { const o = ENTRADAS[e], ox = o.x - z.x, oz = o.z - z.z; if (!r || r[0] * ox + r[1] * oz > -0.05) { z.yaw = Math.atan2(-ox, -oz); if (pronto) golpe(['b', e]); continue; } }
        if (!r) continue; [mx, mz] = r;
      }
      const l = Math.hypot(mx, mz) || 1; mx /= l; mz /= l;
      // Um não entra dentro do outro
      let ax = 0, az = 0; for (const o of L) { if (o === z) continue; const dx = z.x - o.x, dz = z.z - o.z, q = dx * dx + dz * dz, m = t.r + TIPOS_Z[o.tipo].r + 0.12; if (q < m * m && q > 1e-6) { const k = Math.sqrt(q); ax += dx / k * (m - k) * 3; az += dz / k * (m - k) * 3; } }
      z.yaw += giro(z.yaw, Math.atan2(-mx, -mz)) * Math.min(1, dt * 7);
      z.x += (mx + ax) * z.vel * dt; z.z += (mz + az) * z.vel * dt; empurra(z, Math.min(t.r, 0.42)); if (presas.length) empurra(z, 0.3, presas);
    }
  }
  // Tem barricada de pé entre os dois?
  separa(a, b, presas) {
    for (const c of presas) { const n = 6; for (let i = 1; i < n; i++) { const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n; if (x > c.x0 && x < c.x1 && z > c.z0 - 0.15 && z < c.z1 + 0.15) return true; } }
    return false;
  }

  // ---------- O que vai para as telas ----------
  retrato() {
    const c = v => Math.round(v * 100);
    return { t: Math.round(this.t * 1000), f: this.fase, r: Math.max(0, Math.round(this.resta)), n: this.noite, N: this.noites, o: [this.onda, this.ondas, this.fila.length + this.zumbis.length], s: this.rec, g: Math.round(this.ger), b: this.barr.map(b => [Math.round(b[0]), b[1], b[2]]), l: this.loot.join(''),
      p: [...this.jog.values()].map(p => [p.id, c(p.x), c(p.z), c(p.yaw), Math.ceil(p.vida), p.max, p.estado, p.arma, p.balas, Math.round(p.prog * 100), p.estado === CAIDO ? Math.ceil(p.levanta || p.sangra) : 0, (p.fora ? 1 : 0) | (p.modo ? 2 : 0) | (p.usa && p.prog > 0 ? 4 : 0) | (p.levanta ? 8 : 0)]),
      z: this.zumbis.flatMap(z => [z.id, z.tipo + (z.bate > 0 ? 4 : 0) + (z.acorda ? 0 : 8), c(z.x), c(z.z), c(z.yaw), Math.round(z.vida / z.cheia * 100)]) };
  }
  placar() { return [...this.jog.values()].map(p => ({ id: p.id, nome: p.nome, abates: p.abates, reviveu: p.reviveu, pegou: p.pegou, caiu: p.caiu })); }
}
