// A noite da turma nas telas da sala: o placar "Hoje nesta sala", o campeonato e a roleta.
// Quem faz as contas é o servidor; aqui só se mostra o campo `noite` do estado, sem redesenhar o que não mudou.
import { $, porId, esc, emblema, medalha, capa, plural, foca, avisa, calmo } from "./pecas.js";
import { DA_SALA, pede, corDe, telao, saindo } from "./votacao.js";

const MINIMO = 3, MAXIMO = 5, GIRO = 4400, PARADA = 24; // o giro em ms e a casa da fita em que ele para
const lista = new Intl.ListFormat("pt-BR");
const nomeDe = (k) => esc(porId(k)?.nome ?? k);
const peao = (nome) => `<i class="peao" style="--c:${corDe(nome)}" aria-hidden="true">${esc([...nome][0]?.toUpperCase() ?? "")}</i>`;
const gente = (nomes) => esc(lista.format(nomes));
const pontos = (n) => plural(n, "ponto", "pontos");
const diz = (texto) => { $("#dito").textContent = texto; }; // só para o leitor de tela

let dono = false, abreJogo, continua, aoMudar, atual = null;

/** Redesenha um pedaço só quando ele muda, e devolve o teclado ao mesmo botão. */
const feito = new WeakMap();
function desenha(el, html) {
  el.hidden = !html;
  if (feito.get(el) === html) return;
  feito.set(el, html);
  const aqui = el.contains(document.activeElement) && document.activeElement, acao = aqui && aqui.dataset.faz;
  el.innerHTML = html;
  if (aqui) foca((acao && $(`[data-faz="${acao}"]`, el)) || $("h2", el));
}

// ---------- Hoje nesta sala ----------

const PLACAR = `<h2 id="tHoje">Hoje nesta sala</h2><p class="ultima"></p><ol class="dia"></ol>
  <p class="mini">Só contam partidas com 2 ou mais pessoas. Alguns jogos não contam.</p><details class="mini"><summary>Ver quais não contam</summary><p></p></details>`;
function placar(n) {
  const el = $("#hoje"), hoje = n?.hoje ?? [];
  desenha(el, hoje.length ? PLACAR : "");
  if (!hoje.length) return;
  const u = n.ultimo, fora = DA_SALA.filter((k) => !n.contam.includes(k));
  desenha($(".ultima", el), u?.vencedores.length ? `Última partida: ${gente(u.vencedores)} ${u.vencedores.length > 1 ? "ganharam" : "ganhou"} em ${nomeDe(u.jogo)}.` : "");
  desenha($("ol", el), hoje.map((p) => `<li>${peao(p.nome)}<span>${esc(p.nome)}</span><b>${plural(p.vitorias, "vitória", "vitórias")}</b></li>`).join(""));
  $("details", el).hidden = !fora.length;
  desenha($("details p", el), esc(lista.format(fora.map((k) => porId(k).nome))) + ".");
}

// ---------- O campeonato ----------

const REGRA = "Em cada jogo, o 1º lugar ganha 5 pontos, o 2º ganha 3, o 3º ganha 2 e os outros, 1.";

function campeonato(n) {
  const c = n?.campeonato, el = $("#campeonato");
  if (!c) return desenha(el, n && dono ? `<h2 id="tCampeonato">Campeonato da noite</h2><p>Escolha de ${MINIMO} a ${MAXIMO} jogos e some os pontos até o pódio.</p><button type="button" class="botao" data-faz="monta">Montar campeonato</button>` : "");
  const jogos = c.jogos.map((k) => {
    const r = c.rodadas.find((x) => x.jogo === k), primeiros = r?.lugares.filter((x) => x.lugar === 1).map((x) => x.nome) ?? [];
    const agora = !r && k === c.proximo;
    return `<li class="${r ? "feito" : agora ? "agora" : ""}"${agora ? ' aria-current="step"' : ""}>${capa(k, false, "")}<div><strong>${nomeDe(k)}</strong><small>${r ? (primeiros.length ? `1º lugar: ${gente(primeiros)}` : "Terminou") : agora ? "É o próximo" : "Falta jogar"}</small></div></li>`;
  }).join("");
  const tabela = c.tabela.length ? `<table class="tabela"><caption class="so-leitor">Pontos do campeonato</caption><thead class="so-leitor"><tr><th scope="col">Lugar</th><th scope="col">Nome</th><th scope="col">Pontos</th></tr></thead><tbody>${
    c.tabela.map((p) => `<tr><td>${p.lugar}º</td><th scope="row"><div>${peao(p.nome)}<span>${esc(p.nome)}</span></div></th><td>${pontos(p.pontos)}</td></tr>`).join("")}</tbody></table>` : '<p class="sem">A tabela aparece depois do primeiro jogo.</p>';
  desenha(el, `<header><h2 id="tCampeonato">Campeonato da noite</h2><p>${c.acabou ? "Acabou" : `${c.feitos} de ${plural(c.jogos.length, "jogo feito", "jogos feitos")}`}</p></header>
    <div class="partes"><ol class="trilha">${jogos}</ol><div>${tabela}<p class="mini">${REGRA}</p></div></div>
    ${!dono ? "" : `<div class="botoes">${c.acabou ? '<button type="button" class="botao" data-faz="monta">Novo campeonato</button><button type="button" class="botao leve" data-faz="fecha">Fechar o pódio</button>'
      : '<button type="button" class="botao" data-faz="pula">Pular este jogo</button><button type="button" class="botao leve" data-faz="encerra">Encerrar</button>'}</div>`}`);
}

/** Um degrau para cada colocação. Quem empatou divide o degrau. */
function podio(c) {
  const degraus = [2, 1, 3].map((l) => [l, c.tabela.filter((p) => p.lugar === l)]).filter(([, quem]) => quem.length);
  if (!degraus.length) return `${emblema("coroa", "#5b67ab")}<h2>O campeonato acabou sem pontos</h2><p>Nenhum jogo chegou ao fim.</p>`;
  const campeoes = degraus.find(([l]) => l === 1)[1].map((p) => p.nome);
  return `<p>Fim do campeonato</p><h2>${campeoes.length > 3 ? `${campeoes.length} pessoas empatadas em 1º` : `${gente(campeoes)} ${campeoes.length > 1 ? "ganharam" : "ganhou"}`}</h2>
    <ul class="podio">${degraus.map(([l, quem]) => `<li class="l${l}"><div>${medalha({ metal: ["ouro", "prata", "bronze"][l - 1], simbolo: l === 1 ? "coroa" : "estrela" }, true)}${quem.slice(0, 3).map((p) => `<strong>${esc(p.nome)}</strong>`).join("")}${quem.length > 3 ? `<small>e mais ${quem.length - 3}</small>` : ""}<small>${pontos(quem[0].pontos)}</small></div><b>${l}º<span class="so-leitor"> lugar</span></b></li>`).join("")}</ul>`;
}

// ---------- A roleta ----------

let visto, gira = false, volta, comecou = false; // visto: o último sorteio que esta tela já mostrou

/** A fita de capas corre e para com o jogo sorteado no meio. A ordem é a mesma em todas as telas. */
function girando(s) {
  const marca = `gira ${s.n}`;
  if ($("#telao").dataset.marca === marca) return;
  const n = s.jogos.length, comeco = s.jogos.indexOf(s.jogo) - PARADA;
  const casas = Array.from({ length: PARADA + 3 }, (_, i) => s.jogos[(((comeco + i) % n) + n) % n]);
  telao(marca, [], `<p>Girando a roleta…</p><div class="janela" aria-hidden="true"><div class="fita">${casas.map((k) => `<span>${capa(k, false, "")}</span>`).join("")}</div></div>`, "roleta");
  const fita = $("#telao .fita"), passo = fita.firstChild.getBoundingClientRect().width / fita.getBoundingClientRect().width * 100, meio = (100 - passo) / 2;
  fita.animate({ transform: [`translateX(${meio}%)`, `translateX(${meio - PARADA * passo}%)`] }, { duration: GIRO - 500, easing: "cubic-bezier(.15,.75,.15,1)", fill: "both" }).currentTime = s.ha * 1000;
}
function parou(s, avisar) {
  const j = porId(s.jogo), nome = nomeDe(s.jogo);
  telao(`parou ${s.n} ${s.jogo}`, [s.jogo], `<p>A roleta parou em</p><h2>${nome}</h2><p class="cabem">${esc(j.jogadores.texto)}</p>${
    dono ? `<div class="botoes"><button type="button" class="botao forte grande" data-faz="sorteado" aria-label="Abrir ${nome}">Abrir</button><button type="button" class="botao grande" data-faz="gira">Girar de novo</button></div>` : "<p>Quem criou a sala abre o jogo.</p>"}`);
  if (!avisar) return;
  const c = $("#telao").getBoundingClientRect(), naTela = c.bottom > 150 && c.top < innerHeight - 150;
  if (naTela) diz(`A roleta parou em ${j.nome}.`); else avisa(`A roleta parou em ${nome}`); // quem está lá embaixo, na lista, também fica sabendo
}
function roleta(s) {
  const novo = s.n !== visto, falta = GIRO - s.ha * 1000;
  if (novo) {
    visto = s.n;
    clearTimeout(volta);
    diz("");
    // Quem acabou de chegar e quem desligou as animações já veem o resultado
    gira = comecou && !calmo() && falta > 1200 && s.jogos.includes(s.jogo);
    if (gira) volta = setTimeout(() => { gira = false; if (!saindo() && palcoDaRoleta(atual) && atual.noite.sorteio.n === s.n) parou(s, true); }, falta);
  }
  if (gira) girando(s); else parou(s, novo && comecou);
}

// ---------- O telão ----------

const palcoDaRoleta = (e) => !!(e.noite?.sorteio && porId(e.noite.sorteio.jogo) && !e.noite.campeonato && (dono || !e.partida));

/** O campeonato e a roleta tomam o telão da votação. Devolve se tomaram. */
function palco(e) {
  const c = e.noite?.campeonato;
  if (e.partida && !dono) return false; // a partida aberta vem antes de tudo
  if (c?.acabou) telao(`podio ${JSON.stringify(c.tabela)}`, [], podio(c), "premio", "#ffd45c");
  else if (c?.proximo) telao(`campeonato ${c.feitos} ${c.jogos.length} ${c.proximo}`, [c.proximo], `<p>Campeonato, jogo ${c.feitos + 1} de ${c.jogos.length}</p><h2>${nomeDe(c.proximo)}</h2>${
    dono ? '<button type="button" class="botao forte grande" data-faz="proximo">Próximo jogo</button>' : "<p>Quem criou a sala abre o jogo.</p>"}`);
  else if (palcoDaRoleta(e)) roleta(e.noite.sorteio);
  else return false;
  return true;
}

/** Mostra a parte da noite. Uma sala sem ela, ou com algo estranho nela, continua funcionando como antes. */
export function mostraNoite(e) {
  atual = e;
  let tomou = false;
  try {
    placar(e.noite);
    campeonato(e.noite);
    $(".frente").classList.toggle("disputa", !!e.noite?.campeonato);
    tomou = palco(e);
  } catch (erro) { console.error(erro); }
  if (e.noite) comecou = true;
  return tomou;
}
export const botaoRoleta = '<button type="button" class="botao grande" data-faz="gira">Girar a roleta</button>';

// ---------- O que só quem criou a sala faz ----------

let ocupado = false;
async function manda(rota, d, erro) {
  if (ocupado || saindo()) return false;
  ocupado = true;
  const [codigo, r] = await pede(rota, d).catch(() => [0]);
  ocupado = false;
  if (codigo === 200) await aoMudar(); else avisa(esc(r?.erro || erro), "ruim");
  return codigo === 200;
}
const abreProximo = () => manda("proximo", {}, "O jogo não abriu. Tente de novo.");

let escolhidos = [];
function cabe(k) {
  const { min, max, texto } = porId(k).jogadores, n = atual.gente.length;
  return n > max || (n > 1 && n < min) ? `<small class="aperta">${esc(texto)}. Vocês são ${n}.</small>` : `<small>${esc(texto)}</small>`;
}
function marca() {
  for (const b of document.querySelectorAll("#opcoes button")) {
    const i = escolhidos.indexOf(b.dataset.k);
    b.setAttribute("aria-pressed", i >= 0);
    b.setAttribute("aria-disabled", i < 0 && escolhidos.length >= MAXIMO);
    $("b", b).textContent = i >= 0 ? `${i + 1}º` : "";
  }
  const n = escolhidos.length, falta = MINIMO - n;
  $("#quantosJogos").textContent = falta > 0 ? `${falta > 1 ? "Faltam" : "Falta"} ${plural(falta, "jogo", "jogos")}` : `${n} de ${MAXIMO} jogos`;
  $("#comeca").disabled = falta > 0;
}
function monta() {
  escolhidos = [];
  $("#regra").textContent = REGRA;
  $("#opcoes").innerHTML = DA_SALA.filter((k) => atual.noite.contam.includes(k)).map((k) => `<button type="button" data-k="${k}" style="--jogo:${porId(k).cor}"><span class="tela">${capa(k)}<b></b></span><strong>${nomeDe(k)}</strong>${cabe(k)}</button>`).join("");
  marca();
  $("#monta").showModal();
  $("#opcoes").scrollTop = 0;
}
/** Leva a pessoa ao telão, que é onde a próxima coisa acontece. */
function aoTelao() {
  foca($("#telao button") || $("#telao h2"));
  $("#telao").scrollIntoView({ block: "center", behavior: calmo() ? "auto" : "smooth" });
}

const FAZ = {
  monta,
  gira: () => manda("sortear", {}, "A roleta não girou. Tente de novo."),
  sorteado: () => atual.noite?.sorteio && abreJogo(atual.noite.sorteio.jogo),
  // Um jogo que ficou no meio pode continuar de onde parou; os outros abrem do zero
  proximo: () => { const k = atual.noite?.campeonato?.proximo; if (k && atual.andando?.includes(k)) continua(k, abreProximo); else abreProximo(); },
  pula: () => manda("proximo", { pula: true }, "Não consegui pular o jogo. Tente de novo."),
  encerra: () => { $("#encerra").returnValue = ""; $("#encerra").showModal(); },
  fecha: () => manda("campeonato", { fim: true }, "Não consegui encerrar. Tente de novo."),
};

/** Liga os botões da noite na tela de quem criou a sala. `abre` abre um jogo, `segue` pergunta se ele continua de onde parou e `muda` olha a sala de novo. */
export function ligaDono({ abre, segue, muda }) {
  dono = true; abreJogo = abre; continua = segue; aoMudar = muda;
  document.addEventListener("click", (e) => { const b = e.target.closest("[data-faz]"); if (b && !saindo()) FAZ[b.dataset.faz](); });
  $("#opcoes").onclick = (e) => {
    const k = e.target.closest("[data-k]")?.dataset.k;
    if (!k) return;
    if (escolhidos.includes(k)) escolhidos = escolhidos.filter((x) => x !== k);
    else if (escolhidos.length < MAXIMO) escolhidos.push(k);
    marca();
  };
  $("#monta form").onsubmit = async (e) => {
    if (e.submitter?.id !== "comeca") return;
    e.preventDefault();
    if (!await manda("campeonato", { jogos: escolhidos }, "O campeonato não começou. Tente de novo.")) return;
    $("#monta").close();
    aoTelao();
  };
  $("#encerra").onclose = () => { if ($("#encerra").returnValue === "sim") FAZ.fecha(); };
}
