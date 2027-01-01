// As peças que aparecem em mais de uma tela: cartão de jogo, estrelas, medalha, emblema, ícones e avisos.
import catalogo from "./catalogo.js";
import { perfil, favorita } from "./perfil.js";
import * as comunidade from "./comunidade.js";

export const $ = (s, em = document) => em.querySelector(s);
export const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt()};`);
export const IMAGENS = document.documentElement.dataset.imagens;
export const JOGOS = catalogo.jogos, CATEGORIAS = catalogo.categorias, DESTAQUES = catalogo.destaques;
const indice = new Map(JOGOS.map((j) => [j.id, j]));
export const porId = (id) => indice.get(id);

const TRACOS = {
  inicio: "M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z",
  jogos: "M4 5h7v6H4zM13 5h7v6h-7zM4 13h7v6H4zM13 13h7v6h-7z",
  turma: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-4 2.8-6.5 6.5-6.5s6.5 2.5 6.5 6.5M16 4.5a3.3 3.3 0 0 1 0 6.3M18 14c2.2.8 3.5 2.9 3.5 6",
  coracao: "M12 20S4 15 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3C20 15 12 20 12 20z",
  pessoa: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20.5c0-4 3.5-6.5 8-6.5s8 2.5 8 6.5",
  busca: "M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM20 20l-4.8-4.8",
  jogar: "M8 5.5v13l10.5-6.5z",
  antes: "M14.5 5 8 12l6.5 7", depois: "M9.5 5 16 12l-6.5 7", fecha: "M6 6l12 12M18 6 6 18",
  pausa: "M8.5 5v14M15.5 5v14", baixa: "M12 4v10m0 0-4-4m4 4 4-4M5 19h14", sobe: "M12 15V5m0 0L8 9m4-4 4 4M5 19h14",
};
const CHEIOS = new Set(["jogar"]);
export const icone = (n) => `<svg class="icone${CHEIOS.has(n) ? " cheio" : ""}" viewBox="0 0 24 24" aria-hidden="true"><path d="${TRACOS[n]}"/></svg>`;

const EMBLEMA = {
  ficha: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5" fill="none" stroke="var(--furo)" stroke-width="1.8"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3" stroke="var(--furo)" stroke-width="2"/>',
  raio: '<path d="M13.5 2 4.5 13.5h5.7L9 22l10-12.5h-6z"/>',
  coroa: '<path d="M3 7.5 7.5 11 12 4l4.5 7L21 7.5 19 18H5zM5 19.5h14v2H5z"/>',
  dado: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><g fill="var(--furo)"><circle cx="8" cy="8" r="1.7"/><circle cx="16" cy="8" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="8" cy="16" r="1.7"/><circle cx="16" cy="16" r="1.7"/></g>',
  fantasma: '<path d="M4 21V11a8 8 0 0 1 16 0v10l-2.7-2-2.6 2-2.7-2-2.7 2-2.6-2z"/><g fill="var(--furo)"><circle cx="9" cy="11" r="1.8"/><circle cx="15" cy="11" r="1.8"/></g>',
  foguete: '<path d="M12 2c4 3 5 7 4.5 11l2.5 3v4l-4.5-2h-5L5 20v-4l2.5-3C7 9 8 5 12 2z"/><circle cx="12" cy="9.5" r="2" fill="var(--furo)"/>',
  controle: '<path d="M7 7h10a5 5 0 0 1 4.9 5.8l-.6 3.4a2.7 2.7 0 0 1-4.8 1.1L14.7 15H9.3l-1.8 2.3a2.7 2.7 0 0 1-4.8-1.1l-.6-3.4A5 5 0 0 1 7 7z"/><path d="M8 9.5v4M6 11.5h4" stroke="var(--furo)" stroke-width="1.6"/><g fill="var(--furo)"><circle cx="15" cy="12.5" r="1.1"/><circle cx="17.5" cy="10.5" r="1.1"/></g>',
  caveira: '<path d="M12 2.5c-5 0-8.5 3.5-8.5 8 0 3 1.5 5 3.5 6v3h10v-3c2-1 3.5-3 3.5-6 0-4.5-3.5-8-8.5-8z"/><g fill="var(--furo)"><circle cx="8.7" cy="11" r="2.1"/><circle cx="15.3" cy="11" r="2.1"/><path d="M12 13.5l1.2 2.2h-2.4z"/></g>',
  estrela: '<path d="m12 2.5 2.9 6.2 6.8.8-5 4.6 1.3 6.7-6-3.3-6 3.3 1.3-6.7-5-4.6 6.8-.8z"/>',
  raposa: '<path d="M3 3.5 8.5 7h7L21 3.5l-.5 9L12 21l-8.5-8.5z"/><g fill="var(--furo)"><circle cx="8.7" cy="12" r="1.3"/><circle cx="15.3" cy="12" r="1.3"/><path d="M10.7 17h2.6L12 18.7z"/></g>',
  bola: '<circle cx="12" cy="12" r="9.5"/><g fill="var(--furo)"><path d="m12 8 3.6 2.6-1.4 4.2H9.8l-1.4-4.2z"/><path d="M12 2.5 14 4l-2 1.5L10 4zM21 9.5l-.2 2.5-2-1.3.8-2.2zM3 9.5l.2 2.5 2-1.3-.8-2.2zM17 19.8l-2.3.9.3-2.4 2.3-.1zM7 19.8l2.3.9-.3-2.4-2.3-.1z"/></g>',
  espada: '<path d="M12 2c4.5 5 8 7.5 8 11.5a3.7 3.7 0 0 1-6.7 2.2c.2 2.3 1 4 2.7 5.3H8c1.7-1.3 2.5-3 2.7-5.3A3.7 3.7 0 0 1 4 13.5C4 9.5 7.5 7 12 2z"/>',
};
const desenho = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${EMBLEMA[n]}</svg>`;
export const emblema = (n, cor, classe = "") => `<span class="emblema ${classe}" style="--c:${cor}">${desenho(n)}</span>`;
export const medalha = (c, ganha) => `<span class="medalha ${c.metal}${ganha ? "" : " falta"}">${desenho(c.simbolo)}</span>`;

const ponto = (n) => n.toFixed(1).replace(".", ",");
export const plural = (n, um, varios) => `${n.toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;
export function duracao(segundos) {
  const min = Math.floor(segundos / 60), h = Math.floor(min / 60);
  return h ? `${h} h${min % 60 ? " " + (min % 60) + " min" : ""}` : min ? `${min} min` : "menos de 1 min";
}
export function quando(ms) {
  const meiaNoite = (t) => new Date(t).setHours(0, 0, 0, 0), dias = Math.round((meiaNoite(Date.now()) - meiaNoite(ms)) / 864e5);
  return dias <= 0 ? "hoje" : dias === 1 ? "ontem" : dias < 30 ? `há ${dias} dias` : new Date(ms).toLocaleDateString("pt-BR");
}
export const data = (iso) => new Date(iso + "T12:00:00").toLocaleDateString("pt-BR", { day: "numeric", month: "long" });

/** As notas de quem jogou. Sem nota nenhuma, não aparece nada. */
export function nota(id) {
  const c = comunidade.de(id);
  return c.notas ? `<span class="nota" role="img" aria-label="Nota ${ponto(c.nota)} de 5, ${plural(c.notas, "avaliação", "avaliações")}"><b aria-hidden="true">★</b>${ponto(c.nota)}</span>` : "";
}

const RECENTE = 5 * 864e5;
function selo(j, meio) {
  if (meio) return '<span class="selo forte">Ficou no meio</span>';
  if (Date.now() - Date.parse(j.adicionado) < RECENTE) return '<span class="selo novo">Novo</span>';
  return "";
}
export const botaoFavorito = (j, gosta = !!perfil().favoritos[j.id]) =>
  `<button type="button" class="gosta" data-gosta="${j.id}" aria-pressed="${gosta}" aria-label="${esc(j.nome)} nos favoritos">${icone("coracao")}</button>`;
export const capa = (id, grande = false, extra = 'loading="lazy"') =>
  `<img src="${IMAGENS}/capas/${id}${grande ? "-g" : ""}.webp" width="${grande ? 1280 : 480}" height="${grande ? 720 : 270}" alt="" decoding="async" ${extra}>`;

/** O cartão de um jogo. `linha` troca a linha de baixo, que normalmente diz o tipo e quantas pessoas jogam. */
export function cartao(j, { linha, meio = false, posto, gosta } = {}) {
  const tipo = CATEGORIAS[j.categorias[0]];
  return `<article class="cartao" style="--jogo:${j.cor}">
    <a href="#/jogo/${j.id}" class="capa"><span class="so-leitor">${esc(j.nome)}${posto ? `, ${posto}º lugar` : ""}. </span>${capa(j.id)}${selo(j, meio)}${posto ? `<span class="posto" aria-hidden="true">${posto}</span>` : ""}</a>
    <div class="legenda"><h3><a href="#/jogo/${j.id}" tabindex="-1">${esc(j.nome)}</a></h3>${nota(j.id)}
    <p>${linha ?? `${tipo} <i></i> ${esc(j.jogadores.texto)}`}</p></div>${botaoFavorito(j, gosta)}</article>`;
}
/** Uma fileira que corre para o lado, com setas no computador e o dedo no celular. */
export const fileira = (titulo, itens, { mais = "", sub = "", classe = "" } = {}) => `<section class="bloco">
  <header><div><h2>${titulo}</h2>${sub ? `<p>${sub}</p>` : ""}</div>${mais}<div class="setas"><button type="button" data-rola="-1" aria-label="Ver os anteriores">${icone("antes")}</button><button type="button" data-rola="1" aria-label="Ver os próximos">${icone("depois")}</button></div></header>
  <div class="fileira ${classe}">${itens.join("")}</div></section>`;
export const grade = (itens) => `<div class="grade">${itens.join("")}</div>`;
export const vazio = (titulo, texto, acao = "") => `<div class="vazio"><h2>${titulo}</h2><p>${texto}</p>${acao}</div>`;

/** Depois de redesenhar, o teclado continua de um lugar conhecido, e não do começo da página. */
export function foca(el) { if (!el) return; if (!el.matches("a,button,input,select,summary")) el.tabIndex = -1; el.focus({ preventScroll: true }); }

/** Um recado que some sozinho. */
export function avisa(html, classe = "") {
  const x = document.createElement("div");
  x.className = "aviso " + classe;
  x.innerHTML = html;
  const caixa = $("#avisos");
  const dito = $("dialog[open] [data-dito]");
  if (dito) { dito.textContent = ""; setTimeout(() => { dito.textContent = x.textContent; }, 60); } // com a ficha aberta, o leitor de tela não ouve o resto da página
  caixa.append(x);
  if (caixa.showPopover) { if (caixa.matches(":popover-open")) caixa.hidePopover(); caixa.showPopover(); } // reabrir põe o aviso por cima da ficha
  setTimeout(() => { x.classList.add("sai"); setTimeout(() => x.remove(), 300); }, 4200);
}

// Coração e setas funcionam em qualquer tela
document.addEventListener("click", (e) => {
  const g = e.target.closest("[data-gosta]"), s = e.target.closest("[data-rola]");
  if (g) {
    favorita(g.dataset.gosta);
    const sim = !!perfil().favoritos[g.dataset.gosta];
    for (const b of document.querySelectorAll(`[data-gosta="${g.dataset.gosta}"]`)) b.setAttribute("aria-pressed", sim);
  }
  if (s) { const f = s.closest(".bloco").querySelector(".fileira"); f.scrollBy({ left: s.dataset.rola * f.clientWidth * 0.85, behavior: calmo() ? "auto" : "smooth" }); }
});
export const calmo = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Esconde as setas quando não há para onde ir. */
export function ajeitaFileiras(em) {
  for (const f of em.querySelectorAll(".fileira")) {
    const [antes, depois] = f.closest(".bloco").querySelectorAll(".setas button");
    const olha = () => { antes.disabled = f.scrollLeft < 4; depois.disabled = f.scrollLeft + f.clientWidth > f.scrollWidth - 4; antes.parentNode.hidden = antes.disabled && depois.disabled; };
    f.addEventListener("scroll", olha, { passive: true });
    new ResizeObserver(olha).observe(f);
  }
}
