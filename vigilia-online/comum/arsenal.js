// Tudo que se acha, se usa e se enfrenta no mundo aberto. Os números são do jogo, não da vida real.

// ---------- Armas de perto ----------
// dano, alc (m), cad (s entre golpes), alvos por golpe, fol (quanto cansa), empurra
export const PERTO = {
  maos: { nome: 'Mãos', dano: 19, alc: 1.6, cad: 0.46, alvos: 1, fol: 0.05, empurra: 0.55, forma: 'nada' },
  canivete: { nome: 'Canivete', dano: 24, alc: 1.6, cad: 0.36, alvos: 1, fol: 0.05, empurra: 0.15, forma: 'faca' },
  faca: { nome: 'Faca de cozinha', dano: 30, alc: 1.7, cad: 0.4, alvos: 1, fol: 0.05, empurra: 0.15, forma: 'faca' },
  facaCaca: { nome: 'Faca de caça', dano: 42, alc: 1.8, cad: 0.4, alvos: 1, fol: 0.05, empurra: 0.2, forma: 'faca' },
  martelo: { nome: 'Martelo', dano: 38, alc: 1.8, cad: 0.55, alvos: 1, fol: 0.08, empurra: 0.4, forma: 'curto' },
  taco: { nome: 'Taco de beisebol', dano: 46, alc: 2.3, cad: 0.6, alvos: 3, fol: 0.1, empurra: 0.8, forma: 'taco' },
  pe: { nome: 'Pé de cabra', dano: 44, alc: 2.1, cad: 0.6, alvos: 2, fol: 0.09, empurra: 0.6, forma: 'curto', arromba: true },
  facao: { nome: 'Facão', dano: 58, alc: 2.2, cad: 0.55, alvos: 2, fol: 0.08, empurra: 0.3, forma: 'lamina' },
  lanca: { nome: 'Lança', dano: 62, alc: 3.1, cad: 0.75, alvos: 1, fol: 0.09, empurra: 0.7, forma: 'lanca' },
  machado: { nome: 'Machado', dano: 82, alc: 2.3, cad: 0.85, alvos: 2, fol: 0.14, empurra: 0.7, forma: 'machado', corta: true },
  marreta: { nome: 'Marreta', dano: 105, alc: 2.3, cad: 1.15, alvos: 3, fol: 0.2, empurra: 1.5, forma: 'machado' },
  katana: { nome: 'Katana', dano: 92, alc: 2.6, cad: 0.55, alvos: 4, fol: 0.09, empurra: 0.3, forma: 'lamina' },
};

// ---------- Armas de fogo ----------
// abre: o quanto espalha; som: até onde se ouve (m); pente; rec: recarga (s); auto: segura o gatilho; cabe: que peças aceita
export const FOGO = {
  pistola: { nome: 'Pistola 9 mm', cla: 'Pistola', mun: 'm9', dano: 34, alc: 28, cad: 0.24, pente: 15, rec: 1.5, abre: 0.03, som: 55, alvos: 1, l: 0.3, cabe: ['mira', 'cano', 'pente'] },
  revolver: { nome: 'Revólver .38', cla: 'Pistola', mun: 'm38', dano: 58, alc: 28, cad: 0.45, pente: 6, rec: 2.4, abre: 0.025, som: 65, alvos: 1, l: 0.32, cabe: ['mira'] },
  metralha: { nome: 'Pistola-metralhadora', cla: 'Submetralhadora', mun: 'm9', dano: 24, alc: 24, cad: 0.075, pente: 20, rec: 1.7, abre: 0.075, som: 55, alvos: 1, l: 0.42, auto: true, cabe: ['mira', 'cano', 'pente'] },
  sub: { nome: 'Submetralhadora 9 mm', cla: 'Submetralhadora', mun: 'm9', dano: 28, alc: 34, cad: 0.09, pente: 30, rec: 1.9, abre: 0.05, som: 58, alvos: 1, l: 0.6, auto: true, cabe: ['mira', 'cano', 'mao', 'pente'] },
  doisCanos: { nome: 'Escopeta de dois canos', cla: 'Escopeta', mun: 'm12', dano: 88, alc: 15, cad: 0.3, pente: 2, rec: 2, abre: 0.26, som: 80, alvos: 5, l: 0.85, cabe: ['mao'] },
  escopeta: { nome: 'Escopeta calibre 12', cla: 'Escopeta', mun: 'm12', dano: 74, alc: 18, cad: 0.7, pente: 6, rec: 2.8, abre: 0.22, som: 80, alvos: 4, l: 0.95, cabe: ['mira', 'cano', 'mao', 'pente'] },
  carabina: { nome: 'Carabina .38', cla: 'Fuzil', mun: 'm38', dano: 70, alc: 48, cad: 0.55, pente: 10, rec: 2.6, abre: 0.018, som: 68, alvos: 1, l: 0.95, cabe: ['mira'] },
  fuzil556: { nome: 'Fuzil 5,56', cla: 'Fuzil', mun: 'm556', dano: 44, alc: 60, cad: 0.105, pente: 30, rec: 2.1, abre: 0.034, som: 85, alvos: 1, l: 0.95, auto: true, cabe: ['mira', 'cano', 'mao', 'pente'] },
  fuzil762: { nome: 'Fuzil 7,62', cla: 'Fuzil', mun: 'm762', dano: 60, alc: 58, cad: 0.13, pente: 30, rec: 2.3, abre: 0.048, som: 92, alvos: 1, l: 1, auto: true, cabe: ['mira', 'cano', 'mao', 'pente'] },
  precisao: { nome: 'Fuzil de precisão', cla: 'Precisão', mun: 'm762', dano: 240, alc: 110, cad: 1.35, pente: 5, rec: 2.9, abre: 0.004, som: 105, alvos: 2, l: 1.25, cabe: ['mira', 'cano', 'mao', 'pente'] },
  pesada: { nome: 'Metralhadora leve', cla: 'Metralhadora', mun: 'm556', dano: 46, alc: 60, cad: 0.085, pente: 100, rec: 4.6, abre: 0.07, som: 95, alvos: 1, l: 1.15, auto: true, cabe: ['mira', 'cano', 'mao'] },
  besta: { nome: 'Besta', cla: 'Silenciosa', mun: 'flecha', dano: 130, alc: 42, cad: 0.4, pente: 1, rec: 1.7, abre: 0.01, som: 9, alvos: 1, l: 0.8, cabe: ['mira'] },
};
export const MUN = { m9: ['Balas 9 mm', 120], m38: ['Balas .38', 60], m12: ['Cartuchos calibre 12', 48], m556: ['Balas 5,56', 180], m762: ['Balas 7,62', 150], flecha: ['Flechas', 24] };

// ---------- Peças de arma ----------
export const PECAS = {
  ponto: { nome: 'Mira de ponto verde', lugar: 'mira', abre: 0.75, zoom: 1.25, d: 'mais certeira' },
  holo: { nome: 'Mira holográfica', lugar: 'mira', abre: 0.62, zoom: 1.45, d: 'mais certeira e perto' },
  luneta3: { nome: 'Luneta 3x', lugar: 'mira', abre: 0.45, zoom: 2.4, alc: 1.15, d: 'enxerga 3 vezes mais perto' },
  luneta6: { nome: 'Luneta 6x', lugar: 'mira', abre: 0.3, zoom: 4.2, alc: 1.3, d: 'enxerga 6 vezes mais perto' },
  noturna: { nome: 'Mira noturna', lugar: 'mira', abre: 0.6, zoom: 1.8, noite: true, d: 'clareia a noite' },
  silenciador: { nome: 'Silenciador', lugar: 'cano', som: 0.22, dano: 0.94, d: 'os zumbis quase não escutam' },
  estendido: { nome: 'Cano estendido', lugar: 'cano', alc: 1.3, dano: 1.1, d: 'vai mais longe e bate mais' },
  compensador: { nome: 'Compensador', lugar: 'cano', abre: 0.62, som: 1.1, d: 'treme menos' },
  vertical: { nome: 'Empunhadura vertical', lugar: 'mao', abre: 0.7, d: 'apoia a mão da frente, treme menos' },
  angular: { nome: 'Empunhadura angular', lugar: 'mao', abre: 0.84, rec: 0.86, d: 'mais firme e recarrega mais rápido' },
  bipe: { nome: 'Bipé', lugar: 'mao', abre: 0.5, parado: true, d: 'muito firme quando você está parado' },
  penteG: { nome: 'Carregador estendido', lugar: 'pente', pente: 1.5, d: 'metade a mais de balas' },
  tambor: { nome: 'Carregador de tambor', lugar: 'pente', pente: 2.5, rec: 1.35, d: 'muito mais balas, recarga lenta' },
  rapido: { nome: 'Carregador rápido', lugar: 'pente', rec: 0.62, d: 'recarrega bem mais rápido' },
};
export const LUGARES = { mira: 'Mira', cano: 'Cano', mao: 'Apoio da mão', pente: 'Carregador' };
// Junta a arma com as peças que estão nela
export function conta(id, pecas = {}, parado = false) {
  const f = FOGO[id]; if (!f) return null; const r = { ...f, zoom: 1.12, noite: false };
  for (const p of Object.values(pecas)) { const o = PECAS[p]; if (!o || o.parado && !parado) continue; if (o.abre) r.abre *= o.abre; if (o.som) r.som *= o.som; if (o.dano) r.dano *= o.dano; if (o.alc) r.alc *= o.alc; if (o.rec) r.rec *= o.rec; if (o.pente) r.pente = Math.round(f.pente * o.pente); if (o.zoom) r.zoom = o.zoom; if (o.noite) r.noite = true; }
  return r;
}

// ---------- Explosivos ----------
export const BOMBAS = {
  granada: { nome: 'Granada', dano: 260, raio: 6.5, pavio: 2.2, som: 120, v: 13 },
  molotov: { nome: 'Coquetel molotov', dano: 26, raio: 3.8, pavio: 9, som: 28, v: 12, fogo: 8 },
  adesiva: { nome: 'Bomba com relógio', dano: 520, raio: 8, pavio: 5, som: 150, v: 3.5 },
  mina: { nome: 'Mina', dano: 320, raio: 5, pavio: 0, som: 120, v: 0, espera: true },
  barulho: { nome: 'Isca de barulho', dano: 0, raio: 0, pavio: 9, som: 70, v: 14, chama: 8 },
};

// ---------- Coisas da mochila ----------
export const COISAS = {
  madeira: ['Madeira', 99], sucata: ['Sucata', 99], tecido: ['Tecido', 30],
  lata: ['Comida enlatada', 12, { fome: 34 }], fruta: ['Fruta', 12, { fome: 14, sede: 10 }], quente: ['Comida quente', 8, { fome: 62, vida: 12, sono: 8 }], salgado: ['Salgadinho', 12, { fome: 16, sede: -6 }],
  agua: ['Água', 12, { sede: 42 }], suco: ['Suco', 12, { sede: 30, fome: 6 }], cafe: ['Café', 8, { sede: 8, sono: 30 }],
  curativo: ['Curativo', 12, { vida: 28 }], remedio: ['Kit médico', 6, { vida: 75 }],
  gasolina: ['Galão de gasolina', 6], bateria: ['Bateria de carro elétrico', 4], tala: ['Tala', 4], antibiotico: ['Antibiótico', 6], gazua: ['Gazua', 20], cartao: ['Cartão de carro de luxo', 5], mapa: ['Mapa', 9],
};
// ---------- O que se veste ----------
// slot: onde vai; n: nível; seg: quanto do machucado segura (cabeça, tronco, braços, pernas); kg: peso; cabe: kg a mais que dá para levar; quente: contra o frio; dura: quanto apanha até estragar
export const EQUIP = {
  capObra: { nome: 'Capacete de obra', slot: 'cab', n: 1, seg: [0.35, 0, 0, 0], kg: 0.4, dura: 90 }, capMoto: { nome: 'Capacete de moto', slot: 'cab', n: 2, seg: [0.5, 0, 0, 0], kg: 1.3, dura: 150 }, capTatico: { nome: 'Capacete tático', slot: 'cab', n: 3, seg: [0.7, 0, 0, 0], kg: 1.4, dura: 260 },
  colObra: { nome: 'Colete de trabalho', slot: 'col', n: 1, seg: [0, 0.1, 0, 0], kg: 0.4, cabe: 2, dura: 80 }, colPolicia: { nome: 'Colete à prova de balas', slot: 'col', n: 2, seg: [0, 0.42, 0, 0], kg: 3, cabe: 1, dura: 260 }, colTatico: { nome: 'Colete tático', slot: 'col', n: 3, seg: [0, 0.56, 0.05, 0], kg: 4, cabe: 4, dura: 380 },
  blusa: { nome: 'Blusa de frio', slot: 'jaq', n: 1, seg: [0, 0.04, 0.06, 0], kg: 0.5, quente: 1, dura: 80 }, jaqueta: { nome: 'Jaqueta grossa', slot: 'jaq', n: 2, seg: [0, 0.09, 0.2, 0], kg: 1, cabe: 2, quente: 2, dura: 160 }, jaqMilitar: { nome: 'Jaqueta militar', slot: 'jaq', n: 3, seg: [0, 0.13, 0.3, 0], kg: 1.3, cabe: 3, quente: 2, dura: 240 },
  calCargo: { nome: 'Calça cargo', slot: 'cal', n: 1, seg: [0, 0, 0, 0.12], kg: 0.6, cabe: 2, dura: 130 }, calTatica: { nome: 'Calça tática com joelheira', slot: 'cal', n: 2, seg: [0, 0, 0, 0.3], kg: 0.9, cabe: 4, dura: 240 },
  botas: { nome: 'Botas', slot: 'bot', n: 1, seg: [0, 0, 0, 0.16], kg: 1.2, quieta: 0.7, dura: 260 },
  moc1: { nome: 'Mochila nível 1', slot: 'moc', n: 1, kg: 0.5, cabe: 6 }, moc2: { nome: 'Mochila nível 2', slot: 'moc', n: 2, kg: 0.9, cabe: 12 }, moc3: { nome: 'Mochila nível 3', slot: 'moc', n: 3, kg: 1.6, cabe: 20 }, moc4: { nome: 'Mochila nível 4', slot: 'moc', n: 4, kg: 2.4, cabe: 32 },
};
export const SLOTS = { cab: 'Cabeça', col: 'Colete', jaq: 'Blusa', cal: 'Calça', bot: 'Pés', moc: 'Costas' }, BOLSOS = 4;
// Peso de cada coisa, em quilos
const KG = { madeira: 0.35, sucata: 0.25, tecido: 0.1, lata: 0.4, fruta: 0.2, quente: 0.4, salgado: 0.1, agua: 0.5, suco: 0.4, cafe: 0.1, curativo: 0.1, remedio: 0.4, tala: 0.4, antibiotico: 0.05, gasolina: 3.5, bateria: 4, gazua: 0.02, cartao: 0.01, mapa: 0.05, m9: 0.012, m38: 0.015, m12: 0.045, m556: 0.012, m762: 0.024, flecha: 0.05, granada: 0.4, molotov: 0.7, adesiva: 1.3, mina: 2, barulho: 0.4, luneta6: 0.6, bipe: 0.5, tambor: 0.6, canivete: 0.1, faca: 0.2, facaCaca: 0.3, martelo: 0.7, taco: 0.9, pe: 2, facao: 0.6, lanca: 1.6, machado: 1.6, marreta: 4, katana: 1.2, pistola: 0.9, revolver: 1, metralha: 1.6, sub: 2.6, doisCanos: 3, escopeta: 3.3, carabina: 2.7, fuzil556: 3.4, fuzil762: 3.9, precisao: 5.4, pesada: 7.2, besta: 2.6 };
export const kgDe = id => KG[id] ?? EQUIP[id]?.kg ?? (PECAS[id] ? 0.25 : 0.2);
export const pesoDe = inv => { let k = 0; for (const i in inv) k += kgDe(i) * inv[i]; return k; };
export const cabeDe = eq => { let k = BOLSOS; for (const s in eq) if (eq[s]) k += EQUIP[eq[s].id].cabe || 0; return k; };
// Equipamento em um número só: 3 bits por lugar, para os outros verem o que a pessoa veste
export const numEq = eq => { let r = 0, i = 0; for (const s in SLOTS) { if (eq[s]) r |= EQUIP[eq[s].id].n << i; i += 3; } return r; };

export const NOME = id => EQUIP[id]?.nome || COISAS[id]?.[0] || MUN[id]?.[0] || PECAS[id]?.nome || BOMBAS[id]?.nome || PERTO[id]?.nome || FOGO[id]?.nome || id;
export const TETO = id => COISAS[id]?.[1] || MUN[id]?.[1] || (BOMBAS[id] ? 6 : PECAS[id] ? 3 : EQUIP[id] ? 2 : 1);

// O que dá para fazer na bancada (ou na fogueira). quanto: quantos saem
export const RECEITAS = [
  { faz: 'gazua', quanto: 3, custa: { sucata: 2 }, onde: '' }, { faz: 'moc1', quanto: 1, custa: { tecido: 8, sucata: 1 }, onde: '' }, { faz: 'tala', quanto: 1, custa: { madeira: 2, tecido: 1 }, onde: '' }, { faz: 'blusa', quanto: 1, custa: { tecido: 6 }, onde: '' }, { faz: 'curativo', quanto: 1, custa: { tecido: 2 }, onde: '' }, { faz: 'lanca', quanto: 1, custa: { madeira: 4, sucata: 1 }, onde: '' }, { faz: 'flecha', quanto: 5, custa: { madeira: 2, sucata: 1 }, onde: '' },
  { faz: 'quente', quanto: 1, custa: { lata: 1, madeira: 1 }, onde: 'fogueira' }, { faz: 'cafe', quanto: 1, custa: { agua: 1, madeira: 1 }, onde: 'fogueira' },
  { faz: 'm9', quanto: 15, custa: { sucata: 3 }, onde: 'bancada' }, { faz: 'm38', quanto: 10, custa: { sucata: 3 }, onde: 'bancada' }, { faz: 'm12', quanto: 6, custa: { sucata: 3 }, onde: 'bancada' }, { faz: 'm556', quanto: 15, custa: { sucata: 5 }, onde: 'bancada' }, { faz: 'm762', quanto: 12, custa: { sucata: 5 }, onde: 'bancada' },
  { faz: 'molotov', quanto: 1, custa: { gasolina: 1, tecido: 1 }, onde: 'bancada' }, { faz: 'barulho', quanto: 1, custa: { sucata: 4 }, onde: 'bancada' }, { faz: 'mina', quanto: 1, custa: { sucata: 9 }, onde: 'bancada' }, { faz: 'silenciador', quanto: 1, custa: { sucata: 14, tecido: 2 }, onde: 'bancada' }, { faz: 'penteG', quanto: 1, custa: { sucata: 10 }, onde: 'bancada' },
];

// ---------- Construir ----------
// w, d em metros (na grade de 1 m), h altura, vida
export const OBRAS = {
  muralha: { nome: 'Muralha de madeira', custa: { madeira: 4 }, w: 3, d: 0.5, h: 2.6, vida: 320, sobe: { sucata: 5 }, vida2: 900 },
  portao: { nome: 'Portão', custa: { madeira: 5, sucata: 2 }, w: 3, d: 0.5, h: 2.6, vida: 280, sobe: { sucata: 6 }, vida2: 800, abre: true },
  estacas: { nome: 'Estacas', custa: { madeira: 3 }, w: 2, d: 1, h: 0.7, vida: 160, fura: 14 },
  chao: { nome: 'Torre de vigia', custa: { madeira: 10 }, w: 2, d: 2, h: 3.4, vida: 400, sobeNela: true },
  cama: { nome: 'Cama', custa: { madeira: 3, tecido: 3 }, w: 1, d: 2, h: 0.5, vida: 120, dorme: true },
  bau: { nome: 'Baú', custa: { madeira: 5 }, w: 1.2, d: 0.8, h: 0.8, vida: 200, guarda: true },
  bancada: { nome: 'Bancada', custa: { madeira: 5, sucata: 4 }, w: 2, d: 0.9, h: 0.95, vida: 200 },
  fogueira: { nome: 'Fogueira', custa: { madeira: 3 }, w: 1, d: 1, h: 0.35, vida: 90, luz: true },
  coletor: { nome: 'Tambor de chuva', custa: { madeira: 3, sucata: 4, tecido: 1 }, w: 1, d: 1, h: 1.1, vida: 150, guarda: true, da: 'agua', cada: 45, max: 8, chuva: true },
  horta: { nome: 'Horta', custa: { madeira: 4, fruta: 2 }, w: 2, d: 1, h: 0.4, vida: 100, guarda: true, da: 'fruta', cada: 200, max: 6 },
  bandeira: { nome: 'Bandeira da base', custa: { madeira: 3, tecido: 2 }, w: 0.6, d: 0.6, h: 4, vida: 250 },
};

// ---------- Carros ----------
// luxo: só abre com cartão. pot: aceleração (m/s²)
export const CARROS = {
  popular: { nome: 'Carro popular', mala: 45, vmax: 27, pot: 6.5, curva: 2.1, vida: 340, lug: 4, tanque: 100, gasta: 0.18, w: 1.8, c: 4, h: 1.45, cores: [0x5c7d95, 0xc79a4b, 0x8a7ba6, 0x94a3a8, 0x6d8f72] },
  picape: { nome: 'Picape', mala: 90, vmax: 29, pot: 6.8, curva: 1.8, vida: 620, lug: 5, tanque: 100, gasta: 0.26, w: 2, c: 5.2, h: 1.8, cores: [0x3f6d76, 0xb58a5a, 0xdfe3da] },
  furgao: { nome: 'Furgão', mala: 130, vmax: 23, pot: 4.6, curva: 1.6, vida: 560, lug: 6, tanque: 100, gasta: 0.26, w: 2.1, c: 5.2, h: 2.3, cores: [0xe9e4d3, 0x4f8791, 0xd9a23c] },
  moto: { nome: 'Moto', mala: 6, vmax: 34, pot: 10, curva: 2.8, vida: 170, lug: 2, tanque: 100, gasta: 0.1, w: 0.8, c: 2.1, h: 1.2, cores: [0x2f55d8, 0xe8953c, 0x2c3a3f] },
  luxo: { nome: 'Carro elétrico de luxo', mala: 50, vmax: 44, pot: 13, curva: 2.5, vida: 480, lug: 4, tanque: 100, gasta: 0.13, w: 1.95, c: 4.8, h: 1.4, luxo: true, cores: [0xf3f4f1, 0x23282b, 0x3b6fd1] },
};
export const LISTA_CARROS = Object.keys(CARROS);

// ---------- Zumbis ----------
// ve: até onde enxerga; ouve: quanto escuta melhor que o normal; couro: parte do dano que a proteção segura
export const ZUMBIS = [
  { nome: 'andarilho', vida: 80, vel: 2.1, dano: 11, bate: 14, r: 0.38, e: 1, ve: 20, ouve: 1, couro: 0, vem: 0.7 },
  { nome: 'corredor', vida: 58, vel: 5, dano: 10, bate: 10, r: 0.34, e: 0.94, ve: 26, ouve: 1.1, couro: 0, vem: 0.12 },
  { nome: 'cego', vida: 110, vel: 4.3, dano: 17, bate: 16, r: 0.38, e: 1.06, ve: 0, ouve: 2.6, couro: 0, vem: 0.1 },
  { nome: 'blindado', vida: 170, vel: 1.75, dano: 18, bate: 26, r: 0.46, e: 1.1, ve: 18, ouve: 0.8, couro: 0.72, vem: 0.07 },
  { nome: 'gigante', vida: 1500, vel: 2.5, dano: 34, bate: 110, r: 0.95, e: 2.15, ve: 30, ouve: 1, couro: 0.25, vem: 0.01 },
  // Chefes de lugar: um por região grande, sempre com nome na tela
  { nome: 'chefe', vida: 4200, vel: 3.3, dano: 36, bate: 150, r: 1.05, e: 2.4, ve: 34, ouve: 1.6, couro: 0.3, chefe: true },
];
export const CHEFE = 5;
