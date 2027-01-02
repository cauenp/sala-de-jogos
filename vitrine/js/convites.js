// Os convites dos amigos: pergunta ao site de tempos em tempos, só com a aba à vista e a conta aberta.
// Entra também nas páginas dos jogos, por isso quase não importa nada.
import { renovaCracha } from "./cracha.js";

const A_CADA = 20e3, VALE = 300e3, VISTOS = "sala-convites";
const le = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const leJson = (k) => { try { return JSON.parse(le(k)); } catch { return null; } };

/** A sala em que a pessoa já está. Os jogos de servidor próprio levam o código em ?turma=. */
const salaDaqui = () => (/^\/([A-Za-z0-9]{5})(?=\/|$)/.exec(location.pathname)?.[1] || new URLSearchParams(location.search).get("turma") || "").toUpperCase();

// O servidor entrega cada convite uma vez só: o que chegou fica guardado enquanto vale
const recebidos = () => { const x = leJson(VISTOS); return (Array.isArray(x) ? x : []).filter((c) => Date.now() - c.em < VALE); };
const outraSala = (c) => c.sala !== salaDaqui();
/** O mesmo convite não aparece duas vezes, nem em outra aba. */
function novo(c) {
  const antes = recebidos();
  if (antes.some((x) => x.n === c.n && x.id === c.id)) return false;
  try { localStorage.setItem(VISTOS, JSON.stringify([...antes, { n: c.n, id: c.id, nome: c.nome, sala: c.sala, em: Date.now() }])); } catch { /* navegador sem memória */ }
  return true;
}
/** Os convites que ainda valem, do mais novo ao mais antigo, um de cada pessoa. */
export const convitesAbertos = () => recebidos().reverse().filter((c, i, t) => outraSala(c) && t.findIndex((x) => x.id === c.id) === i);
export function esqueceConvites() { try { localStorage.removeItem(VISTOS); } catch { /* navegador sem memória */ } }

/**
 * Chama `aoReceber({ nome, sala })` a cada convite e `aoContar(n)` com os pedidos de amizade que esperam resposta.
 * Devolve uma função que pergunta na hora, para quem acabou de entrar na conta.
 */
export function escutaConvites(aoReceber, aoContar = () => {}) {
  let relogio = 0, perguntando = false, recusada = null;
  async function olha() {
    clearTimeout(relogio);
    if (document.hidden || perguntando) return; // quando a aba volta, pergunta de novo
    const conta = le("sala-conta");
    perguntando = true;
    try {
      if (!conta || leJson("sala-conta")?.fora) aoContar(0);
      else if (conta !== recusada) {
        renovaCracha();
        const r = await fetch("/conta/novidades", { cache: "no-store" });
        if (r.status === 401) { recusada = conta; aoContar(0); }
        if (r.ok && le("sala-conta")) {
          const d = await r.json();
          aoContar(d.pedidos || 0);
          for (const c of d.convites || []) if (/^[A-Z0-9]{5}$/.test(c.sala) && novo(c) && outraSala(c)) aoReceber({ nome: c.nome, sala: c.sala });
        }
      }
    } catch { /* sem internet: pergunta de novo daqui a pouco */ } finally {
      perguntando = false;
      if (!document.hidden) relogio = setTimeout(olha, A_CADA);
    }
  }
  document.addEventListener("visibilitychange", olha);
  olha();
  return olha;
}
