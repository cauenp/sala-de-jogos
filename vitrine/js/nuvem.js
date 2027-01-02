// A conta Google, que é opcional: leva o perfil deste aparelho para o servidor e traz o dos outros aparelhos.
import { perfil, nome, le, leJson, guarda, confere, troca, sorteia, confereConquistas } from "./perfil.js";
import { junta, igual } from "./juncao.js";
import { esqueceCracha } from "./cracha.js";
import { esqueceConvites } from "./convites.js";

const CHAVE = "sala-conta"; // { quem, versao, nome, perfil, indo, em, fora }: o que este aparelho e a conta tinham em comum
export const disponivel = document.documentElement.dataset.conta === "sim"; // o dono do site já ligou as contas?
/** null sem conta; `fora` quando o prazo acabou e é preciso entrar de novo. */
export const situacao = () => leJson(CHAVE);
export const dentro = () => !!le(CHAVE) && !situacao()?.fora;

const anota = (x) => { if (!guarda(CHAVE, JSON.stringify(x))) throw new Error("Este navegador não deixa guardar o perfil."); };
const daPessoa = () => { esqueceCracha(); esqueceConvites(); }; // o que não pode passar para a próxima conta
const esquece = () => { daPessoa(); try { localStorage.removeItem(CHAVE); } catch { /* navegador sem memória */ } };
const manda = (rota, corpo) => fetch(rota, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo), keepalive: JSON.stringify(corpo).length < 60000 });
const meu = () => ({ nome: nome(), perfil: perfil() });
/** Duas abas juntando ao mesmo tempo contariam em dobro: uma espera a outra. */
const umPorVez = (faz) => (navigator.locks ? navigator.locks.request(CHAVE, faz) : faz());

async function erroDe(r) { return new Error((await r.json().catch(() => ({}))).erro || "Não consegui falar com a sua conta."); }

async function sincroniza() {
  for (let vez = 0; vez < 4; vez++) {
    const r = await fetch("/conta", { cache: "no-store" });
    if (r.status === 401) { const b = situacao(); if (b) anota({ ...b, fora: true }); return false; }
    if (!r.ok) throw await erroDe(r);
    const c = await r.json(), b = situacao(), antigo = perfil().aparelho;
    // Daqui até guardar não há espera: o jogo aberto não consegue mudar o perfil no meio
    const deles = c.perfil && { nome: c.nome, perfil: confere(c.perfil) }, outra = b && b.quem !== c.quem;
    // O último envio pode ter chegado sem que a resposta voltasse: a marca conta se foi ele
    const base = !deles || !b || outra ? null : b.indo?.marca === c.marca ? b.indo : b.perfil ? b : null;
    const novo = outra ? deles || { nome: "", perfil: confere(null) } : deles ? junta(base, meu(), deles) : meu();
    novo.perfil = confere(novo.perfil);
    const comum = { quem: c.quem, versao: c.versao, em: Date.now(), ...(deles || { nome: "", perfil: null }) };
    if (outra) daPessoa();
    const marca = sorteia(), pronto = deles && igual(novo, deles);
    anota(pronto ? comum : { ...comum, indo: { marca, ...novo } });
    troca(novo.perfil, novo.nome);
    if (!outra && novo.perfil.aparelho !== antigo) manda("/comunidade", { aparelho: antigo, jogos: {} }).catch(() => {}); // o número antigo sai do ranking
    if (pronto) return true;
    const g = await manda("/conta", { versao: c.versao, marca, ...novo });
    if (g.status === 409) continue; // outro aparelho guardou nesse meio tempo: lê e junta de novo
    if (g.status === 401) { anota({ ...comum, fora: true }); return false; }
    if (!g.ok) throw await erroDe(g);
    anota({ quem: c.quem, versao: (await g.json()).versao, em: Date.now(), ...novo });
    return true;
  }
  throw new Error("Outro aparelho está usando a conta agora. Tente de novo.");
}

/** Deixa este aparelho e a conta iguais. Devolve false quando é preciso entrar de novo. */
export async function atualiza() {
  const foi = await umPorVez(sincroniza);
  if (foi) confereConquistas();
  return foi;
}

/** O que foi jogado já está na conta, então o aparelho fica limpo para a próxima pessoa. */
export const sai = () => umPorVez(async () => {
  const r = await manda("/conta/sair", {});
  if (!r.ok) throw await erroDe(r);
  esquece(); troca(confere(null), "");
});
/** Apaga do servidor. O perfil continua neste aparelho, como era antes da conta. */
export const apaga = () => umPorVez(async () => {
  const r = await manda("/conta/apagar", {});
  if (!r.ok) throw await erroDe(r);
  esquece();
});

let espera = 0;
/** Alguma coisa mudou no perfil: leva para a conta daqui a pouco, tudo de uma vez. */
export function logo(segundos = 3) {
  clearTimeout(espera);
  if (dentro()) espera = setTimeout(() => atualiza().catch(() => {}), segundos * 1000); // sem internet: vai na próxima
}
