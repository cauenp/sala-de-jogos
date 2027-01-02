// Entra em toda página de jogo: conta o tempo no perfil deste aparelho, avisa das conquistas, oferece a tela cheia
// e, na sala com amigos, põe as reações, a notícia de quem ganhou e o caminho do campeonato.
import { perfil, jogou } from "./perfil.js";
import { caixa, isola, ligaReacoes } from "./reacoes.js";

const JOGO = new URL(import.meta.url).searchParams.get("jogo");
const NO_MINIMO = 20, A_CADA = 30, ESQUECE = 30 * 60e3; // segundos, segundos e milissegundos
const daAba = (k, v) => { try { if (v === undefined) return JSON.parse(sessionStorage.getItem(k)); sessionStorage.setItem(k, JSON.stringify(v)); } catch { /* navegador sem memória */ } return null; };

// ---------- O tempo de jogo ----------

// O telão do quiz e da Carreira NBA só mostra a partida; quem joga pode estar em outra janela do mesmo computador.
// O endereço é igual para os convidados, mas só a tela de quem joga pergunta o nome
const TELAO = ["quiz", "carreira"].includes(JOGO) && !window.SOZINHO && !document.getElementById("nome");
const SALA = /^\/[A-Za-z0-9]{5}(?=\/|$)/.exec(location.pathname)?.[0];

let juntos = 0; // quantos aparelhos estão nesta sala agora
async function olhaSala() {
  try {
    const r = await fetch(SALA + "/central/aparelhos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ aparelho: perfil().aparelho }) });
    if (r.ok) juntos = (await r.json()).n;
  } catch { /* sem internet: fica o que já se sabia */ }
}

/** Está com amigos? Ter aberto uma sala não basta: vale a gente que está nela. */
function comTurma() {
  /* global state, snapshot, E */ // o estado da partida, que cada um destes jogos deixa à vista na página
  if (JOGO === "top100") return typeof state !== "undefined" && state?.players?.length > 1;
  if (JOGO === "vida") return typeof snapshot !== "undefined" && snapshot?.humanos > 1;
  if (JOGO === "donos") return typeof E !== "undefined" && E?.humanos?.length > 1;
  if (JOGO === "vigilia") return document.querySelectorAll("#sGente li:not(.fora)").length > 1;
  if (SALA) return !window.SOZINHO && juntos > 1;
  return !window.SOZINHO; // o Desenho e Mímica é jogado em roda, em volta de um aparelho
}

let guardei = 0;
/** Quem entrou com o Google: leva o tempo para a conta quando a partida começa, a cada dois minutos e ao sair. */
function guardaNaConta(agora) {
  let tem = false;
  try { tem = !!localStorage.getItem("sala-conta"); } catch { /* navegador sem memória */ }
  if (!tem || (!agora && Date.now() - guardei < 120e3)) return;
  guardei = Date.now();
  import("./nuvem.js").then((n) => n.logo(0)).catch(() => {});
}

function contaTempo() {
  // Os jogos recarregam a página no meio da partida: o que já passou fica guardado na aba
  let t = daAba("sala-tempo"), antes = Date.now();
  const zera = () => { t = { jogo: JOGO, segundos: 0, valeu: false, em: Date.now() }; };
  if (t?.jogo !== JOGO) zera();

  const entrega = () => {
    const s = Math.floor(t.segundos);
    if (!s || (!t.valeu && s < NO_MINIMO)) return;
    const vezes = () => perfil().jogos[JOGO]?.vezes || 0, tinha = vezes(), turma = !t.turma && comTurma(), novas = jogou(JOGO, s, turma);
    if (turma) t.turma = true;
    t.segundos -= s; t.valeu = true;
    if (novas.length) daAba("sala-aviso", [...(daAba("sala-aviso") || []), ...novas.map(({ nome, metal }) => ({ nome, metal }))]);
    guardaNaConta(vezes() > tinha);
    if (vezes() > tinha) import("./comunidade.js").then((c) => c.sincroniza()).catch(() => {});
  };
  const soma = () => {
    const agora = Date.now(), passou = agora - antes;
    antes = agora;
    if (agora - t.em > ESQUECE) zera(); // ficou meia hora parado: é outra visita
    if (passou <= 0 || passou > 3000) return; // o relógio pulou, ou o computador dormiu
    t.segundos += passou / 1000; t.em = agora;
  };
  if (SALA && !window.SOZINHO) { olhaSala(); setInterval(() => document.hidden || olhaSala(), 8000); }
  const sai = () => { soma(); entrega(); daAba("sala-tempo", t); guardaNaConta(t.valeu); };

  setInterval(() => {
    if (document.hidden) return;
    soma();
    if (t.segundos >= (t.valeu ? A_CADA : NO_MINIMO)) entrega();
    daAba("sala-tempo", t);
    avisa();
  }, 1000);
  document.addEventListener("visibilitychange", () => { if (document.hidden) sai(); else antes = Date.now(); });
  addEventListener("pagehide", () => { if (!document.hidden) sai(); });
  addEventListener("pageshow", () => { antes = Date.now(); });
}

// ---------- Onde cabe alguma coisa sem cobrir o jogo ----------

const CLICAVEL = "a,button,input,select,textarea,label,summary,[role=button],[role=tab],[role=switch],[role=radio],[onclick],[tabindex]:not([tabindex='-1'])";
const area = (r) => (r.width * r.height) / (innerWidth * innerHeight);
const largura = () => Math.min(innerWidth, document.documentElement.clientWidth); // no celular, um jogo que passa da tela aumenta innerWidth
const preso = (el) => { for (; el && el !== document.body; el = el.parentElement) if (/fixed|sticky/.test(getComputedStyle(el).position)) return true; return false; };

// Onde medir em um lado de tamanho t: as pontas e, no meio, a cada 40 pixels no máximo
const pontos = (t) => { const n = Math.max(2, Math.ceil(t / 40)); return Array.from({ length: n + 1 }, (_, i) => 3 + i * (t - 6) / n); };
const GRAVURA = /^(canvas|img|video|svg)$/i;

/**
 * Os textos da página e os desenhos que não recebem toque (rostos na mesa, fichas): [elemento, retângulo, recebe toque?].
 * Nos pontos medidos por elementsFromPoint eles passariam batido. Uma letra sozinha é um rosto: conta o círculo todo.
 */
function enfeitesDaTela() {
  const lista = [], faixa = document.createRange(), tempo = document.getElementById("tempo")?.getBoundingClientRect();
  if (tempo?.width) lista.push([null, tempo]); // a barra do tempo, que também não recebe toque
  for (const d of document.querySelectorAll("sala-caixa[data-recado]")) lista.push([d, d.getBoundingClientRect(), false]);
  for (const el of document.body.querySelectorAll(":not(svg *,script,style,option)")) {
    const letras = [...el.childNodes].filter((n) => n.nodeType === 3 && n.data.trim()), desenho = GRAVURA.test(el.tagName);
    if (!letras.length && !desenho) continue;
    const toca = getComputedStyle(el).pointerEvents !== "none";
    if (desenho && toca || el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) === false) continue;
    const rs = desenho || el.textContent.trim().length < 3 ? [el.getBoundingClientRect()] : letras.flatMap((n) => { faixa.selectNodeContents(n); return [...faixa.getClientRects()]; });
    for (const r of rs) if (r.width && area(r) < .4) lista.push([el, r, toca]);
  }
  return lista;
}

/**
 * O peso do que está debaixo do retângulo: 0 livre, 0,5 só um fundo (0,8 se for pequeno), 0,9 a barra do tempo, 1 texto, 3 controle. Se a página não rola,
 * ou se aquilo fica preso na tela, pesa mais: 4 e 10. Depois que a pessoa rola, só conta o que fica preso.
 */
function peso(eu, x, y, l, a, rolou, enfeites = enfeitesDaTela()) {
  const rola = document.documentElement.scrollHeight > innerHeight + 8, vistos = new Set();
  const bate = (r) => r.left < x + l && r.right > x && r.top < y + a && r.bottom > y;
  let pior = 0;
  const pesa = (el, controle) => {
    const fixo = !rola || preso(el);
    if (fixo || !rolou) pior = Math.max(pior, controle ? (fixo ? 10 : 3) : fixo ? 4 : 1);
  };
  for (const px of pontos(l)) for (const py of pontos(a)) for (const el of document.elementsFromPoint(x + px, y + py)) {
    if (el === eu || el.shadowRoot && !bate(el.getBoundingClientRect())) continue; // um painel aberto daqui a pouco fecha
    if (el === document.body || el === document.documentElement) break;
    const e = getComputedStyle(el), r = el.getBoundingClientRect(), grande = area(r) > .4;
    if (!vistos.has(el)) {
      vistos.add(el);
      if (el.shadowRoot || (!grande && (el.closest(CLICAVEL) || e.cursor === "pointer" || GRAVURA.test(el.tagName)))) pesa(el, true);
      else if (area(r) < .9 && (e.backgroundImage !== "none" || !/^rgba\(.*, 0\)$/.test(e.backgroundColor))) pior = Math.max(pior, area(r) < .05 ? .8 : .5); // pequeno: a barra do tempo, uma plaquinha
    }
    if (grande && /^(rgb\(|rgba\(.*, (1|0?\.9\d*)\))/.test(e.backgroundColor)) break; // daqui para baixo está tapado
  }
  for (const [el, r, toca] of enfeites) {
    if (!bate(r) || el === eu) continue;
    if (!el) { pior = Math.max(pior, .9); continue; }
    // Um texto atrás de um aviso ou de uma janela aberta não conta
    const mx = (Math.max(r.left, x) + Math.min(r.right, x + l)) / 2, my = (Math.max(r.top, y) + Math.min(r.bottom, y + a)) / 2;
    if (!toca || el.contains(document.elementsFromPoint(mx, my).find((e) => e !== eu))) pesa(el, false);
  }
  return pior;
}
/** O primeiro lugar com o menor peso. Cada lugar é [lado, altura], de 0 a 1. */
function lugar(eu, lugares, l, a, margem = 10, enfeites = enfeitesDaTela()) {
  let melhor = null;
  for (const [h, v] of lugares) {
    const x = margem + h * (largura() - l - 2 * margem), y = margem + v * (innerHeight - a - 2 * margem), p = peso(eu, x, y, l, a, false, enfeites);
    if (!melhor || p < melhor.p) melhor = { h, v, x, y, p };
    if (!p) break;
  }
  return melhor;
}
const moradores = []; // quem olha o lugar; todos usam a mesma medida da tela

/**
 * Deixa a caixa `d` no primeiro canto livre. Só muda se algo tomar o lugar por dois olhares seguidos, e se houver
 * outro melhor. `ocupado()`: a pessoa está usando, não mexe. Com `teto`, a caixa some enquanto não há lugar com
 * peso menor que ele. Devolve uma função que tira a caixa da página.
 */
function mora(d, l, a, lugares, { ocupado = () => false, teto = Infinity } = {}) {
  let onde = null, tomado = 0, rolagem = 0, tela = "", folga = 0;
  const poe = (enfeites, novo = lugar(d, lugares, l, a, 10, enfeites)) => {
    onde = novo.p < teto ? novo : null; tomado = 0; folga = onde ? 0 : 3;
    d.toggleAttribute("sem-lugar", !onde);
    if (onde) { d.style.left = onde.x + "px"; d.style.top = onde.y + "px"; }
  };
  const eu = {
    poe,
    olha(enfeites) {
      d.hidden = !!document.pointerLockElement; // com o mouse preso no jogo não dá para clicar
      if (d.hidden || onde && ocupado()) return;
      const agora = document.body.dataset.fase + "," + document.documentElement.scrollHeight;
      if (agora !== tela) { tela = agora; rolagem = scrollY; tomado = 1; folga = 0; } // mudou a tela do jogo, não foi a pessoa que rolou
      if (!onde) return folga-- > 0 || poe(enfeites());
      const p = peso(d, onde.x, onde.y, l, a, Math.abs(scrollY - rolagem) > 8, enfeites().filter(([el]) => !el?.dataset.recado)); // um recado some logo: não precisa sair do lugar
      if (p < .9) { tomado = 0; return; }
      if (++tomado < 2) return;
      const novo = lugar(d, lugares, l, a, 10, enfeites());
      if (novo.p <= p - (p < 1 ? .3 : 1) || p >= teto) poe(enfeites(), novo);
      else tomado = -4; // não há melhor: procurar custa, então demora a tentar de novo
    },
  };
  d.setAttribute("sem-lugar", "");
  vigia();
  moradores.push(eu);
  return () => { moradores.splice(moradores.indexOf(eu), 1); d.remove(); };
}
function olhaTodos() {
  if (document.hidden) return;
  let medida;
  const enfeites = () => medida ??= enfeitesDaTela();
  for (const m of [...moradores]) m.olha(enfeites);
}
let vigiando = false;
function vigia() {
  if (vigiando) return;
  vigiando = true;
  let espera = 0;
  addEventListener("resize", () => { clearTimeout(espera); espera = setTimeout(() => { const e = enfeitesDaTela(); for (const m of moradores) m.poe(e); }, 250); });
  document.addEventListener("pointerlockchange", olhaTodos);
  new MutationObserver(() => setTimeout(olhaTodos, 500)).observe(document.body, { attributes: true, attributeFilter: ["data-fase", "data-tela"] });
  setTimeout(() => { olhaTodos(); setInterval(olhaTodos, 1200); }, 900);
}

// ---------- O aviso de conquista ----------

const METAL = { bronze: "#e09a5f", prata: "#cdd6ea", ouro: "#ffd45c" };
let avisando = false;
function avisa() {
  const novas = daAba("sala-aviso");
  if (!novas?.length || avisando || document.hidden) return;
  avisando = true;
  daAba("sala-aviso", []);
  const quieto = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const [d, s] = caixa(`:host{z-index:2147481000;pointer-events:none;max-width:calc(100vw - 20px)}
    p{margin:0;display:flex;align-items:center;gap:10px;width:max-content;max-width:100%;padding:9px 16px 9px 10px;border-radius:12px;font:600 15px/1.3 system-ui,sans-serif;background:#141a38;color:#f3f1ff;box-shadow:0 0 0 2px var(--metal),0 10px 24px #0007}
    svg{width:30px;height:30px;flex:none;fill:none;stroke:var(--metal);stroke-width:2;stroke-linejoin:round}small{display:block;font-size:13px;opacity:.8}`, '<div role="status"></div>');
  d.dataset.recado = "";
  // O leitor de tela só fala o que chega depois de a caixa já estar na página
  setTimeout(() => {
    const p = document.createElement("p"), texto = document.createElement("span"), cima = document.createElement("small");
    p.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 2l2.500 6M16 2l-2.500 6"/><circle cx="12" cy="15" r="7"/><path d="M12 11.500l1.100 2.300 2.400.300-1.800 1.700.500 2.500-2.200-1.200-2.200 1.200.500-2.500-1.800-1.700 2.400-.300z"/></svg>';
    p.style.setProperty("--metal", METAL[novas.at(-1).metal]);
    cima.textContent = novas.length > 1 ? `${novas.length} conquistas novas` : "Conquista nova";
    texto.append(cima, new Intl.ListFormat("pt-BR").format(novas.map((n) => n.nome)));
    p.append(texto);
    s.querySelector("div").append(p);
    const r = d.getBoundingClientRect(), onde = lugar(d, [[.5, 0], [1, 0], [0, 0], [.5, .12], [.5, 1], [1, 1], [.5, .2]], r.width, r.height);
    d.style.left = onde.x + "px"; d.style.top = onde.y + "px";
    if (!quieto) d.animate([{ opacity: 0, transform: "translateY(-8px)" }, { opacity: 1, transform: "none" }], { duration: 220, easing: "ease-out" });
  }, 60);
  setTimeout(() => { d.remove(); avisando = false; }, 5060);
}

// ---------- A tela cheia ----------

// Primeiro os cantos, depois as beiradas, de cima e de baixo para o meio
const CANTOS = [[1, 0], [1, 1], [0, 0], [0, 1], ...[.08, .92, .16, .84, .24, .76, .32, .68, .42, .58].flatMap((v) => [[1, v], [0, v]])];
// No bar e na Vigília a cena 3D ocupa a tela toda, com as cartas e o direcional embaixo. No truco, a direita tem o
// placar das rodadas; no aluguel, a esquerda tem o tabuleiro
const SERVE = { bar: (h, v) => v < .4, vigilia: (h, v) => v < .55, truco: (h, v) => !h || v % 1 === 0, aluguel: (h, v) => h || v === 1 }[JOGO];
const LUGARES = SERVE ? CANTOS.filter(([h, v]) => SERVE(h, v)) : CANTOS;
const ABRE = "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5", FECHA = "M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5";

function telaCheia() {
  const raiz = document.documentElement, pede = raiz.requestFullscreen || raiz.webkitRequestFullscreen, larga = document.exitFullscreen || document.webkitExitFullscreen;
  const cheia = () => document.fullscreenElement || document.webkitFullscreenElement;
  if (!pede || !larga || !(document.fullscreenEnabled || document.webkitFullscreenEnabled)) return;
  if (matchMedia("(display-mode:standalone),(display-mode:fullscreen)").matches && !cheia() || navigator.standalone) return;

  const MOUSE = matchMedia("(hover:hover)").matches; // no toque, o navegador deixa o :hover ligado depois que o dedo sai
  const LADO = 44, [d, s] = caixa(`:host([sem-lugar]){display:none}button{display:grid;place-content:center;width:${LADO}px;height:${LADO}px;padding:0;border:0;border-radius:11px;cursor:pointer;background:#141a38;color:#f3f1ff;opacity:.6;box-shadow:0 0 0 1.5px #f3f1ff80;touch-action:manipulation;-webkit-tap-highlight-color:transparent;transition:opacity .15s}
    button:focus-visible{opacity:1}@media(hover:hover){button:hover{opacity:1}}button:focus-visible{outline:3px solid #ffd45c;outline-offset:2px}
    svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2.400;stroke-linecap:round;stroke-linejoin:round}`, '<button type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg></button>');
  const b = s.querySelector("button"), desenho = s.querySelector("path");
  const mostra = () => {
    const sim = !!cheia(), nome = sim ? "Sair da tela cheia" : "Tela cheia";
    b.setAttribute("aria-label", nome); b.title = nome; desenho.setAttribute("d", sim ? FECHA : ABRE);
  };
  b.onclick = (ev) => {
    Promise.resolve((cheia() ? larga.call(document) : pede.call(raiz))).catch(() => {});
    if (ev.detail) b.blur(); // com o mouse ou o dedo, o teclado volta na hora para o jogo
  };
  isola(d);
  b.addEventListener("mousedown", (ev) => ev.preventDefault()); // quem estava escrevendo não perde o campo
  for (const ev of ["fullscreenchange", "webkitfullscreenchange"]) document.addEventListener(ev, mostra);
  mostra();

  mora(d, LADO, LADO, LUGARES, { ocupado: () => b.matches(MOUSE ? ":hover,:focus-visible" : ":focus-visible") });
}

// ---------- Recados que pedem uma resposta ----------

const FAIXA = `:host{z-index:2147481000;max-width:calc(100vw - 20px)}:host([sem-lugar]){display:none}
  section{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;width:max-content;max-width:min(100%,430px);padding:10px 12px 10px 16px;border-radius:14px;background:#141a38;color:#f3f1ff;box-shadow:0 0 0 2px #ffd45c,0 10px 24px #0007}
  p{margin:0;flex:1 1 150px;overflow-wrap:anywhere}small{display:block;font-weight:500;font-size:13px;opacity:.85}
  button{font:inherit;font-weight:700;min-height:44px;padding:8px 16px;border:0;border-radius:10px;cursor:pointer;background:#ffd45c;color:#141a38;touch-action:manipulation}section.convite p{flex-basis:100%}.convite button{flex:1 0 auto}button.nao{background:#2a3470;color:#f3f1ff}button:focus-visible{outline:3px solid #f3f1ff;outline-offset:2px}button:disabled{opacity:.6;cursor:default}`;
const quieto = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
const chega = (d) => { if (!quieto()) d.animate([{ opacity: 0, transform: "translateY(-8px)" }, { opacity: 1, transform: "none" }], { duration: 220, easing: "ease-out" }); };
const EMCIMA = [[.5, 0], [1, 0], [0, 0], [.5, .08], [.5, 1], [1, 1], [0, 1], [.5, .16], [.5, .24], [.5, .9], [.5, .8], [.5, .87], ...[.5, .3, .7, .87].flatMap((v) => [[1, v], [0, v]]), [.5, .32], [.5, .7]];

/** Um recado curto, que some sozinho e deixa o toque passar. */
function conta(titulo, texto) {
  const [d, s] = caixa(FAIXA + ":host{pointer-events:none!important}section{padding-right:16px}", '<div role="status"></div>');
  d.dataset.recado = "";
  // O leitor de tela só fala o que chega depois de a caixa já estar na página
  setTimeout(() => {
    const f = document.createElement("section"), p = document.createElement("p"), m = document.createElement("small");
    m.textContent = texto;
    p.append(titulo, m);
    f.append(p);
    s.querySelector("div").append(f);
    const r = d.getBoundingClientRect(), onde = lugar(d, EMCIMA, r.width, r.height);
    d.style.left = onde.x + "px"; d.style.top = onde.y + "px";
    chega(d);
  }, 1200); // dá tempo de a tela do fim aparecer, para o recado não cair em cima dela
  setTimeout(() => d.remove(), 7700);
}

// ---------- A sala com amigos: reações, quem ganhou e o campeonato ----------

// Os cantos da tela cheia e, se estiverem tomados, mais pontos nas beiradas
const BEIRADAS = [...LUGARES, ...[.04, .12, .2, .28, .36, .46, .54, .64, .72, .8, .88, .96].flatMap((v) => [[1, v], [0, v]]), ...[.85, .15, .7, .3, .5].flatMap((h) => [[h, 0], [h, 1]])].filter(([h, v]) => !SERVE || h % 1 || SERVE(h, v));

/** A partida acabou? Os jogos dizem a fase na página; os leilões mostram a tela do fim. */
function acabou() {
  const fase = document.body.dataset.fase, tela = document.getElementById("fim");
  return fase ? fase === "fim" : !tela || !tela.hidden;
}
const nomeDo = (jogo) => import("./catalogo.js").then((c) => c.default.jogos.find((j) => j.id === jogo)?.nome);
const lista = (nomes) => new Intl.ListFormat("pt-BR").format(nomes);

/** Quem criou a sala lê a notícia na mesma caixa do botão do campeonato. */
const temBotao = (r, manda) => manda && r && r.jogo === JOGO && r.campeonato && (r.proximo || r.acabou);
async function textoDe(r) {
  const quem = r.vencedores || [], titulo = quem.length ? `${lista(quem)} ${quem.length > 1 ? "ganharam" : "ganhou"} a partida` : "Partida encerrada";
  if (!r.campeonato) return [titulo, "Entrou no placar da sala."];
  const nome = r.proximo && await nomeDo(r.proximo).catch(() => null);
  return [titulo, r.acabou ? "O campeonato acabou. Falta ver o pódio." : nome ? `Próximo jogo do campeonato: ${nome}` : "Os pontos entraram no campeonato."];
}
async function noticia(r, manda) {
  if (temBotao(r, manda) || !r.vencedores?.length && !r.campeonato) return;
  conta(...await textoDe(r));
}

const LE = 8000; // quanto tempo a notícia fica junto do botão
let passo = null; // a caixa do campeonato na tela: { marca, tira }
/** Quem criou a sala segue o campeonato daqui mesmo, quando a partida acaba. */
function campeonato({ resultado: r, manda }) {
  const marca = temBotao(r, manda) && acabou() ? `${r.n} ${r.proximo}` : null;
  if (marca === (passo?.marca ?? null)) return;
  passo?.tira(); passo = null;
  if (marca) textoDe(r).then((texto) => { if (!passo) botaoDoCampeonato(r, passo = { marca, tira() {} }, texto); });
}
function botaoDoCampeonato(r, eu, texto) {
  const [d, s] = caixa(FAIXA + "section{padding:8px}section p{padding:4px 6px 0}section div{flex:1}button{min-width:150px;width:100%}#erro{padding:2px 8px 4px}#erro:empty{display:none}", '<section><p role="status"></p><div><button type="button"></button><small id="erro" role="status"></small></div></section>');
  const b = s.querySelector("button"), p = s.querySelector("p"), recado = s.querySelector("#erro");
  b.textContent = r.proximo ? "Próximo jogo" : "Ver o pódio";
  if (texto) { const m = document.createElement("small"); m.textContent = texto[1]; p.append(texto[0], m); } else p.remove();
  isola(d);
  b.onclick = async () => {
    b.disabled = true; recado.textContent = "";
    try {
      const x = await fetch(`${SALA}/central/${r.proximo ? "proximo" : "escolher"}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: r.proximo ? "{}" : '{"jogo":null}', signal: AbortSignal.timeout(15e3) });
      if (x.ok) return location.reload(); // a sala já está em outro lugar; as outras telas mudam sozinhas
    } catch { /* sem internet */ }
    b.disabled = false; recado.textContent = "Não abriu. Tente de novo.";
  };
  const { width, height } = d.getBoundingClientRect(), some = mora(d, width, height, EMCIMA, { ocupado: () => !!s.activeElement || d.matches(":hover") });
  olhaTodos();
  // Depois de lida, a notícia sai e fica só o botão, para não tapar o pódio do jogo
  const encolhe = texto && setInterval(() => { if (b.disabled || s.activeElement || d.matches(":hover")) return; eu.tira(); botaoDoCampeonato(r, eu); }, LE);
  eu.tira = () => { clearInterval(encolhe); some(); };
}

function comAmigos() {
  ligaReacoes({
    base: SALA, aoResultado: noticia, aoOlhar: campeonato,
    onde: (d, lado, aberto) => mora(d, lado, lado, BEIRADAS, { ocupado: () => aberto() || d.matches(":focus-within"), teto: 3 }),
  });
}

// ---------- O convite de um amigo ----------

let convite = null;
function chamou({ nome, sala }) {
  if (!/^[A-Z0-9]{5}$/i.test(sala) || SALA?.slice(1).toUpperCase() === sala.toUpperCase()) return;
  convite?.();
  const [d, s] = caixa(FAIXA, '<div role="status"></div>');
  isola(d);
  let resta = 40, relogio = 0;
  let some = () => d.remove();
  const tira = convite = () => { clearInterval(relogio); some(); convite = null; };
  setTimeout(() => {
    if (convite !== tira) return; // já chegou outro
    const f = document.createElement("section"), p = document.createElement("p"), m = document.createElement("small"), sim = document.createElement("button"), nao = document.createElement("button");
    m.textContent = "Se você entrar, sai deste jogo.";
    p.append(`${nome} chamou você para a sala ${sala.toUpperCase()}`, m);
    f.className = "convite";
    sim.textContent = "Entrar"; nao.textContent = "Agora não"; nao.className = "nao"; sim.type = nao.type = "button";
    sim.onclick = () => { location.href = "/" + sala.toUpperCase(); };
    nao.onclick = tira;
    f.append(p, sim, nao);
    s.querySelector("div").append(f);
    const r = d.getBoundingClientRect();
    some = mora(d, r.width, r.height, EMCIMA, { ocupado: () => !!s.activeElement || d.matches(":hover") });
    olhaTodos(); chega(d);
    // O tempo só corre com o aviso à vista
    relogio = setInterval(() => { if (!document.hidden && !document.pointerLockElement && !s.activeElement && --resta < 0) tira(); }, 1000);
  }, 60);
}
/** Os convites dos amigos, para quem entrou com o Google. Quem escuta também renova o crachá, que liga as vitórias à conta. */
function comConta() {
  try { if (localStorage.getItem("sala-conta")) import("./convites.js").then((c) => c.escutaConvites(chamou)).catch(() => {}); } catch { /* navegador sem memória */ }
}

// A Carreira NBA abre pedaços dela mesma em quadros: quem conta é a página de fora
if (JOGO && window.top === window) {
  if (!TELAO) contaTempo();
  const liga = () => {
    telaCheia();
    if (TELAO) return;
    if (SALA && !window.SOZINHO) comAmigos();
    comConta();
  };
  if (document.body) liga(); else addEventListener("DOMContentLoaded", liga);
}
