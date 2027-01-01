// O programa da página inicial: lê o endereço, mostra a tela certa e cuida da barra do topo.
import { $, porId, esc, icone, emblema, medalha, avisa, calmo, vazio, ajeitaFileiras } from "./pecas.js";
import { perfil, nome, confereConquistas } from "./perfil.js";
import { salaFechada, minhaSala, jogaSozinho } from "./partida.js";
import * as comunidade from "./comunidade.js";
import { inicio, populares } from "./inicio.js";
import { jogos, favoritos } from "./lista.js";
import { conta } from "./conta.js";
import { abreFicha, fechaFicha, atualizaFicha, ligaFicha } from "./ficha.js";
import { acendeSala, formularioTurma, ligaTurma } from "./turma.js";

const tela = $("#tela"), busca = $("#busca"), { sala, minha } = document.documentElement.dataset;
const TITULOS = { inicio: "Sala de Jogos", jogos: "Jogos", turma: "Jogar com a turma", favoritos: "Favoritos", perfil: "Seu perfil" };
const rolagem = new Map(); // onde a pessoa estava em cada tela, para o botão de voltar
let atual = null, embaixo = "#/", dentro = 0;

function turma(el) {
  acendeSala("#5be3ff");
  el.innerHTML = `<header class="cabeca"><h1>Jogar com a turma</h1><p>Cada um na sua casa, no próprio celular ou computador, sem cadastro.</p></header>
    <section class="turma aberta">${formularioTurma(minhaSala())}</section>
    <ol class="passos"><li><strong>Crie a sala</strong><span>Ela ganha um link e um código de 5 letras.</span></li><li><strong>Mande o link</strong><span>Quem abrir só escreve o nome e já entra.</span></li><li><strong>Escolham o jogo</strong><span>Cada um vota, e a tela de todo mundo muda junto.</span></li></ol>`;
  ligaTurma(el);
}

/** O endereço depois do #: a tela e o que ela recebe. */
function leEndereco() {
  const h = location.hash;
  if (h === "#sobrevivencia") return { tela: "jogo", jogo: "vigilia" }; // o endereço antigo da aba, que a Última Vigília ainda usa
  const [, caminho, resto = ""] = /^#\/([^?]*)\??(.*)$/.exec(h) || [, ""];
  const [nomeTela, jogo] = caminho.split("/");
  return { tela: nomeTela === "jogo" ? "jogo" : TITULOS[nomeTela] ? nomeTela : "inicio", jogo, pedido: new URLSearchParams(resto) };
}
/** Muda um pedaço da busca no endereço, sem encher o histórico a cada letra. */
function trocaPedido(muda) {
  const p = new URLSearchParams(leEndereco().tela === "jogos" ? leEndereco().pedido : "");
  for (const [k, v] of Object.entries(muda)) if (v) p.set(k, v); else p.delete(k);
  const novo = "#/jogos" + (String(p) ? "?" + p : "");
  if (atual === "jogos") history.replaceState(null, "", novo); else history.pushState(null, "", novo);
  mostra();
}

function pinta(e) {
  ({ inicio, turma, favoritos, perfil: conta, jogos: (el) => jogos(el, e.pedido, trocaPedido) })[e.tela](tela);
}
function mostra() {
  const e = leEndereco();
  if (e.tela === "jogo" && porId(e.jogo)) {
    if (!atual) { atual = "inicio"; pinta({ tela: "inicio" }); }
    abreFicha(e.jogo);
    document.title = porId(e.jogo).nome + " | Sala de Jogos";
    return;
  }
  if (e.tela === "jogo") e.tela = "inicio";
  const voltou = $("#ficha").open && location.hash === embaixo && atual === e.tela;
  fechaFicha();
  document.title = e.tela === "inicio" ? "Sala de Jogos" : TITULOS[e.tela] + " | Sala de Jogos";
  if (!voltou) {
    const mudou = atual !== e.tela, desenha = () => {
      if (mudou) tela.innerHTML = "";
      pinta(e);
      if (mudou) scrollTo(0, rolagem.get(location.hash) || 0);
    };
    tela.dataset.tela = e.tela;
    if (mudou && atual && document.startViewTransition && !calmo()) document.startViewTransition(desenha); else desenha();
  }
  atual = e.tela; embaixo = location.hash;
  if (document.activeElement !== busca) busca.value = e.pedido?.get("q") || "";
  for (const a of document.querySelectorAll("[data-para]")) if (a.dataset.para === atual) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
}
const saiDaFicha = () => { if (dentro > 0) history.back(); else location.hash = "#/"; };

function topo() {
  const p = perfil();
  for (const a of document.querySelectorAll(".eu")) a.innerHTML = emblema(p.emblema, p.cor) + `<span>${a.closest(".barra-baixo") ? "Perfil" : esc(nome() || "Perfil")}</span>`;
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
  tela.innerHTML = vazio(r.titulo, r.texto, `<p class="erro" role="alert"></p>${r.espera ? '<a class="botao" href="/">Ir para o começo</a>' : ""}`);
  r.falha?.catch((e) => { $(".erro", tela).textContent = e.message; $(".vazio", tela).insertAdjacentHTML("beforeend", '<a class="botao" href="/">Ir para o começo</a>'); });
}

function comeca() {
  history.scrollRestoration = "manual";
  for (const x of document.querySelectorAll("[data-icone]")) x.insertAdjacentHTML("afterbegin", icone(x.dataset.icone));
  topo();
  $("#anima").textContent = ANIMACOES.ligadas ? "Desligar animações" : "Ligar animações";
  $("#anima").onclick = () => ANIMACOES.muda(!ANIMACOES.ligadas);
  if (sala) return soRecado();
  ligaInstalar();
  ligaFicha(saiDaFicha);
  $("#procura").onsubmit = (e) => { e.preventDefault(); const primeiro = $("#resultado .cartao .capa"); if (busca.value.trim() && primeiro) primeiro.click(); else trocaPedido({ q: busca.value.trim() }); busca.blur(); };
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
    try { await jogaSozinho(b.dataset.joga); } catch (x) { avisa(esc(x.message), "ruim"); b.disabled = false; b.innerHTML = antes; }
  });
  addEventListener("perfil", (e) => { topo(); for (const c of e.detail.novas) avisa(`${medalha(c, true)}<span><strong>${c.nome}</strong><small>Conquista nova</small></span>`, "premio"); });
  addEventListener("hashchange", () => { dentro++; mostra(); });
  addEventListener("scroll", () => { if (!$("#ficha").open) rolagem.set(location.hash, scrollY); }, { passive: true });
  addEventListener("pageshow", (e) => { if (e.persisted) location.reload(); }); // voltou de um jogo: o histórico mudou
  mostra();
  confereConquistas();
  (async () => {
    if (Object.keys(perfil().jogos).length) await comunidade.sincroniza();
    await comunidade.busca();
    const p = $("#populares");
    if (p) p.innerHTML = populares(perfil()); else if (atual === "jogos") pinta(leEndereco());
    if (p) ajeitaFileiras(p);
    atualizaFicha();
  })();
}
comeca();
