// O perfil da pessoa neste aparelho: favoritos, histórico, notas, dias de jogo e conquistas.
// Fica no navegador (localStorage), e quem entra com o Google também guarda na conta (nuvem.js). A vitrine e as páginas dos jogos usam este mesmo arquivo.
import { CONQUISTAS } from "./conquistas.js";

const CHAVE = "sala-perfil", NOME = "sala-nome"; // o nome é o mesmo que os jogos já usam
const MEIA_HORA = 30 * 60e3;
export const EMBLEMAS = ["ficha", "raio", "coroa", "dado", "fantasma", "foguete", "controle", "caveira", "estrela", "raposa", "bola", "espada"];
export const CORES = ["#ffd45c", "#5be3ff", "#a9e34f", "#f7a3de", "#a68bff", "#ff9f45", "#4fce8a", "#ff7a6b"];

export const le = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
export const guarda = (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };
export const leJson = (k) => { try { return JSON.parse(le(k)); } catch { return null; } };

/** O dia no relógio da pessoa, como 2027-01-31. */
export const dia = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export const sorteia = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
const objeto = (x) => x && typeof x === "object" && !Array.isArray(x);
const numero = (x, teto = Infinity) => (Number.isFinite(x) && x > 0 ? Math.min(x, teto) : 0);

/** Só deixa passar o que tem a forma certa: o arquivo pode vir de outra pessoa, ou de uma versão velha do site. */
export function confere(d) {
  const p = { v: 1, aparelho: sorteia(), desde: Date.now(), emblema: EMBLEMAS[0], cor: CORES[0], favoritos: {}, jogos: {}, notas: {}, dias: [], conquistas: {} };
  if (!objeto(d)) return p;
  if (typeof d.aparelho === "string" && /^[0-9a-f]{32}$/.test(d.aparelho)) p.aparelho = d.aparelho;
  const agora = Date.now();
  p.desde = numero(d.desde, agora) || agora;
  if (EMBLEMAS.includes(d.emblema)) p.emblema = d.emblema;
  if (CORES.includes(d.cor)) p.cor = d.cor;
  const id = (k) => /^[a-z0-9]{2,12}$/.test(k) && !(k in {});
  for (const campo of ["favoritos", "conquistas"]) if (objeto(d[campo])) for (const [k, em] of Object.entries(d[campo])) if (/^[a-z0-9-]{2,24}$/.test(k) && numero(em)) p[campo][k] = numero(em, agora);
  if (objeto(d.notas)) for (const [k, n] of Object.entries(d.notas)) if (id(k) && [1, 2, 3, 4, 5].includes(n)) p.notas[k] = n;
  if (objeto(d.jogos)) for (const [k, j] of Object.entries(d.jogos)) if (id(k) && objeto(j) && numero(j.vezes)) p.jogos[k] = { vezes: Math.ceil(numero(j.vezes, 1e5)), segundos: Math.floor(numero(j.segundos, 1e8)), ultima: numero(j.ultima, agora), turma: Math.floor(numero(j.turma, 1e5)) };
  if (Array.isArray(d.dias)) p.dias = [...new Set(d.dias.filter((x) => typeof x === "string" && x <= dia() && /^\d{4}-\d\d-\d\d$/.test(x)))].sort().slice(-400);
  return p;
}

/** Lê sempre do navegador: o jogo pode estar aberto em outra aba e ter mudado alguma coisa. */
export const perfil = () => confere(leJson(CHAVE));

/** Muda o perfil e confere se alguma conquista saiu. Devolve as conquistas novas. */
function muda(faz) {
  const p = perfil();
  faz(p);
  const novas = CONQUISTAS.filter((c) => !p.conquistas[c.id] && c.feito(p) >= c.meta);
  for (const c of novas) p.conquistas[c.id] = Date.now();
  const guardou = guarda(CHAVE, JSON.stringify(p)), saiu = guardou ? novas : []; // sem guardar, a mesma conquista sairia toda hora
  dispatchEvent(new CustomEvent("perfil", { detail: { novas: saiu, falhou: !guardou } }));
  return saiu;
}
/** Uma conquista criada depois, ou um perfil trazido de outro aparelho, pode já estar completa. */
export const confereConquistas = () => muda(() => {});
if (!le(CHAVE)) guarda(CHAVE, JSON.stringify(perfil())); // o aparelho ganha o número dele uma vez só

export const nome = () => le(NOME) || "";
export function mudaNome(n) { guarda(NOME, n.trim().slice(0, 14)); dispatchEvent(new CustomEvent("perfil", { detail: { novas: [] } })); }
export const mudaVisual = (campos) => muda((p) => Object.assign(p, campos));
export const favorita = (jogo) => muda((p) => { if (p.favoritos[jogo]) delete p.favoritos[jogo]; else p.favoritos[jogo] = Date.now(); });
export const avalia = (jogo, nota) => muda((p) => { if (nota) p.notas[jogo] = nota; else delete p.notas[jogo]; });
export const esquece = (jogo) => muda((p) => { if (jogo) delete p.jogos[jogo]; else p.jogos = {}; });

/**
 * A pessoa está jogando: soma o tempo. Os jogos recarregam a página no meio da partida, então
 * só conta mais uma vez quando o jogo ficou meia hora sem ser aberto. `comTurma` vem uma vez por visita.
 */
export const jogou = (jogo, segundos, comTurma) => muda((p) => {
  const agora = Date.now(), j = p.jogos[jogo] ??= { vezes: 0, segundos: 0, ultima: 0, turma: 0 };
  if (agora - j.ultima > MEIA_HORA) j.vezes++;
  if (comTurma && j.turma < j.vezes) j.turma++; // no máximo uma vez por partida
  j.segundos += segundos; j.ultima = agora;
  if (p.dias.at(-1) !== dia()) p.dias = [...new Set([...p.dias, dia()])].sort().slice(-400);
});

/** Quantos dias seguidos jogando, contando de hoje ou de ontem para trás. */
export function seguidos(dias) {
  const tem = new Set(dias), d = new Date();
  if (!tem.has(dia(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (tem.has(dia(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

/** Cada minuto de jogo vale 1 ponto e cada conquista vale 40. O nível N pede 30·N·(N-1) pontos no total. */
export function nivel(p = perfil()) {
  const pontos = Math.floor(Object.values(p.jogos).reduce((s, j) => s + j.segundos, 0) / 60) + 40 * Object.keys(p.conquistas).length;
  const n = Math.floor((1 + Math.sqrt(1 + (4 * pontos) / 30)) / 2), de = 30 * n * (n - 1), ate = 30 * n * (n + 1);
  return { nivel: n, pontos, faltam: ate - pontos, parte: (pontos - de) / (ate - de) };
}

/** Põe no lugar o perfil que veio da conta. `daConta` avisa que não é preciso mandar de volta. */
export function troca(p, n) {
  guarda(CHAVE, JSON.stringify(p)); guarda(NOME, n.trim().slice(0, 14));
  dispatchEvent(new CustomEvent("perfil", { detail: { novas: [], daConta: true } }));
}

/** O perfil inteiro em texto, para levar a outro aparelho. */
export const exporta = () => JSON.stringify({ tipo: "sala_de_jogos_perfil", nome: nome(), perfil: perfil() }, null, 2);
export function importa(texto) {
  const d = JSON.parse(texto);
  if (d?.tipo !== "sala_de_jogos_perfil" || !objeto(d.perfil)) throw new Error("Esse arquivo não é um perfil da Sala de Jogos.");
  const p = confere(d.perfil);
  if (!guarda(CHAVE, JSON.stringify(p))) throw new Error("O navegador não deixou guardar o perfil.");
  if (typeof d.nome === "string") guarda(NOME, d.nome.trim().slice(0, 14));
  confereConquistas();
}
