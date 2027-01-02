// Junta o perfil deste aparelho com o que está na conta, sem perder nem contar duas vezes.
// `base` é o que os dois tinham em comum na última vez: o que mudou daqui para a frente é a diferença até `meu`.

/** Igual no conteúdo, mesmo que a ordem dos campos seja outra (o banco de dados embaralha). */
const arruma = (x) => (Array.isArray(x) ? x.map(arruma) : x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, arruma(x[k])])) : x);
export const igual = (a, b) => JSON.stringify(arruma(a)) === JSON.stringify(arruma(b));

const chaves = (...l) => new Set(l.flatMap((x) => Object.keys(x)));

/** Quem mudou por último neste aparelho vale; o que não mudou aqui fica como está na conta. */
function escolhas(base, meu, deles) {
  const r = {};
  for (const k of chaves(base, meu, deles)) {
    const v = meu[k] !== base[k] ? meu[k] : deles[k];
    if (v !== undefined) r[k] = v;
  }
  return r;
}
function contagem(base, meu, deles) {
  const r = {}, zero = { vezes: 0, segundos: 0, ultima: 0, turma: 0 };
  for (const k of chaves(meu, deles)) {
    if (base[k] && !meu[k]) continue; // a pessoa tirou do histórico aqui
    const b = base[k] || zero, m = meu[k] || zero, d = deles[k] || zero, soma = (c) => Math.max(0, d[c] + m[c] - b[c]);
    if (soma("vezes")) r[k] = { vezes: soma("vezes"), segundos: soma("segundos"), ultima: Math.max(m.ultima, d.ultima), turma: soma("turma") };
  }
  return r;
}

/** Cada lado é { nome, perfil }. Sem `base`, é a primeira vez deste aparelho nesta conta: soma tudo. */
export function junta(base, meu, deles) {
  const m = meu.perfil, d = deles.perfil, b = base?.perfil, vazio = { favoritos: {}, notas: {}, jogos: {} }, ou = b || vazio;
  const campo = (k) => (b && m[k] !== b[k] ? m[k] : d[k]);
  const conquistas = { ...m.conquistas };
  for (const [k, em] of Object.entries(d.conquistas)) conquistas[k] = Math.min(em, conquistas[k] ?? em);
  return {
    nome: base && meu.nome !== base.nome ? meu.nome : deles.nome || meu.nome,
    perfil: {
      v: 1, aparelho: d.aparelho, // um número só por conta: no ranking, a pessoa conta uma vez
      desde: Math.min(m.desde, d.desde), emblema: campo("emblema"), cor: campo("cor"),
      favoritos: b ? escolhas(ou.favoritos, m.favoritos, d.favoritos) : { ...m.favoritos, ...d.favoritos },
      notas: b ? escolhas(ou.notas, m.notas, d.notas) : { ...m.notas, ...d.notas },
      jogos: contagem(ou.jogos, m.jogos, d.jogos),
      dias: [...new Set([...m.dias, ...d.dias])].sort().slice(-400), conquistas,
    },
  };
}
