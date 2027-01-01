// Todos os jogos, com busca, filtros e ordem, e a prateleira de favoritos.
import { $, JOGOS, CATEGORIAS, porId, esc, cartao, grade, vazio, plural, data } from "./pecas.js";
import { perfil } from "./perfil.js";
import { noMeio } from "./partida.js";
import * as comunidade from "./comunidade.js";
import { acendeSala } from "./turma.js";

const MODOS = { sozinho: "Sozinho, contra robôs", amigos: "Com amigos, de longe", presencial: "No mesmo lugar" };
const nota = (j) => comunidade.de(j.id).nota || 0;
const ORDENS = {
  site: ["Padrão", (a, b) => a.ordem - b.ordem],
  populares: ["Mais jogados", (a, b) => comunidade.de(b.id).pessoas - comunidade.de(a.id).pessoas || comunidade.de(b.id).vezes - comunidade.de(a.id).vezes || a.ordem - b.ordem],
  notas: ["Melhores notas", (a, b) => nota(b) - nota(a) || comunidade.de(b.id).notas - comunidade.de(a.id).notas || a.ordem - b.ordem],
  novos: ["Novos", (a, b) => b.adicionado.localeCompare(a.adicionado) || b.ordem - a.ordem],
  az: ["De A a Z", (a, b) => a.nome.localeCompare(b.nome, "pt")],
};
const liso = (t) => t.normalize("NFD").replace(/[\u0300-\u036f'’]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ");
const textos = new Map(JOGOS.map((j) => [j.id, { nome: liso(j.nome), resto: liso([j.resumo, j.descricao, ...(j.apelidos || []), ...j.destaques, ...j.categorias.map((c) => CATEGORIAS[c]), ...j.modos.map((m) => MODOS[m])].join(" ")) }]));
const VAZIAS = new Set(["jogo", "jogos", "de", "do", "da", "para", "com", "o", "a"]);

/** Quanto o jogo combina com a busca: o nome vale mais do que a descrição. Zero é não combina. */
function combina(j, palavras) {
  const t = textos.get(j.id);
  let soma = 0;
  for (const p of palavras) {
    const v = t.nome.startsWith(p) ? 4 : t.nome.includes(" " + p) ? 3 : t.nome.includes(p) ? 2 : t.resto.includes(" " + p) || t.resto.startsWith(p) ? 1 : 0;
    if (!v) return 0;
    soma += v;
  }
  return soma;
}

export function acha({ q = "", tipo, modo, gente, ordem }) {
  const todas = liso(q).split(" ").filter(Boolean), uteis = todas.filter((p) => !VAZIAS.has(p)), palavras = uteis.length ? uteis : todas;
  let jogos = JOGOS.filter((j) => (!tipo || j.categorias.includes(tipo)) && (!modo || j.modos.includes(modo)) && (!gente || j.jogadores.max >= gente && j.jogadores.min <= gente));
  jogos = [...jogos].sort((ORDENS[ordem] || ORDENS.site)[1]);
  if (!palavras.length) return jogos;
  const valor = new Map(jogos.map((j) => [j.id, combina(j, palavras)]));
  jogos = jogos.filter((j) => valor.get(j.id));
  return ordem ? jogos : jogos.sort((a, b) => valor.get(b.id) - valor.get(a.id));
}

const opcoes = (o, atual, todos) => `${todos ? `<option value="">${todos}</option>` : ""}${Object.entries(o).map(([v, t]) => `<option value="${v}" ${v === atual ? "selected" : ""}>${Array.isArray(t) ? t[0] : t}</option>`).join("")}`;

/** `pedido` vem do endereço; `troca` põe a escolha no endereço, para voltar e compartilhar funcionarem. */
export function jogos(el, pedido, troca) {
  const gente = Object.fromEntries([2, 3, 4, 5, 6, 8, 10, 12].map((n) => [n, `${n} pessoas`]));
  const so = (campo, deve) => (Object.hasOwn(deve, pedido.get(campo)) ? pedido.get(campo) : ""); // o endereço pode trazer qualquer coisa
  const f = { q: pedido.get("q") || "", tipo: so("tipo", CATEGORIAS), modo: so("modo", MODOS), gente: +so("gente", gente), ordem: so("ordem", ORDENS) };
  if (!$("#resultado", el)) {
    el.innerHTML = `<header class="cabeca"><h1>Jogos</h1><p id="quantos" role="status"></p></header>
      <div class="filtros"><div class="abas" role="group" aria-label="Tipo de jogo"><button type="button" data-tipo="">Todos</button>${Object.entries(CATEGORIAS).map(([id, n]) => `<button type="button" data-tipo="${id}">${n}</button>`).join("")}</div>
      <div class="escolhas"><label>Como jogar<select name="modo">${opcoes(MODOS, f.modo, "Tanto faz")}</select></label><label>Quantas pessoas<select name="gente">${opcoes(gente, String(f.gente), "Tanto faz")}</select></label><label>Ordem<select name="ordem">${opcoes(Object.fromEntries(Object.entries(ORDENS).filter(([k]) => k !== "site")), f.ordem, ORDENS.site[0])}</select></label></div></div><div id="resultado"></div>`;
    $(".filtros", el).onclick = (e) => { const b = e.target.closest("[data-tipo]"); if (b) troca({ tipo: b.dataset.tipo }); };
    $(".filtros", el).onchange = (e) => troca({ [e.target.name]: e.target.value });
    $("#resultado", el).onclick = (e) => { if (e.target.closest("[data-limpa]")) { $("#busca").value = ""; troca({ q: "", tipo: "", modo: "", gente: "" }); $("#busca").focus(); } };
  }
  for (const b of el.querySelectorAll("[data-tipo]")) { const sim = b.dataset.tipo === f.tipo; if (sim && b.getAttribute("aria-pressed") !== "true") b.scrollIntoView({ block: "nearest", inline: "center" }); b.setAttribute("aria-pressed", sim); }
  for (const s of el.querySelectorAll("select")) s.value = f[s.name] || "";
  const achados = acha(f), p = perfil(), meio = noMeio(), filtrado = f.q || f.tipo || f.modo || f.gente;
  acendeSala(f.tipo ? JOGOS.find((j) => j.categorias.includes(f.tipo)).cor : "#7a5cff");
  $("#quantos", el).textContent = f.q ? `${plural(achados.length, "resultado", "resultados")} para “${f.q}”` : filtrado ? plural(achados.length, "jogo encontrado", "jogos encontrados") : `${plural(achados.length, "jogo", "jogos")} para jogar sozinho ou com a turma`;
  const linha = (j) => {
    const c = comunidade.de(j.id);
    if (f.ordem === "populares" && c.pessoas) return plural(c.pessoas, "pessoa jogou", "pessoas jogaram");
    if (f.ordem === "notas" && c.notas) return plural(c.notas, "avaliação", "avaliações");
    if (f.ordem === "novos") return `Chegou em ${data(j.adicionado)}`;
  };
  $("#resultado", el).innerHTML = achados.length ? '<h2 class="so-leitor">Resultados</h2>' + grade(achados.map((j) => cartao(j, { meio: meio.includes(j.id), linha: linha(j), gosta: !!p.favoritos[j.id] })))
    : vazio("Nenhum jogo com essa combinação", f.q ? `Nada apareceu para “${esc(f.q)}”. Confira a escrita ou procure pelo tipo, como “cartas” ou “futebol”.` : "Tire um dos filtros para ver mais jogos.", '<button type="button" class="botao" data-limpa>Limpar busca e filtros</button>');
}

export function favoritos(el) {
  const p = perfil(), ids = Object.keys(p.favoritos).sort((a, b) => p.favoritos[b] - p.favoritos[a]).filter(porId), meio = noMeio();
  acendeSala("#f7a3de");
  el.innerHTML = `<header class="cabeca"><h1>Favoritos</h1><p>${ids.length ? plural(ids.length, "jogo guardado neste aparelho", "jogos guardados neste aparelho") : "Os jogos que você marcar com o coração ficam aqui."}</p></header>${ids.length ? '<h2 class="so-leitor">Guardados</h2>' + grade(ids.map((id) => cartao(porId(id), { meio: meio.includes(id), gosta: true }))) : vazio("Sua prateleira está vazia", "Toque no coração de um jogo para guardar.", '<a class="botao forte" href="#/jogos">Ver os jogos</a>')}`;
}
