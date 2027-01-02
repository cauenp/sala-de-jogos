// Amigos: o código, os pedidos, a lista com "Chamar", o placar total e o aviso de convite.
// As páginas da sala também usam este arquivo, e só a página inicial diz em data-conta se o site tem contas.
import { $, esc, icone, emblema, plural, avisa, foca } from "./pecas.js";
import { leJson, perfil, nome, mudaNome, EMBLEMAS, CORES } from "./perfil.js";
import { minhaSala } from "./partida.js";
import { abreMinhaSala } from "./turma.js";
import { convitesAbertos } from "./convites.js";

const G = '<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
export const botaoGoogle = `<a class="google" href="/conta/entrar">${G}Continuar com o Google</a>`;

const aberta = () => { const c = leJson("sala-conta"); return c && !c.fora ? c : null; };
const separa = (codigo) => `${codigo.slice(0, 4)} ${codigo.slice(4)}`;
const linkDe = (codigo) => `${location.origin}/#/amigos?amigo=${codigo}`;
/** O código sozinho, com espaço ou traço no meio, ou o link inteiro. Devolve "" quando não é um código. */
export function leCodigo(texto) {
  const c = (/[?&]amigo=([^&#]*)/.exec(texto)?.[1] ?? texto).toUpperCase().replace(/[\s-]/g, "");
  return /^[A-HJ-NP-Z2-9]{8}$/.test(c) ? c : "";
}
// O desenho e a cor vêm de outra pessoa: só passa o que o site conhece
const rosto = (p) => emblema(EMBLEMAS.includes(p.emblema) ? p.emblema : EMBLEMAS[0], CORES.includes(p.cor) ? p.cor : CORES[0]);
const chama = (p) => esc(p.nome || "Jogador");
const porNome = (a, b) => (a.nome || "").localeCompare(b.nome || "", "pt-BR");

async function pede(rota, corpo) {
  let r, x;
  try {
    r = await fetch("/conta/amigos" + rota, corpo ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) } : { cache: "no-store" });
    x = await r.json();
  } catch { throw new Error("Não consegui falar com o site. Veja sua internet e tente de novo."); }
  if (r.ok) return x;
  if (r.status === 401 && aberta()) await import("./nuvem.js").then((n) => n.atualiza()).catch(() => {}); // anota que o prazo acabou
  throw Object.assign(new Error(x.erro || "Não deu certo agora. Tente de novo."), { codigo: r.status });
}

let guardado = null; // { quem, em, dados }: a tela redesenha muito, e nem sempre precisa perguntar de novo
const dados = () => (guardado && guardado.quem === aberta()?.quem ? guardado.dados : null);
async function busca(agora) {
  const quem = aberta()?.quem;
  if (!agora && dados() && Date.now() - guardado.em < 10e3) return dados();
  const d = await pede("");
  if (quem) guardado = { quem, em: Date.now(), dados: d };
  return d;
}

async function copia(texto, recado) {
  try { await navigator.clipboard.writeText(texto); } catch { return avisa("O navegador não deixou copiar. Use o código escrito na tela.", "ruim"); }
  avisa(recado);
}
/** No celular abre a janela de compartilhar; onde ela não existe, copia. */
function manda(texto, url, recado) {
  if (!navigator.share) return copia(url, recado);
  return navigator.share({ title: "Sala de Jogos", text: texto, url }).catch(() => {}); // a pessoa fechou a janela
}

// ---------- De onde a pessoa saiu para entrar com o Google ----------

const VOLTA = "sala-volta";
document.addEventListener("click", (e) => {
  if (!e.target.closest("a.google")) return;
  try { sessionStorage.setItem(VOLTA, location.pathname === "/" ? location.hash : location.pathname); } catch { /* volta para o perfil */ }
});
/** "#/amigos", o endereço de uma sala ou null. Só vale uma vez. */
export function deOndeVeio() {
  try { const s = sessionStorage.getItem(VOLTA); sessionStorage.removeItem(VOLTA); return /^(#\/amigos|\/[A-Z0-9]{5})$/i.test(s || "") ? s : null; } catch { return null; }
}

// ---------- Mandar um pedido ----------

// Quem entrou agora pode ainda não ter nome, e o amigo precisa saber quem está pedindo
const campoNome = () => (nome() ? "" : '<label class="campo">Seu nome, para a pessoa reconhecer você<input name="nome" maxlength="14" autocomplete="off"></label>');
/** Pede para quem cuida da tela desenhar tudo de novo. */
const repinta = () => dispatchEvent(new CustomEvent("perfil", { detail: { novas: [], daConta: true } }));
async function envia(form, codigo) {
  const erro = $(".erro", form), b = $("button:not([type=button])", form), campo = $("[name=nome]", form), n = campo?.value.trim();
  erro.textContent = "";
  if (campo && !n) { erro.textContent = "Escreva seu nome antes."; campo.focus(); return false; }
  form.setAttribute("aria-busy", "true"); b.disabled = true;
  try {
    if (n) { mudaNome(n); await (await import("./nuvem.js")).atualiza(); }
    const r = await pede("/pedir", { codigo });
    if (guardado) guardado.em = 0;
    avisa(r.amigos ? `${chama(r)} agora é seu amigo.` : `Pedido enviado. Falta ${chama(r)} aceitar.`);
    return true;
  } catch (x) { if (aberta()) erro.textContent = x.message; else { avisa(esc(x.message), "ruim"); setTimeout(repinta); } return false; } finally {
    form.removeAttribute("aria-busy"); b.disabled = false;
  }
}

// ---------- O link de amigo ----------

const LINK = "sala-amigo";
let doLink = ""; // para o navegador sem memória
/** Guarda o código do link: ele espera a ida e a volta do Google. */
export function guardaLink(texto) {
  doLink = leCodigo(texto);
  try { if (doLink) sessionStorage.setItem(LINK, doLink); else sessionStorage.removeItem(LINK); } catch { /* fica só nesta página */ }
  return !!doLink;
}
const codigoDoLink = () => { try { return leCodigo(sessionStorage.getItem(LINK) || doLink); } catch { return doLink; } };
export const temLink = () => !!codigoDoLink();

/** O pedaço que aparece no alto da tela para quem chegou por um link de amigo. Nada é enviado sem a pessoa tocar. */
export function linkNaTela(el) {
  const codigo = codigoDoLink();
  el.hidden = !codigo;
  if (!codigo) return;
  el.className = "do-link"; el.setAttribute("aria-labelledby", "tLink");
  const larga = () => { guardaLink(""); el.hidden = true; foca($("h1")); };
  const titulo = (t, p) => `<h2 id="tLink">${t}</h2><p>${p}</p>`, deixa = '<button type="button" class="botao" data-larga>Agora não</button>';
  if (!aberta()) el.innerHTML = titulo("Você recebeu um link de amigo", "Para adicionar a pessoa, entre com o Google. Depois você confirma o pedido aqui.") + `<div class="botoes">${botaoGoogle}${deixa}</div>`;
  else {
    el.innerHTML = titulo("Adicionar quem mandou este link?", `O código é <b class="codigo-amigo">${separa(codigo)}</b>. A pessoa recebe seu nome e seu emblema. Se ela aceitar, um vê as partidas vencidas do outro.`)
      + `<form>${campoNome()}<div class="botoes"><button class="botao forte">Enviar pedido</button>${deixa}</div><p class="erro" role="alert"></p></form>`;
    $("form", el).onsubmit = async (e) => {
      e.preventDefault();
      if (await envia(e.target, codigo)) { larga(); repinta(); }
    };
  }
  $("[data-larga]", el).onclick = larga;
}

// ---------- A lista com "Chamar" ----------

const chamados = {}; // de cada amigo: "chamando", "chamado" ou "fora"
let pintaLista = () => {}; // a lista que está na tela agora; o convite pode terminar depois de ela ser trocada
/** Desenha os amigos em `el`. `convida` recebe o amigo e devolve { aqui, sala }; `tira`, quando existe, põe o botão de tirar. */
function lista(el, gente, { limite, convida, tira, vazio }) {
  const linha = (a) => {
    const s = chamados[a.id]?.como, recado = s === "chamado" ? "Convite enviado" : s === "fora" ? "Não está com o site aberto. Mande o link." : a.aqui ? "Com o site aberto" : "", dele = `data-de="${esc(a.id)}"`;
    return `<li>${rosto(a)}<span class="quem-e"><strong>${chama(a)}</strong>${recado ? `<small class="${!s && a.aqui ? "aqui" : ""}">${recado}</small>` : ""}</span>`
      + (s === "fora" ? `<button type="button" class="botao" data-link ${dele} aria-label="${navigator.share ? "Mandar" : "Copiar"} o link da sala para ${chama(a)}">${navigator.share ? "Mandar link" : "Copiar link"}</button>`
        : `<button type="button" class="botao" data-chama ${dele} aria-label="${s === "chamado" ? "Chamado:" : "Chamar"} ${chama(a)}" ${s ? 'aria-disabled="true"' : ""}>${s === "chamado" ? "Chamado" : s ? "Chamando…" : "Chamar"}</button>`)
      + (tira ? `<button type="button" class="tira" data-tira ${dele} aria-label="Tirar ${chama(a)} dos amigos">${icone("fecha")}</button>` : "") + "</li>";
  };
  const ordem = [...gente].sort((a, b) => b.aqui - a.aqui || porNome(a, b)), de = (b) => gente.find((a) => a.id === b.dataset.de);
  function pinta() {
    if (!el.isConnected) return;
    const foco = el.contains(document.activeElement) && document.activeElement.closest("[data-chama],[data-link]")?.dataset.de;
    el.innerHTML = ordem.length ? `<ul class="gente">${(el.dataset.todos ? ordem : ordem.slice(0, limite)).map(linha).join("")}</ul>${!el.dataset.todos && ordem.length > limite ? `<button type="button" class="link" data-todos>Ver os ${ordem.length} amigos</button>` : ""}` : vazio;
    if (foco) el.querySelector(`[data-chama][data-de="${foco}"],[data-link][data-de="${foco}"]`)?.focus({ preventScroll: true });
  }
  async function toca(a) {
    if (chamados[a.id]) return;
    const meu = chamados[a.id] = { como: "chamando" };
    pintaLista();
    try {
      const r = await convida(a);
      meu.como = r.aqui ? "chamado" : "fora"; meu.sala = r.sala;
      avisa(r.aqui ? `Convite enviado para ${chama(a)}.` : `${chama(a)} não está com o site aberto. Mande o link por mensagem.`);
      setTimeout(() => { delete chamados[a.id]; pintaLista(); }, r.aqui ? 30e3 : 120e3); // depois dá para chamar de novo
    } catch (x) {
      delete chamados[a.id]; avisa(esc(x.message), "ruim");
      if (!aberta()) return repinta();
    }
    pintaLista();
  }
  el.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if ("chama" in b.dataset) toca(de(b));
    if ("link" in b.dataset) manda("Entre na minha sala de jogos", `${location.origin}/${chamados[b.dataset.de].sala}`, "Link da sala copiado.");
    if ("tira" in b.dataset) tira(de(b), b);
    if ("todos" in b.dataset) { el.dataset.todos = "sim"; pinta(); el.querySelectorAll("[data-chama],[data-link]")[limite]?.focus(); }
  };
  pintaLista = pinta;
  pinta();
}

// ---------- A tela Amigos ----------

let bloco = null; // o que está na tela agora
/** Alguma coisa mudou: busca de novo e troca as listas, sem mexer no que a pessoa está escrevendo. */
export const atualizaAmigos = () => (bloco?.isConnected && aberta() ? enche(bloco, true) : undefined);
document.addEventListener("visibilitychange", () => { if (!document.hidden) atualizaAmigos(); });
setInterval(() => { if (!document.hidden) atualizaAmigos(); }, 60e3); // quem abriu o site depois passa a aparecer

/** Do maior para o menor. Quem empata divide o lugar, e o próximo pula: 1, 1, 3. */
export function classifica(gente) {
  const ordem = [...gente].sort((a, b) => b.vitorias - a.vitorias || porNome(a, b));
  return ordem.map((p) => ({ ...p, lugar: 1 + ordem.findIndex((x) => x.vitorias === p.vitorias) }));
}
const linhaPlacar = (p) => `<li class="${p.eu ? "sou-eu" : ""}"><span class="lugar">${p.lugar}<span class="so-leitor">º lugar</span></span>${rosto(p)}<span class="quem-e"><strong>${chama(p)}</strong>${p.eu ? "<small>Você</small>" : ""}</span><span class="num">${plural(p.vitorias, "vitória", "vitórias")}</span></li>`;
const linhaPedido = (p) => `<li>${rosto(p)}<span class="quem-e"><strong>${chama(p)}</strong><small>Quer ser seu amigo</small></span><div class="botoes"><button type="button" class="botao forte" data-aceita="${esc(p.id)}" aria-label="Aceitar ${chama(p)}">Aceitar</button><button type="button" class="botao" data-recusa="${esc(p.id)}" aria-label="Recusar ${chama(p)}">Recusar</button></div></li>`;
const linhaConvite = (c, d) => `<li>${rosto(d.amigos.find((a) => a.id === c.id) || c)}<span class="quem-e"><strong>${chama(c)}</strong><small>Chamou você para a sala ${esc(c.sala)}</small></span><div class="botoes"><a class="botao forte" href="/${esc(c.sala)}" aria-label="Entrar na sala de ${chama(c)}">Entrar</a></div></li>`;

let chamei = ""; // a sala para onde chamei alguém nesta visita
function poeIr() {
  const ir = $("#tela .ir-para-sala");
  if (!ir || !chamei) return;
  ir.hidden = false; ir.innerHTML = `<span>Sua sala <b>${esc(chamei)}</b> está aberta.</span><a class="botao forte" href="/${esc(chamei)}">Ir para a sala</a>`;
}
/** Chama para a minha sala. Se ela não existe ou já fechou, abre antes. */
async function chamaDaqui(a) {
  let sala = minhaSala() || await abreMinhaSala(), r;
  try { r = await pede("/chamar", { id: a.id, sala }); } catch (x) {
    if (x.codigo !== 404) throw x;
    sala = await abreMinhaSala();
    r = await pede("/chamar", { id: a.id, sala });
  }
  chamei = sala; poeIr();
  return { ...r, sala };
}

async function enche(el, agora) {
  const ocupa = async (b, faz) => { b.disabled = true; try { await faz(); } catch (x) { avisa(esc(x.message), "ruim"); if (!aberta()) repinta(); else atualizaAmigos(); } finally { b.disabled = false; } };
  const muda = (b, rota, id, recado) => ocupa(b, async () => { await pede(rota, { id }); await enche(el, true); avisa(recado); foca($("[data-aceita]", el) || $("#tAmigos", el)); });
  const pinta = (d) => {
    const convites = convitesAbertos(), eu = { ...d.eu, eu: true, nome: nome() || d.eu.nome, emblema: perfil().emblema, cor: perfil().cor };
    $(".esperando", el).innerHTML = d.pedidos.length || convites.length ? `<h2>${convites.length ? d.pedidos.length ? "Convites e pedidos" : "Convites" : "Pedidos de amizade"}</h2><ul class="gente">${convites.map((c) => linhaConvite(c, d)).join("")}${d.pedidos.map(linhaPedido).join("")}</ul>` : "";
    lista($(".seus", el), d.amigos, {
      limite: 8, convida: chamaDaqui, vazio: "<p>Ninguém na lista ainda. Mande seu link: a pessoa aparece aqui quando o pedido for aceito.</p>",
      tira: (a, b) => { if (confirm(`Tirar ${a.nome || "Jogador"} dos seus amigos? Você também some da lista dessa pessoa.`)) muda(b, "/tirar", a.id, `${chama(a)} saiu da sua lista.`); },
    });
    $(".placar ol", el).innerHTML = classifica([eu, ...d.amigos]).map(linhaPlacar).join("");
    $(".meu-codigo", el).textContent = separa(d.codigo);
    for (const b of el.querySelectorAll("[data-copia],[data-manda]")) b.disabled = false;
    $("[data-copia]", el).onclick = () => copia(linkDe(d.codigo), "Link de amigo copiado.");
    $("[data-manda]", el).onclick = () => manda("Seja meu amigo na Sala de Jogos", linkDe(d.codigo), "Link de amigo copiado.");
    const de = (id) => chama(d.pedidos.find((p) => p.id === id));
    for (const b of el.querySelectorAll("[data-aceita]")) b.onclick = () => muda(b, "/aceitar", b.dataset.aceita, `${de(b.dataset.aceita)} agora é seu amigo.`);
    for (const b of el.querySelectorAll("[data-recusa]")) b.onclick = () => muda(b, "/recusar", b.dataset.recusa, "Pedido recusado.");
    el.removeAttribute("data-espera");
    dispatchEvent(new CustomEvent("pedidos", { detail: d.pedidos.length })); // a bolinha do menu muda na hora
  };
  const tinha = dados();
  if (tinha) pinta(tinha);
  try {
    const d = await busca(agora);
    if (d !== tinha && el.isConnected) pinta(d);
  } catch (x) {
    if (!aberta()) return repinta(); // o prazo acabou: a tela pede para entrar de novo
    if (tinha) return;
    el.dataset.espera = "falhou";
    $(".seus", el).innerHTML = `<p class="erro" role="alert">${esc(x.message)}</p><button type="button" class="botao">Tentar de novo</button>`;
    $(".seus button", el).onclick = (e) => { e.target.disabled = true; enche(el, true); };
  }
}

/** O bloco da tela Amigos: pedidos, lista com "Chamar", o código e o placar total. Sem conta, explica e oferece o Google. */
export function amigosNaTela(el) {
  bloco = el;
  el.className = "bloco amigos"; el.setAttribute("aria-labelledby", "tAmigos");
  if (!aberta()) {
    const venceu = leJson("sala-conta");
    el.innerHTML = `<header><div><h2 id="tAmigos">${venceu ? "Entre de novo na sua conta" : "Lista de amigos e placar total"}</h2><p>${venceu ? "Seu prazo neste aparelho acabou. Seus amigos e o placar total continuam na conta." : "Com a conta Google você adiciona amigos, chama cada um com um toque e vê quem ganhou mais partidas entre vocês. É opcional: a sala e o link funcionam sem conta."}</p></div></header><div class="botoes">${botaoGoogle}</div><p class="miudo">O site não guarda seu e-mail. <a href="/privacidade">O que o site guarda</a></p>`;
    return undefined;
  }
  el.dataset.espera = "sim"; // o placar e o código só aparecem depois da resposta
  el.innerHTML = `<div class="esperando"></div><div class="lados">
    <div class="lista"><h2 id="tAmigos">Seus amigos</h2><div class="ir-para-sala" hidden></div><div class="seus"><p role="status">Buscando seus amigos…</p></div></div>
    <div class="placar"><h2>Placar total</h2><ol class="gente"></ol><p class="miudo">Conta cada partida ganha com a conta aberta, em sala com 2 ou mais pessoas. Alguns jogos não contam, e a sala mostra quais. Começou do zero: o que foi ganho antes de existir o placar não entra.</p></div>
    <div class="adiciona"><h2>Adicionar alguém</h2><p>Seu código de amigo</p><p class="codigo-amigo meu-codigo">&nbsp;</p><div class="botoes"><button type="button" class="botao" data-copia disabled>Copiar meu link</button><button type="button" class="botao" data-manda disabled ${navigator.share ? "" : "hidden"}>Compartilhar</button></div>
      <form novalidate>${campoNome()}<label class="campo" for="codigoAmigo">Código ou link de alguém</label><div class="linha"><input id="codigoAmigo" maxlength="200" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="send"><button class="botao forte">Adicionar</button></div><p class="erro" role="alert"></p></form></div></div>`;
  poeIr();
  $("form", el).onsubmit = async (e) => {
    e.preventDefault();
    const campo = $("#codigoAmigo", el), codigo = leCodigo(campo.value);
    if (!codigo) { $("form .erro", el).textContent = campo.value.trim() ? "O código tem 8 letras e números. Confira com a pessoa." : "Escreva o código que a pessoa mandou."; return campo.focus(); }
    if (await envia(e.target, codigo)) { campo.value = ""; $("[name=nome]", el)?.parentNode.remove(); atualizaAmigos(); }
  };
  return enche(el);
}

// ---------- Na tela da sala ----------

/** A lista curta da tela da sala. Sem conta, explica e oferece o Google; se o site não tem contas, não aparece. */
export async function chamarAmigos(el, sala) {
  let d = null;
  el.classList.add("amigos", "chamar"); el.setAttribute("aria-labelledby", "tChamar");
  const titulo = '<h2 id="tChamar">Chamar amigos</h2>';
  async function olha() {
    const c = leJson("sala-conta");
    try {
      d = await busca(true);
      if (!$(".seus", el)) el.innerHTML = titulo + '<div class="seus"></div>';
      lista($(".seus", el), d.amigos, {
        limite: 5, convida: async (a) => ({ ...await pede("/chamar", { id: a.id, sala }), sala }),
        vazio: '<p>Sua lista de amigos está vazia. <a href="/#/amigos" target="_blank">Adicionar amigos</a></p>',
      });
      el.hidden = false;
    } catch (x) {
      if (x.codigo === 401) {
        el.innerHTML = `${titulo}<p>${c ? "Seu prazo na conta acabou. Entre de novo para chamar seus amigos." : "Com a conta Google você guarda uma lista de amigos e chama cada um daqui. É opcional."} Depois você volta para esta sala.</p><div class="botoes">${botaoGoogle}</div>`;
        el.hidden = false;
      } else if (!d) el.hidden = true; // site sem contas, ou fora do ar: a sala segue com o link
    }
  }
  addEventListener("perfil", () => { if (d && !aberta()) olha(); }); // o prazo acabou enquanto a tela estava aberta
  await olha();
  setInterval(() => { if (!document.hidden && aberta() && d && el.isConnected && !el.contains(document.activeElement)) olha(); }, 60e3);
}

// ---------- O aviso de convite ----------

let caixa = null;
/** Um convite na tela, com "Entrar" e "Agora não". Fica até a pessoa responder ou o convite vencer. */
export function mostraConvite({ nome: de, sala }) {
  if (!caixa) {
    caixa = document.createElement("div");
    caixa.id = "convites"; caixa.popover = "manual";
    caixa.setAttribute("role", "region"); caixa.setAttribute("aria-label", "Convites"); caixa.setAttribute("aria-live", "polite");
    // Com uma janela aberta, o resto da página não recebe toque: o aviso muda para dentro dela, e sai quando ela fecha
    const poe = () => {
      const onde = [...document.querySelectorAll("dialog[open]")].at(-1) || document.body;
      if (caixa.parentNode !== onde) onde.append(caixa);
      if (caixa.showPopover && !caixa.matches(":popover-open")) caixa.showPopover();
    };
    poe();
    new MutationObserver(poe).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["open"] });
  }
  const x = document.createElement("div");
  x.className = "convite-amigo"; x.dataset.sala = sala;
  x.innerHTML = `<p><strong>${esc(de || "Um amigo")}</strong> chamou você para jogar.<small>Sala ${esc(sala)}</small></p><div class="botoes"><a class="botao forte" href="/${esc(sala)}">Entrar</a><button type="button" class="botao">Agora não</button></div>`;
  const fecha = () => { const tinha = x.contains(document.activeElement); x.remove(); if (tinha) foca($(".convite-amigo a") || $("dialog[open] h2") || $("h1")); };
  $("button", x).onclick = fecha;
  x.onkeydown = (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); fecha(); } };
  setTimeout(() => {
    caixa.querySelector(`[data-sala="${sala}"]`)?.remove(); // chamou de novo para a mesma sala: fica só o último
    while (caixa.children.length > 2) caixa.firstChild.remove();
    caixa.append(x);
  }, 60); // o leitor de tela só fala o que chega depois de a caixa já estar na página
  setTimeout(fecha, 300e3);
  if (bloco?.isConnected && dados()) enche(bloco); // a tela Amigos também mostra o convite na lista
}
