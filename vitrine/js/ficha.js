// A ficha de um jogo: o que é, como se joga, as telas, a nota e os botões de jogar.
import { $, CATEGORIAS, IMAGENS, porId, esc, icone, capa, botaoFavorito, nota, plural, data, duracao, quando, foca } from "./pecas.js";
import { perfil, avalia, nome, mudaNome } from "./perfil.js";
import { jogaSozinho, jogaComAmigos, noMeio, diaDaVigilia } from "./partida.js";
import * as comunidade from "./comunidade.js";

const caixa = $("#ficha");
let aberto = null;

function botoes(j) {
  const meio = noMeio().includes(j.id);
  if (j.abre !== "sala") {
    const dia = j.id === "vigilia" && diaDaVigilia();
    return `<div class="botoes"><a class="botao forte grande" href="${j.rota}">${icone("jogar")}${dia ? `Continuar no dia ${dia}` : meio ? "Continuar de onde parou" : "Jogar"}</a></div>
      <p class="mini">${j.modos.includes("presencial") ? "Com os amigos no mesmo lugar e um aparelho só." : "Lá dentro você escolhe se joga sozinho ou com amigos."}</p>`;
  }
  const so = j.modos.includes("sozinho");
  return `<label class="campo">Seu nome no jogo<input id="seuNome" maxlength="14" autocomplete="off" value="${esc(nome())}" placeholder="Jogador"></label>
    <div class="botoes">${meio && so ? `<button type="button" class="botao forte grande" data-abre="segue">${icone("jogar")}Continuar de onde parei</button>` : ""}
    ${so ? `<button type="button" class="botao ${meio ? "" : "forte"} grande" data-abre="${meio ? "zero" : "so"}">${meio ? "Começar do zero" : icone("jogar") + "Jogar sozinho"}</button>` : ""}
    <button type="button" class="botao ${so ? "" : "forte"} grande" data-abre="turma">${icone("turma")}Jogar com amigos</button></div>
    ${so ? "" : `<p class="mini">${j.modos.includes("presencial") ? "Cada um entra com o próprio aparelho, de casa ou com todo mundo reunido. Na sala, você escolhe o jeito." : "Só com amigos, porque as perguntas são sobre vocês."}</p>`}<p class="erro" role="alert"></p>`;
}

const estrelas = (j, minha) => `<div class="estrelas" role="radiogroup" aria-label="Sua nota">${[1, 2, 3, 4, 5].map((n) => `<button type="button" role="radio" data-nota="${n}" aria-checked="${n === minha}" aria-label="${plural(n, "estrela", "estrelas")}" class="${n <= minha ? "sim" : ""}" tabindex="${n === (minha || 1) ? 0 : -1}">★</button>`).join("")}</div>`;
function avaliacao(j) {
  const p = perfil(), c = comunidade.de(j.id), minha = p.notas[j.id] || 0;
  return `<h3>Avaliações</h3><p class="media">${c.notas ? `${nota(j.id)} em ${plural(c.notas, "avaliação", "avaliações")}` : "Ninguém avaliou ainda."}</p>
    ${p.jogos[j.id] ? `<p>${minha ? "Sua nota" : "O que você achou?"}</p>${estrelas(j, minha)}${minha ? '<button type="button" class="link" data-nota="0">Tirar minha nota</button>' : ""}` : '<p class="mini">Jogue uma vez para dar a sua nota.</p>'}`;
}

const COMO = { sozinho: "sozinho", amigos: "com amigos", presencial: "no mesmo lugar" };
function tabela(j) {
  const p = perfil(), c = comunidade.de(j.id), meu = p.jogos[j.id];
  const dados = [["Pessoas", j.jogadores.texto], ["Tipo", j.categorias.map((k) => CATEGORIAS[k]).join(", ")],
    ["Como jogar", j.modos.map((m) => COMO[m]).join(" ou ")],
    ["No site desde", data(j.adicionado)], ...(c.pessoas ? [["Quem já jogou", plural(c.pessoas, "pessoa", "pessoas")]] : []),
    ...(meu ? [["Você jogou", `${plural(meu.vezes, "vez", "vezes")}, ${duracao(meu.segundos)}. A última foi ${quando(meu.ultima)}.`]] : [])];
  return dados.map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join("");
}

function desenha(j) {
  caixa.style.setProperty("--jogo", j.cor);
  caixa.innerHTML = `<p class="so-leitor" role="status" data-dito></p><div class="topo">${capa(j.id, true, "")}<button type="button" class="fecha" aria-label="Fechar">${icone("fecha")}</button><div class="titulo"><h2 id="tFicha" tabindex="-1">${esc(j.nome)}</h2><p>${esc(j.resumo)}</p></div></div>
    <div class="corpo"><div class="principal"><section class="jogar">${botoes(j)}</section>
      ${j.descricao ? `<p class="descricao">${esc(j.descricao)}</p>` : ""}
      ${j.telas.length ? `<div class="telas">${j.telas.map((t) => `<a href="${IMAGENS}/telas/${t.arquivo}" target="_blank" rel="noopener"><img src="${IMAGENS}/telas/${t.arquivo}" width="960" height="540" alt="${esc(t.alt)}" loading="lazy" decoding="async"></a>`).join("")}</div>` : ""}
      ${j.comoJogar.length ? `<h3>Como se joga</h3><ol>${j.comoJogar.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>` : ""}</div>
    <aside><div class="guardar">${botaoFavorito(j)}<button type="button" class="botao leve" data-link>Copiar link</button></div>
      ${j.destaques.length ? `<ul class="destaques">${j.destaques.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
      <dl>${tabela(j)}</dl><section class="avaliar">${avaliacao(j)}</section></aside></div>`;
}

export function abreFicha(id) {
  const j = porId(id);
  aberto = j;
  desenha(j);
  if (!caixa.open) caixa.showModal();
  caixa.scrollTop = 0;
  $("#tFicha").focus({ preventScroll: true });
}
export const fechaFicha = () => { aberto = null; if (!caixa.open) return; caixa.close(); if (document.activeElement === document.body) foca($("#tela h1")); };
/** Os números da turma chegaram depois de a ficha abrir. */
export function atualizaFicha() {
  if (!aberto) return;
  const el = $(".avaliar", caixa), dentro = el.contains(document.activeElement);
  el.innerHTML = avaliacao(aberto); $("aside dl", caixa).innerHTML = tabela(aberto);
  if (dentro) $('[role=radio][tabindex="0"]', el)?.focus();
}

/** `sai` é chamado quando a pessoa fecha: quem cuida do endereço decide para onde voltar. */
export function ligaFicha(sai) {
  caixa.addEventListener("cancel", (e) => { e.preventDefault(); sai(); });
  caixa.addEventListener("click", async (e) => {
    if (e.target === caixa || e.target.closest(".fecha")) return sai();
    const abre = e.target.closest("[data-abre]"), n = e.target.closest("[data-nota]"), link = e.target.closest("[data-link]");
    if (n) { avalia(aberto.id, +n.dataset.nota); atualizaFicha(); await comunidade.sincroniza(); await comunidade.busca(); atualizaFicha(); }
    if (link) {
      const url = `${location.origin}/#/jogo/${aberto.id}`;
      try { await navigator.clipboard.writeText(url); link.textContent = "Link copiado"; $("[data-dito]", caixa).textContent = "Link copiado."; } catch { link.textContent = url; }
    }
    if (abre && !abre.disabled) {
      const erro = $(".erro", caixa), antes = abre.innerHTML;
      const novo = $("#seuNome").value.trim();
      if (novo || abre.dataset.abre !== "turma") mudaNome(novo); // campo vazio não apaga o nome que já vale na sala
      erro.textContent = ""; abre.disabled = true; abre.textContent = "Abrindo…";
      try { await (abre.dataset.abre === "turma" ? jogaComAmigos(aberto.id) : jogaSozinho(aberto.id, abre.dataset.abre === "zero")); } catch (x) { erro.textContent = x.message; abre.disabled = false; abre.innerHTML = antes; abre.focus(); }
    }
  });
  caixa.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.id === "seuNome") { e.preventDefault(); $("[data-abre].forte", caixa).click(); }
    const passo = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key], r = e.target.closest?.("[role=radio]");
    if (passo && r) { e.preventDefault(); $(`[role=radio][data-nota="${Math.min(5, Math.max(1, +r.dataset.nota + passo))}"]`, caixa).focus(); }
  });
}
