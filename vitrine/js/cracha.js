// O crachá diz ao servidor da sala de que conta é este jogador, para a vitória entrar no placar total.
// Entra também nas páginas dos jogos, por isso não importa nada.
const CONTA = "sala-conta", CRACHA = "sala-cracha", DUAS_HORAS = 2 * 3600e3, ESPERA = 300e3;
const le = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
let pedindo = null, falhou = 0;

export function esqueceCracha() { try { localStorage.removeItem(CRACHA); } catch { /* navegador sem memória */ } }

async function busca(quem) {
  const r = await fetch("/conta/cracha", { cache: "no-store" });
  // A pessoa pode ter saído da conta, ou trocado, enquanto a resposta vinha
  if (r.status === 401 && le(CONTA)?.quem === quem) esqueceCracha();
  if (!r.ok) throw new Error("sem crachá");
  const { cracha, ate } = await r.json(), c = le(CONTA);
  if (c?.quem === quem && !c.fora) localStorage.setItem(CRACHA, JSON.stringify({ cracha, ate }));
}

/** Pede outro crachá quando falta pouco para vencer. Sem conta, não faz nada. Pode ser chamada à vontade. */
export function renovaCracha() {
  const c = le(CONTA);
  if (!c || c.fora || le(CRACHA)?.ate - Date.now() > DUAS_HORAS || Date.now() - falhou < ESPERA) return Promise.resolve();
  return pedindo ??= busca(c.quem).then(() => { falhou = 0; }, () => { falhou = Date.now(); }).finally(() => { pedindo = null; });
}
