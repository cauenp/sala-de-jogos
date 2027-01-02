// O programa da página inicial: lê o endereço, mostra a tela certa e cuida da barra do topo.
import { $, porId, esc, icone, emblema, medalha, nota, avisa, plural, calmo, vazio, ajeitaFileiras, foca } from "./pecas.js";
import { perfil, nome, le, confereConquistas } from "./perfil.js";
import { salaFechada, minhaSala, jogaSozinho } from "./partida.js";
import * as comunidade from "./comunidade.js";
import * as nuvem from "./nuvem.js";
import { renovaCracha } from "./cracha.js";
import { escutaConvites } from "./convites.js";
import { amigosNaTela, linkNaTela, mostraConvite, atualizaAmigos, guardaLink, temLink, deOndeVeio } from "./amigos.js";
import { inicio, populares } from "./inicio.js";
import { jogos, favoritos } from "./lista.js";
import { conta } from "./conta.js";
import { abreFicha, fechaFicha, atualizaFicha, ligaFicha } from "./ficha.js";
import { acendeSala, formularioTurma, ligaTurma } from "./turma.js";

const tela = $("#tela"), busca = $("#busca"), { sala, minha } = document.documentElement.dataset;
const TITULOS = { inicio: "Sala de Jogos", jogos: "Jogos", amigos: "Amigos", favoritos: "Favoritos", perfil: "Seu perfil" };
const rolagem = new Map(); // onde a pessoa estava em cada tela, para o botão de voltar
let pedidos = 0, perguntaConvites = () => {}; // pedidos de amizade que esperam resposta
let atual = null, embaixo = "#/", pintura = 0, naTela = "";

function amigos(el) {
  acendeSala("#5be3ff");
  el.innerHTML = `<header class="cabeca"><h1>Amigos</h1><p>Cada um na sua casa, no próprio celular ou computador. Para abrir uma sala e mandar o link, ninguém precisa de cadastro.</p></header>
    ${nuvem.disponivel ? '<section id="link-amigo" hidden></section>' : ""}
    <section class="turma aberta" aria-labelledby="tTurma"><h2 id="tTurma">Jogar agora</h2>${formularioTurma(minhaSala())}</section>
    ${nuvem.disponivel ? '<section id="amigos"></section>' : ""}
    <ol class="passos"><li><strong>Crie a sala</strong><span>Ela ganha um link e um código de 5 letras.</span></li><li><strong>Mande o link</strong><span>Quem abrir só escreve o nome e já entra.</span></li><li><strong>Escolham o jogo</strong><span>Cada um vota, e a tela de todo mundo muda junto.</span></li></ol>`;
  ligaTurma(el);
  if (nuvem.disponivel) { linkNaTela($("#link-amigo", el)); amigosNaTela($("#amigos", el)); }
}

// Cada passo do histórico leva um número: assim dá para saber se "voltar" ainda fica dentro do site
let passo = history.state?.n ?? 0;
function numera() {
  if (history.state?.n == null) history.replaceState({ n: passo + 1 }, "");
  passo = history.state.n;
}

/** O endereço depois do #: a tela e o que ela recebe. */
function leEndereco() {
  const h = location.hash;
  if (h === "#sobrevivencia") return { tela: "jogo", jogo: "vigilia" }; // o endereço antigo da aba, que a Última Vigília ainda usa
  const [, caminho, resto = ""] = /^#\/([^?]*)\??(.*)$/.exec(h) || [, ""];
  const [pedida, jogo] = caminho.split("/"), nomeTela = pedida === "turma" ? "amigos" : pedida; // o nome antigo desta tela
  return { tela: nomeTela === "jogo" ? "jogo" : Object.hasOwn(TITULOS, nomeTela) ? nomeTela : "inicio", jogo, pedido: new URLSearchParams(resto) };
}
/** Muda um pedaço da busca no endereço, sem encher o histórico a cada letra. */
function trocaPedido(muda) {
  const p = new URLSearchParams(leEndereco().tela === "jogos" ? leEndereco().pedido : "");
  for (const [k, v] of Object.entries(muda)) if (v) p.set(k, v); else p.delete(k);
  const novo = "#/jogos" + (String(p) ? "?" + p : "");
  if (atual === "jogos") history.replaceState(history.state, "", novo); else history.pushState({ n: ++passo }, "", novo);
  mostra();
}

function pinta(e) {
  ({ inicio, amigos, favoritos, perfil: conta, jogos: (el) => jogos(el, e.pedido, trocaPedido) })[e.tela](tela);
}
/** A pessoa está no meio de alguma coisa? Redesenhar agora apagaria o que ela escreveu. */
const ocupado = () => { const c = document.activeElement; return !!$(".editar[open], #tela [aria-busy=true]") || c !== busca && c?.matches("#tela input:not([type=radio])") && !!c.value; };

function mostra() {
  const e = leEndereco(), link = e.tela === "amigos" && e.pedido?.get("amigo");
  if (link) {
    if (nuvem.disponivel && !guardaLink(link)) avisa("Esse link de amigo está incompleto. Peça outro para a pessoa.", "ruim");
    history.replaceState(history.state, "", "#/amigos"); // recarregar não pergunta de novo depois do "Agora não"
  }
  if (e.tela === "jogo" && porId(e.jogo)) {
    if (!atual) { atual = "inicio"; pinta({ tela: "inicio" }); }
    abreFicha(e.jogo);
    document.title = porId(e.jogo).nome + " | Sala de Jogos";
    return;
  }
  if (e.tela === "jogo") e.tela = "inicio";
  const voltou = !["favoritos", "perfil", "amigos"].includes(e.tela) && $("#ficha").open && location.hash === embaixo && atual === e.tela;
  fechaFicha();
  document.title = e.tela === "inicio" ? "Sala de Jogos" : TITULOS[e.tela] + " | Sala de Jogos";
  if (!voltou) {
    const vez = ++pintura, mudou = atual !== e.tela, entrou = mudou && atual, desenha = () => {
      if (vez !== pintura) return; // já pediram outra tela
      if (mudou) tela.innerHTML = "";
      pinta(e);
      naTela = location.hash;
      if (mudou) scrollTo(0, rolagem.get(location.hash) || 0);
      if (entrou && document.activeElement !== busca) foca($("h1", tela));
    };
    tela.dataset.tela = e.tela;
    if (mudou && atual && document.startViewTransition && !calmo()) document.startViewTransition(desenha).ready.catch(() => {}); else desenha();
  }
  atual = e.tela; embaixo = location.hash;
  if (document.activeElement !== busca) busca.value = e.pedido?.get("q") || "";
  for (const a of document.querySelectorAll("[data-para]")) if (a.dataset.para === atual) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
}
const saiDaFicha = () => { if (passo > 0) history.back(); else location.hash = "#/"; };

/** As notas chegam depois da página: entram nos cartões que já estão na tela, sem redesenhar nada. */
function poeNotas() {
  for (const c of tela.querySelectorAll(".cartao")) if (!$(".nota", c)) $("h3", c).insertAdjacentHTML("afterend", nota($(".gosta", c).dataset.gosta));
  for (const d of tela.querySelectorAll(".palco .dados")) if (!$(".nota", d)) d.insertAdjacentHTML("afterbegin", nota($("[data-joga]", d.parentNode).dataset.joga));
}

function topo() {
  const p = perfil();
  for (const a of document.querySelectorAll(".eu")) a.innerHTML = emblema(p.emblema, p.cor) + `<span>${a.closest(".barra-baixo") ? "Perfil" : esc(nome() || "Perfil")}</span>`;
}
/** A bolinha na aba Amigos: tem pedido de amizade esperando. */
function sinal() {
  for (const a of document.querySelectorAll('a[data-para="amigos"]')) {
    $(".sinal", a)?.remove();
    if (pedidos) a.insertAdjacentHTML("beforeend", `<b class="sinal"><span aria-hidden="true">${pedidos}</span><span class="so-leitor">, ${plural(pedidos, "pedido de amizade", "pedidos de amizade")}</span></b>`);
  }
}

function ligaInstalar() {
  const b = $("#instala");
  let convite = null;
  addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); convite = e; b.hidden = false; });
  addEventListener("appinstalled", () => { convite = null; b.hidden = true; });
  b.onclick = async () => { const c = convite; if (!c) return; convite = null; b.hidden = true; await c.prompt(); };
}

/** Alguém abriu o link de uma sala que não está no ar: a página vira só um recado. */
function soRecado() {
  const r = salaFechada(sala, minha);
  document.body.classList.add("recado-sala");
  tela.innerHTML = `<h1 class="so-leitor">Sala de Jogos</h1>` + vazio(r.titulo, r.texto, `<p class="erro" role="alert"></p>${r.espera ? '<a class="botao" href="/">Ir para o começo</a>' : ""}`);
  r.falha?.catch((e) => { $(".erro", tela).textContent = e.message; $(".vazio", tela).insertAdjacentHTML("beforeend", '<a class="botao" href="/">Ir para o começo</a>'); });
}

/** Voltou do Google, ou já estava na conta: traz o que foi jogado nos outros aparelhos. */
async function daConta() {
  const e = leEndereco(), volta = e.tela === "perfil" && e.pedido?.get("conta");
  if (volta) history.replaceState(history.state, "", "#/perfil"); // recarregar a página não repete o recado
  embaixo = naTela = location.hash;
  const origem = volta && deOndeVeio();
  if (volta && (origem === "#/amigos" || temLink())) { history.replaceState(history.state, "", "#/amigos"); mostra(); }
  if (volta === "venceu") avisa("A entrada demorou demais ou foi aberta em outro navegador. Tente de novo.", "ruim");
  if (volta === "falhou") avisa("Não consegui entrar na conta agora. Tente de novo daqui a pouco.", "ruim");
  if (volta !== "entrou" && !nuvem.dentro()) return;
  try {
    const foi = await nuvem.atualiza();
    if (foi) { await renovaCracha(); perguntaConvites(); }
    if (foi && origem?.startsWith("/")) return location.replace(origem); // entrou a partir da tela de uma sala: volta para ela
    if (volta) avisa(foi ? "Pronto! Seu perfil agora está na sua conta." : "O navegador não guardou a entrada. Veja se os cookies estão ligados.", foi ? "" : "ruim");
  } catch (x) { if (volta) avisa(esc(x.message), "ruim"); }
  if (["perfil", "amigos"].includes(atual) && !$("#ficha").open && !ocupado()) pinta(leEndereco());
}

function comeca() {
  history.scrollRestoration = "manual";
  for (const x of document.querySelectorAll("[data-icone]")) x.insertAdjacentHTML("afterbegin", icone(x.dataset.icone));
  topo();
  $("#anima").textContent = ANIMACOES.ligadas ? "Desligar animações" : "Ligar animações";
  $("#anima").onclick = () => ANIMACOES.muda(!ANIMACOES.ligadas);
  if (nuvem.disponivel) perguntaConvites = escutaConvites(mostraConvite, (n) => {
    if (n === pedidos) return;
    pedidos = n; sinal(); atualizaAmigos();
  });
  addEventListener("pedidos", (e) => { pedidos = e.detail; sinal(); });
  if (sala) return soRecado();
  ligaInstalar();
  ligaFicha(saiDaFicha);
  $("#procura").onsubmit = (e) => { e.preventDefault(); const primeiro = $("#resultado .cartao .capa"); if (busca.value.trim() && primeiro) primeiro.click(); else { trocaPedido({ q: busca.value.trim() }); if (matchMedia("(pointer: coarse)").matches) busca.blur(); } };
  busca.oninput = () => trocaPedido({ q: busca.value.trim() });
  addEventListener("keydown", (e) => {
    if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.target.closest("input,textarea,select") && !$("#ficha").open) { e.preventDefault(); busca.focus(); }
  });
  // O botão Jogar do banner começa na hora, com robôs, ou volta para a partida que ficou no meio
  tela.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-joga]");
    if (!b || b.disabled) return;
    const antes = b.innerHTML;
    b.disabled = true; b.textContent = "Abrindo…";
    try { await jogaSozinho(b.dataset.joga); } catch (x) { avisa(esc(x.message), "ruim"); b.disabled = false; b.innerHTML = antes; b.focus(); }
  });
  addEventListener("perfil", (e) => {
    topo();
    const { novas, falhou, daConta } = e.detail;
    if (daConta) { if (pedidos && !nuvem.dentro()) { pedidos = 0; sinal(); } if (["perfil", "favoritos", "amigos"].includes(atual) && !$("#ficha").open && !ocupado()) pinta(leEndereco()); return; }
    nuvem.logo();
    if (falhou) return avisa("Este navegador não deixa guardar o perfil.", "ruim");
    if (novas.length > 2) return avisa(`${medalha(novas.at(-1), true)}<span><strong>${novas.length} conquistas novas</strong><small>Veja no seu perfil</small></span>`, "premio");
    for (const c of novas) avisa(`${medalha(c, true)}<span><strong>${c.nome}</strong><small>Conquista nova</small></span>`, "premio");
  });
  addEventListener("hashchange", () => { numera(); mostra(); });
  // O perfil mudou em outra aba
  addEventListener("storage", (e) => { if (["sala-perfil", "sala-nome"].includes(e.key)) { topo(); if (!$("#ficha").open && !ocupado()) pinta(leEndereco()); } });
  addEventListener("scroll", () => { if (!$("#ficha").open) rolagem.set(naTela, scrollY); }, { passive: true });
  addEventListener("pageshow", (e) => { if (e.persisted) location.reload(); }); // voltou de um jogo: o histórico mudou
  if (history.state?.n == null) history.replaceState({ n: 0 }, "");
  mostra();
  if (le("sala-perfil")) confereConquistas();
  (async () => {
    await daConta();
    if (Object.keys(perfil().jogos).length) await comunidade.sincroniza();
    await comunidade.busca();
    const p = $("#populares");
    if (p) p.innerHTML = populares(perfil()); else if (atual === "jogos") pinta(leEndereco());
    if (p) ajeitaFileiras(p);
    poeNotas();
    atualizaFicha();
  })();
}
comeca();
