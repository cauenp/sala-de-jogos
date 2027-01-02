// A primeira tela: o banner, os amigos e as fileiras de jogos.
import { $, JOGOS, CATEGORIAS, DESTAQUES, porId, esc, icone, capa, cartao, fileira, botaoFavorito, nota, plural, quando, data, calmo, ajeitaFileiras } from "./pecas.js";
import { perfil } from "./perfil.js";
import { noMeio, minhaSala, diaDaVigilia } from "./partida.js";
import * as comunidade from "./comunidade.js";
import { acendeSala, formularioTurma, ligaTurma } from "./turma.js";

const PASSO = 8000, MINIMO_RANKING = 5; // menos que isso não enche a fileira
const CORES_TIPO = { cartas: "#ff7a6b", tabuleiro: "#4fce8a", rapido: "#ffc93f", leilao: "#a68bff", carreira: "#58b4ff", esportes: "#ff9f45", sobrevivencia: "#35d9c4", presencial: "#f7a3de" };

function banner() {
  return `<section class="banner" aria-roledescription="carrossel" aria-label="Jogos em destaque">
    <div class="palcos">${DESTAQUES.map((id, i) => {
      const j = porId(id);
      return `<article class="palco" data-i="${i}" style="--jogo:${j.cor}" ${i ? "inert" : ""}>${i ? capa(id, true, "").replace(" src=", " data-src=") : capa(id, true, 'fetchpriority="high"')}
        <div class="texto"><h2>${esc(j.nome)}</h2><p>${esc(j.resumo)}</p>
        <p class="dados">${nota(id)}<span>${esc(j.jogadores.texto)}</span><span>${CATEGORIAS[j.categorias[0]]}</span></p>
        <div class="botoes"><button type="button" class="botao forte" data-joga="${id}">${icone("jogar")}Jogar</button><a class="botao" href="#/jogo/${id}">Ver o jogo</a>${botaoFavorito(j)}</div></div></article>`;
    }).join("")}</div>
    <div class="fila" role="group" aria-label="Escolher o destaque"><button type="button" class="para" aria-label="Parar a troca automática">${icone("pausa")}</button>${DESTAQUES.map((id, i) => `<button type="button" data-vai="${i}" aria-label="${esc(porId(id).nome)}" aria-current="${!i}">${capa(id)}<span>${esc(porId(id).nome)}</span></button>`).join("")}</div>
  </section>`;
}

function ligaBanner(el) {
  const palcos = [...el.querySelectorAll(".palco")], botoes = [...el.querySelectorAll("[data-vai]")], para = $(".para", el);
  let agora = 0, parado = calmo(), relogio, proxima;
  // As capas grandes escondidas só baixam perto da vez delas
  const carrega = (i) => { const x = $("img[data-src]", palcos[i % palcos.length]); if (x) { x.src = x.dataset.src; x.removeAttribute("data-src"); } };
  const mostra = (i) => {
    agora = (i + palcos.length) % palcos.length;
    carrega(agora);
    palcos.forEach((p, k) => { p.classList.toggle("sim", k === agora); p.inert = k !== agora; });
    botoes.forEach((b, k) => b.setAttribute("aria-current", k === agora));
    acendeSala(porId(DESTAQUES[agora]).cor);
  };
  const adianta = () => { if (!parado) proxima = setTimeout(() => el.isConnected && carrega(agora + 1), PASSO / 2); };
  const girou = () => { mostra(agora + 1); adianta(); };
  const conta = () => {
    clearInterval(relogio); clearTimeout(proxima);
    el.classList.toggle("anda", !parado); if (!parado) relogio = setInterval(() => el.isConnected ? !document.hidden && !$("#ficha").open && !el.matches(":hover,:focus-within") && girou() : clearInterval(relogio), PASSO);
    adianta();
  };
  const estado = () => { para.innerHTML = icone(parado ? "jogar" : "pausa"); para.setAttribute("aria-label", parado ? "Voltar a trocar sozinho" : "Parar a troca automática"); };
  el.addEventListener("click", (e) => {
    const b = e.target.closest("[data-vai]");
    if (b) { mostra(+b.dataset.vai); conta(); }
    if (e.target.closest(".para")) { parado = !parado; estado(); conta(); }
  });
  el.addEventListener("pointerleave", conta); // a barrinha recomeça do zero, o relógio também
  let x0 = null;
  el.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  el.addEventListener("touchend", (e) => { const d = e.changedTouches[0].clientX - x0; if (Math.abs(d) > 50) { mostra(agora + (d < 0 ? 1 : -1)); conta(); } }, { passive: true });
  mostra(0); estado(); conta();
}

function continuar(p) {
  const meio = noMeio(), ids = [...new Set([...meio, ...Object.keys(p.jogos).sort((a, b) => p.jogos[b].ultima - p.jogos[a].ultima)])].filter(porId).slice(0, 12);
  if (!ids.length) return "";
  const linha = (id) => id === "vigilia" && diaDaVigilia() ? `Seu mundo está no dia ${diaDaVigilia()}` : p.jogos[id] ? `Você jogou ${quando(p.jogos[id].ultima)}` : "Do ponto em que parou";
  return fileira("Continue jogando", ids.map((id) => cartao(porId(id), { meio: meio.includes(id), linha: linha(id), gosta: !!p.favoritos[id] })), { mais: '<a class="mais" href="#/perfil">Histórico</a>' });
}

export function populares(p) {
  const ids = comunidade.maisJogados(JOGOS.map((j) => j.id));
  if (ids.length < MINIMO_RANKING) return "";
  return fileira("Mais jogados", ids.slice(0, 10).map((id, i) => cartao(porId(id), { posto: i + 1, linha: plural(comunidade.de(id).pessoas, "pessoa jogou", "pessoas jogaram"), gosta: !!p.favoritos[id] })), { mais: '<a class="mais" href="#/jogos?ordem=populares">Ver todos</a>', classe: "ranking" });
}

const recentes = (p) => fileira("Chegaram agora", [...JOGOS].sort((a, b) => b.adicionado.localeCompare(a.adicionado) || b.ordem - a.ordem).slice(0, 10).map((j) => cartao(j, { linha: `Chegou em ${data(j.adicionado)}`, gosta: !!p.favoritos[j.id] })), { mais: '<a class="mais" href="#/jogos?ordem=novos">Ver todos</a>' });

const estante = (titulo, tipo, p) => fileira(titulo, JOGOS.filter((j) => j.categorias.includes(tipo)).slice(0, 10).map((j) => cartao(j, { gosta: !!p.favoritos[j.id] })), { mais: `<a class="mais" href="#/jogos?tipo=${tipo}">Ver todos</a>` });

function categorias() {
  return `<section class="bloco"><header><div><h2>Por tipo de jogo</h2></div><a class="mais" href="#/jogos">Todos os ${JOGOS.length} jogos</a></header><div class="tipos">${Object.entries(CATEGORIAS).map(([id, nome]) => {
    const jogos = JOGOS.filter((j) => j.categorias.includes(id));
    return `<a href="#/jogos?tipo=${id}" style="--jogo:${CORES_TIPO[id]}"><span class="leque" aria-hidden="true">${jogos.slice(0, 3).map((j) => capa(j.id)).join("")}</span><strong>${nome}</strong><small>${plural(jogos.length, "jogo", "jogos")}</small></a>`;
  }).join("")}</div></section>`;
}

export function inicio(el) {
  const p = perfil(), sala = minhaSala();
  el.innerHTML = `<h1 class="so-leitor">Sala de Jogos</h1>${banner()}${continuar(p)}
    <section class="turma" aria-labelledby="tTurma"><div><h2 id="tTurma">Jogue com os amigos</h2><p>Crie a sala, mande o link e escolham o jogo juntos. Ninguém precisa de cadastro.</p><a class="mais" href="#/amigos">${document.documentElement.dataset.conta === "sim" ? "Ver amigos e placar" : "Como funciona"}</a></div>${formularioTurma(sala)}</section>
    <div id="populares">${populares(p)}</div>${recentes(p)}${estante("Partidas rápidas", "rapido", p)}${estante("Para a noite toda no tabuleiro", "tabuleiro", p)}${categorias()}`;
  ligaBanner($(".banner", el));
  ligaTurma($(".turma", el));
  ajeitaFileiras(el);
}
