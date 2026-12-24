// O mapa da rua: paredes que barram, entradas do abrigo, pontos de coleta e de onde vêm os zumbis.
// Unidade: metros. X vai para a direita, Z vai para baixo (sul). A rua corre no eixo X, no meio do mapa.
export const LIM = { x: 46, z: 31 };
export const LARG = LIM.x * 2, ALT = LIM.z * 2;           // a grade de caminhos tem casas de 1 m
export const ABRIGO = { x0: -7, z0: -20, x1: 7, z1: -9 };

export const caixas = [];      // tudo que barra: { x0, z0, x1, z1, h, t, cor }
export const casas = [];       // casas abandonadas, para desenhar chão e telhado
export const enfeites = [];    // só para desenhar: { t, x, z, r, ... }
export const coletas = [];     // { x, z, tipo: 0 madeira | 1 sucata | 2 comida, max }
export const NOMES_REC = ['madeira', 'sucata', 'comida'];

const barra = (x0, z0, x1, z1, h, t, cor) => caixas.push({ x0, z0, x1, z1, h, t, cor });

// Parede reta com vãos. eixo 'x': corre em X, com Z fixo. eixo 'z': corre em Z, com X fixo.
function parede(eixo, fixo, a, b, vaos, h, cor, t = 'parede') {
  const E = 0.16; let de = a;
  for (const [v0, v1] of [...vaos, [b, b]]) {
    if (v0 > de) eixo === 'x' ? barra(de, fixo - E, v0, fixo + E, h, t, cor) : barra(fixo - E, de, fixo + E, v0, h, t, cor);
    de = v1;
  }
}

function coleta(x, z, tipo, max, enfeite, r = 0) {
  coletas.push({ x, z, tipo, max });
  if (enfeite) enfeites.push({ t: enfeite, x, z, r, tipo });
}

// Casa abandonada: porta para a rua, um rombo do lado e duas coisas para pegar dentro
function casa(x, z, w, d, sul, cor, telha, rombo) {
  const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, h = 2.7, meio = Math.floor(x);
  const porta = [[meio - 1, meio + 1]];
  parede('x', sul ? z0 : z1, x0, x1, porta, h, cor);
  parede('x', sul ? z1 : z0, x0, x1, [], h, cor);
  const rz = Math.floor(z);
  parede('z', x0, z0, z1, rombo < 0 ? [[rz - 1, rz + 1]] : [], h, cor);
  parede('z', x1, z0, z1, rombo > 0 ? [[rz - 1, rz + 1]] : [], h, cor);
  casas.push({ x0, z0, x1, z1, h, cor, telha, sul, porta: porta[0], rombo });
  const fundo = sul ? z1 - 1.1 : z0 + 1.1;
  coleta(x0 + 1.3, fundo, 2, 3, 'geladeira', sul ? Math.PI : 0); barra(x0 + 0.8, fundo - 0.5, x0 + 1.8, fundo + 0.5, 1.8, 'movel');
  coleta(x1 - 1.6, fundo, rombo > 0 ? 0 : 1, 3, rombo > 0 ? 'estante' : 'caixote', sul ? Math.PI : 0); barra(x1 - 2.4, fundo - 0.45, x1 - 0.8, fundo + 0.45, 1.1, 'movel');
  enfeites.push({ t: 'sofa', x: x + (rombo > 0 ? -2 : 2), z: z + (sul ? 0.5 : -0.5), r: rombo > 0 ? 0.3 : -0.4 });
}

casa(-37, -13.5, 9, 9, false, 0xb7a68a, 0x5d4a57, 1);
casa(-21, -13.5, 9, 9, false, 0x8fa3a0, 0x4a5560, -1);
casa(21, -13.5, 9, 9, false, 0xc2a36c, 0x4f5a4a, 1);
casa(37, -13.5, 9, 9, false, 0x9a93a8, 0x5a4a44, -1);
casa(-33, 13.5, 9, 9, true, 0x9fb08c, 0x4d4a60, 1);
casa(-17, 13.5, 9, 9, true, 0xb8957a, 0x44545c, -1);
casa(17, 13.5, 9, 9, true, 0x8d9db5, 0x5c5048, 1);
casa(33, 13.5, 9, 9, true, 0xc4b48f, 0x4b4a5a, -1);

// ---------- Abrigo ----------
// As quatro entradas recebem as barricadas. "dentro" aponta para o lado de dentro.
export const ENTRADAS = [
  { nome: 'porta da frente', x: 0, z: -9, eixo: 'x', dentro: [0, -1] },
  { nome: 'janela da esquerda', x: -7, z: -15, eixo: 'z', dentro: [1, 0] },
  { nome: 'janela da direita', x: 7, z: -15, eixo: 'z', dentro: [-1, 0] },
  { nome: 'porta dos fundos', x: 3, z: -20, eixo: 'x', dentro: [0, 1] },
];
{
  const c = 0x7c8a86, t = 'abrigo';
  parede('x', ABRIGO.z1, ABRIGO.x0, ABRIGO.x1, [[-1, 1]], 3.1, c, t);
  parede('x', ABRIGO.z0, ABRIGO.x0, ABRIGO.x1, [[2, 4]], 3.1, c, t);
  parede('z', ABRIGO.x0, ABRIGO.z0, ABRIGO.z1, [[-16, -14]], 3.1, c, t);
  parede('z', ABRIGO.x1, ABRIGO.z0, ABRIGO.z1, [[-16, -14]], 3.1, c, t);
}
// O que tem dentro do abrigo e o que cada coisa faz
export const POSTOS = [
  { t: 'gerador', x: -1.5, z: -17.6, r: 1.9 },
  { t: 'arma', x: -5.4, z: -18.7, r: 1.8 },
  { t: 'balas', x: 5.4, z: -11, r: 1.8 },
  { t: 'mesa', x: -5.2, z: -11, r: 1.9 },
];
export const GERADOR = POSTOS[0];
barra(-2.3, -18.2, -0.7, -17, 1.3, 'posto'); barra(-6.6, -19.3, -4.2, -18.4, 1, 'posto');
barra(4.8, -11.5, 6.2, -10.5, 0.8, 'posto'); barra(-6.2, -11.6, -4.2, -10.6, 0.8, 'posto');

// ---------- Rua ----------
function carro(x, z, deitado, cor, max = 3) {
  const a = deitado ? 2.1 : 1, b = deitado ? 1 : 2.1;
  barra(x - a, z - b, x + a, z + b, 1.35, 'carro');
  enfeites.push({ t: 'carro', x, z, r: deitado ? Math.PI / 2 : 0, cor }); coletas.push({ x, z, tipo: 1, max });
}
carro(-28, -2, true, 0x5c7d95); carro(-12, 2.2, true, 0xc79a4b); carro(11, -2.2, true, 0x6d8f72);
carro(27, 1.8, true, 0x8a7ba6); carro(-41, 3, false, 0x94a3a8); carro(41, -3, false, 0xb58a5a);
barra(-4, 1.2, 4, 3.6, 2.6, 'onibus'); enfeites.push({ t: 'onibus', x: 0, z: 2.4, r: 0 }); coletas.push({ x: -2.6, z: 2.4, tipo: 1, max: 4 }, { x: 2.6, z: 2.4, tipo: 2, max: 3 });

// Madeira: pilhas de tábuas e troncos perto das árvores
for (const [x, z] of [[-29, -20.5], [-13, -21.5], [13, -21.5], [29, -20.5], [-25, 20.5], [-8, 21], [8, 21], [25, 20.5], [-12, -7], [12.5, 7]]) {
  coleta(x, z, 0, 3, 'tabuas', (x * 7 + z) % 3); barra(x - 0.7, z - 0.5, x + 0.7, z + 0.5, 0.7, 'pilha');
}
// Lixeiras com sucata e uma barraca de feira com comida
for (const [x, z] of [[-26.5, -7], [26, 7], [-5, 7.5]]) { coleta(x, z, 1, 2, 'lixeira'); barra(x - 0.5, z - 0.4, x + 0.5, z + 0.4, 1.1, 'lixeira'); }
coleta(0, 13.5, 2, 5, 'barraca'); barra(-1.6, 12.9, 1.6, 14.1, 1, 'barraca');

// Árvores e postes: tronco fino barra, a copa não
const arvores = [[-44, -27], [-38, -24], [-31, -27], [-24, -25], [-17, -27], [-10, -25.5], [-2, -28], [8, -26], [15, -27.5], [22, -25], [30, -27], [37, -24.5], [44, -27],
  [-44, 25], [-37, 23], [-29, 27], [-21, 25], [-13, 27.5], [-4, 25.5], [4, 27], [12, 25], [20, 27.5], [29, 24.5], [36, 27], [44, 24], [-44, -8], [44, 8], [-26, 9], [26, -8.5], [9.5, -9], [-10, 8]];
arvores.forEach(([x, z], i) => { barra(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 3, 'arvore'); enfeites.push({ t: i % 4 === 1 ? 'seca' : 'arvore', x, z, r: i * 1.7, e: 0.85 + (i * 37 % 10) / 22 }); });
for (const x of [-34, -18, -6, 16, 32]) { const z = x % 4 ? -5.6 : 5.6; barra(x - 0.12, z - 0.12, x + 0.12, z + 0.12, 5, 'poste'); enfeites.push({ t: 'poste', x, z, r: z < 0 ? 0 : Math.PI, aceso: x === -6 || x === 16 }); }

// Zumbis chegam pelas pontas da rua e pela mata
export const CHEGADAS = [[-45, 0], [45, 0], [-45, -2.5], [45, 2.5], [-34, -30], [-6, -30], [18, -30], [40, -30], [-40, 30], [-16, 30], [8, 30], [33, 30]];
export const COMECO = [[-3, -13], [3, -13], [0, -11.5], [-3, -15.5], [3.5, -16], [0, -14.5], [5, -14], [-5, -14]];

// ---------- Contas de colisão ----------
export function empurra(p, r, lista = caixas) {
  for (const c of lista) {
    const nx = Math.max(c.x0, Math.min(p.x, c.x1)), nz = Math.max(c.z0, Math.min(p.z, c.z1)), dx = p.x - nx, dz = p.z - nz, d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    if (d2 > 1e-9) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k; }
    else { // o centro entrou na caixa: sai pelo lado mais perto
      const l = [p.x - c.x0, c.x1 - p.x, p.z - c.z0, c.z1 - p.z], m = Math.min(...l), i = l.indexOf(m);
      if (i === 0) p.x = c.x0 - r; else if (i === 1) p.x = c.x1 + r; else if (i === 2) p.z = c.z0 - r; else p.z = c.z1 + r;
    }
  }
  p.x = Math.max(-LIM.x + r, Math.min(LIM.x - r, p.x)); p.z = Math.max(-LIM.z + r, Math.min(LIM.z - r, p.z));
  return p;
}

// Dá para ver de um ponto ao outro? Coisas baixas não atrapalham.
export function enxerga(ax, az, bx, bz, altura = 1.4) {
  const dx = bx - ax, dz = bz - az;
  for (const c of caixas) {
    if (c.h < altura) continue;
    let t0 = 0, t1 = 1;
    if (Math.abs(dx) < 1e-6) { if (ax < c.x0 || ax > c.x1) continue; } else { const a = (c.x0 - ax) / dx, b = (c.x1 - ax) / dx; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); if (t0 > t1) continue; }
    if (Math.abs(dz) < 1e-6) { if (az < c.z0 || az > c.z1) continue; } else { const a = (c.z0 - az) / dz, b = (c.z1 - az) / dz; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); if (t0 > t1) continue; }
    return false;
  }
  return true;
}

// Grade de caminhos: 0 livre, 1 parede, 2+i é a entrada i do abrigo
export const grade = new Uint8Array(LARG * ALT);
export const casaDe = (x, z) => Math.max(0, Math.min(ALT - 1, Math.floor(z + LIM.z))) * LARG + Math.max(0, Math.min(LARG - 1, Math.floor(x + LIM.x)));
for (let j = 0; j < ALT; j++) for (let i = 0; i < LARG; i++) {
  const x = i - LIM.x + 0.5, z = j - LIM.z + 0.5;
  for (const c of caixas) { const dx = x - Math.max(c.x0, Math.min(x, c.x1)), dz = z - Math.max(c.z0, Math.min(z, c.z1)); if (dx * dx + dz * dz < 0.36 * 0.36) { grade[j * LARG + i] = 1; break; } }
}
ENTRADAS.forEach((e, k) => { for (const a of [-0.5, 0.5]) for (const b of [-0.5, 0.5]) grade[casaDe(e.x + a, e.z + b)] = 2 + k; });
// O que barra os zumbis enquanto a barricada está de pé
export const tranca = ENTRADAS.map(e => e.eixo === 'x' ? { x0: e.x - 1, z0: e.z - 0.3, x1: e.x + 1, z1: e.z + 0.3, h: 1.2 } : { x0: e.x - 0.3, z0: e.z - 1, x1: e.x + 0.3, z1: e.z + 1, h: 1.2 });
