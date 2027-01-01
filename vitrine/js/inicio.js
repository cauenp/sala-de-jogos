// A primeira tela: o banner, a turma e as fileiras de jogos.
import { $, JOGOS, CATEGORIAS, DESTAQUES, porId, esc, icone, capa, cartao, fileira, botaoFavorito, nota, plural, quando, data, calmo, ajeitaFileiras } from "./pecas.js";
import { perfil } from "./perfil.js";
import { noMeio, minhaSala, diaDaVigilia } from "./partida.js";
import * as comunidade from "./comunidade.js";
import { acendeSala, formularioTurma, ligaTurma } from "./turma.js";

const PASSO = 8000, MINIMO_RANKING = 3;

function banner() {
  return `<section class="banner" aria-roledescription="carrossel" aria-label="Jogos em destaque">
    <div class="palcos">${DESTAQUES.map((id, i) => {
      const j = porId(id);
      return `<article class="palco" data-i="${i}" style="--jogo:${j.cor}" ${i ? "inert" : ""}>${capa(id, true, i ? 'loading="lazy"' : 'fetchpriority="high"')}
        <div class="texto"><h2>${esc(j.nome)}</h2><p>${esc(j.resumo)}</p>
        <p class="dados">${nota(id)}<span>${esc(j.jogadores.texto)}</span><span>${CATEGORIAS[j.categorias[0]]}</span></p>
        <div class="botoes"><button type="button" class="botao forte" data-joga="${id}">${icone("jogar")}Jogar</button><a class="botao" href="#/jogo/${id}">Ver o jogo</a>${botaoFavorito(j)}</div></div></article>`;
    }).join("")}</div>
    <div class="fila" role="group" aria-label="Escolher o destaque"><button type="button" class="para" aria-pressed="false" aria-label="Parar a troca automática">${icone("pausa")}</button>${DESTAQUES.map((id, i) => `<button type="button" data-vai="${i}" aria-label="${esc(porId(id).nome)}" aria-current="${!i}">${capa(id)}<span>${esc(porId(id).nome)}</span></button>`).join("")}</div>
  </section>`;
}

function ligaBanner(el) {
  const palcos = [...el.querySelectorAll(".palco")], botoes = [...el.querySelectorAll("[data-vai]")], para = $(".para", el);
  let agora = 0, parado = calmo(), relogio;
  const mostra = (i) => {
    agora = (i + palcos.length) % palcos.length;
    palcos.forEach((p, k) => { p.classList.toggle("sim", k === agora); p.inert = k !== agora; });
    botoes.forEach((b, k) => b.setAttribute("aria-current", k === agora));
    acendeSala(porId(DESTAQUES[agora]).cor);
  };
  const conta = () => { clearInterval(relogio); el.classList.toggle("anda", !parado); if (!parado) relogio = setInterval(() => el.isConnected ? !document.hidden && !el.matches(":hover,:focus-within") && mostra(agora + 1) : clearInterval(relogio), PASSO); };
  const estado = () => { para.setAttribute("aria-pressed", parado); para.innerHTML = icone(parado ? "jogar" : "pausa"); para.setAttribute("aria-label", parado ? "Voltar a trocar sozinho" : "Parar a troca automática"); };
  el.addEventListener("click", (e) => {
    const b = e.target.closest("[data-vai]");
    if (b) { mostra(+b.dataset.vai); conta(); }
    if (e.target.closest(".para")) { parado = !parado; estado(); conta(); }
  });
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
  if (ids.length < MINIMO_RANKING) return `<section class="bloco"><header><div><h2>Mais jogados</h2></div></header><p class="recado">O ranking aparece quando pelo menos ${MINIMO_RANKING} jogos tiverem gente jogando. Ele conta só partidas de verdade.</p></section>`;
  return fileira("Mais jogados", ids.slice(0, 10).map((id, i) => cartao(porId(id), { posto: i + 1, linha: plural(comunidade.de(id).pessoas, "pessoa jogou", "pessoas jogaram"), gosta: !!p.favoritos[id] })), { mais: '<a class="mais" href="#/jogos?ordem=populares">Ver todos</a>', classe: "ranking" });
}

const recentes = (p) => fileira("Chegaram agora", [...JOGOS].sort((a, b) => b.adicionado.localeCompare(a.adicionado) || b.ordem - a.ordem).slice(0, 10).map((j) => cartao(j, { linha: `Desde ${data(j.adicionado)}`, gosta: !!p.favoritos[j.id] })), { mais: '<a class="mais" href="#/jogos?ordem=novos">Ver todos</a>' });

function categorias() {
  return `<section class="bloco"><header><div><h2>Por tipo de jogo</h2></div><a class="mais" href="#/jogos">Todos os ${JOGOS.length} jogos</a></header><div class="tipos">${Object.entries(CATEGORIAS).map(([id, nome]) => {
    const jogos = JOGOS.filter((j) => j.categorias.includes(id));
    return `<a href="#/jogos?tipo=${id}" style="--jogo:${jogos[0].cor}"><span class="leque" aria-hidden="true">${jogos.slice(0, 3).map((j) => capa(j.id)).join("")}</span><strong>${nome}</strong><small>${plural(jogos.length, "jogo", "jogos")}</small></a>`;
  }).join("")}</div></section>`;
}

export function inicio(el) {
  const p = perfil(), sala = minhaSala();
  el.innerHTML = `<h1 class="so-leitor">Sala de Jogos</h1>${banner()}
    <section class="turma" aria-labelledby="tTurma"><div><h2 id="tTurma">Chame a turma</h2><p>Crie a sala, mande o link e escolham o jogo juntos. Ninguém precisa de cadastro.</p></div>${formularioTurma(sala)}</section>
    ${continuar(p)}<div id="populares">${populares(p)}</div>${recentes(p)}${categorias()}`;
  ligaBanner($(".banner", el));
  ligaTurma($(".turma", el));
  ajeitaFileiras(el);
}
