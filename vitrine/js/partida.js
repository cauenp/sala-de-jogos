// Abrir jogos e salas: conversa com o servidor e com o que ficou guardado neste navegador.
import { le, guarda, leJson, nome } from "./perfil.js";
import { porId } from "./pecas.js";

const FALHOU = "Não consegui falar com o site. Tente de novo.";
export const minhaSala = () => le("minha-sala");

async function posta(rota, d) {
  let r, x;
  try {
    r = await fetch(rota, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d) });
    x = await r.json();
  } catch { throw new Error(FALHOU); }
  if (!r.ok) throw Object.assign(new Error(x.erro || FALHOU), { doSite: true });
  return x;
}

/** Os jogos que ficaram no meio, do mais recente ao mais antigo que o aparelho sabe. */
export function noMeio() {
  const ids = (leJson("so-andando") || []).filter?.((id) => porId(id)?.abre === "sala") || [];
  const ultimo = le("so-jogo");
  if (ids.includes(ultimo)) ids.unshift(...ids.splice(ids.indexOf(ultimo), 1));
  const desenho = leJson("desenho-partida"), vigilia = leJson("vigilia-mundo");
  if (desenho && desenho.fase !== "fim" && porId("rabisco")) ids.push("rabisco");
  if (vigilia?.dia && porId("vigilia")) ids.push("vigilia");
  return ids;
}
export const diaDaVigilia = () => +leJson("vigilia-mundo")?.dia || 0;

/** Pede ao servidor a partida de uma pessoa só. Se ele já fechou a antiga, manda o save guardado aqui. */
async function abreSozinho(jogo, zero = false) {
  const sala = le("meu-so"), d = { sala, jogo, zero };
  let x = await posta("/sozinho", d);
  if (x.falta) {
    x = await posta("/sozinho", { ...d, nova: true, save: le("salva-" + sala) }).catch((e) => {
      if (!e.doSite) throw e;
      return posta("/sozinho", { ...d, nova: true }); // o save estragou: começa outra
    });
  }
  guarda("meu-so", x.sala);
  guarda("so-jogo", jogo);
  return x.sala;
}

export async function jogaSozinho(jogo, zero = false) {
  const j = porId(jogo);
  if (j.abre !== "sala") return void (location.href = j.rota);
  if (!nome()) guarda("sala-nome", "Jogador");
  const sala = await abreSozinho(jogo, zero);
  location.href = "/" + sala + (jogo === "carreira" && innerWidth < 1100 ? "/jogar" : "");
}

/** Pediu um jogo, mas a sala ficou em outro e não tem ninguém lá? Ela para, e a sala abre no que foi pedido. */
async function larga(sala, jogo) {
  try {
    const rota = `/${sala}/central/`, e = await posta(rota + "estado", { chave: null });
    if (e.ativo && e.ativo !== jogo && !e.visita) await posta(rota + "escolher", { jogo: null });
  } catch { /* segue: a sala abre onde estava */ }
}
async function criaSala(d, jogo) {
  const { sala } = await posta("/criar", d);
  guarda("minha-sala", sala);
  if (jogo) await larga(sala, jogo);
  location.href = "/" + sala + (jogo ? "#" + jogo : "");
}
export const novaSala = (jogo) => criaSala({}, jogo);
const voltaParaSala = (sala, jogo) => criaSala({ sala, save: le("salva-" + sala), volta: true }, jogo);
export const jogaComAmigos = (jogo) => (minhaSala() ? voltaParaSala(minhaSala(), jogo) : novaSala(jogo));

/** Abre um arquivo de save, de uma sala ou de quem joga sozinho. */
export async function abreSave(texto) {
  let so = false;
  try { so = JSON.parse(texto).sozinho === true; } catch { /* o servidor explica que o arquivo não serve */ }
  if (!so) return criaSala({ save: texto });
  const x = await posta("/sozinho", { sala: le("meu-so"), save: texto, nova: true });
  guarda("meu-so", x.sala);
  guarda("salva-" + x.sala, texto);
  guarda("so-andando", JSON.stringify(x.andando));
}

/** Aceita o link inteiro, o código da sala (5 letras) ou o de uma partida de jogo com servidor próprio (6 letras). */
export async function entraComCodigo(texto) {
  try { const u = new URL(texto); if (u.origin === location.origin) return void (location.href = u.href); } catch { /* não é um link */ }
  const semHttps = /^([^/\s]+)\/([A-Za-z0-9]{5})\/?$/.exec(texto);
  if (semHttps?.[1] === location.host) return void (location.href = "/" + semHttps[2].toUpperCase());
  const codigo = texto.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (codigo.length === 5) return void (location.href = "/" + codigo);
  if (codigo.length !== 6) throw new Error("O código tem 5 ou 6 letras e números. Confira com quem criou a sala.");
  location.href = (await posta("/achar", { codigo })).rota;
}

/** Alguém abriu o link de uma sala que não está no ar. Devolve o que mostrar na tela. */
export function salaFechada(sala, minha) {
  if (minha && le("meu-so") === sala) {
    const jogo = le("so-jogo");
    if (porId(jogo)) abreSozinho(jogo).then(() => location.reload()).catch(() => (location.href = "/"));
    else location.href = "/";
    return { titulo: "Abrindo o seu jogo", texto: "Ele volta do ponto em que parou." };
  }
  if (minha) return { titulo: "Abrindo a sua sala", texto: "Os jogos voltam como estavam.", falha: voltaParaSala(sala) };
  setInterval(async () => {
    try {
      const r = await fetch(`/${sala}/central/estado`, { method: "POST", headers: { "Content-Type": "application/json" }, body: '{"chave":null}' });
      if (r.ok) location.reload();
    } catch { /* continua esperando */ }
  }, 4000);
  return { titulo: "A sala está fechada", texto: "Quando quem criou abrir, você entra sozinho. Pode deixar esta tela aberta. Se ninguém abrir, confira o código.", espera: true };
}
