// Entra em toda página de jogo: conta o tempo no perfil deste aparelho, avisa das conquistas e oferece a tela cheia.
import { perfil, jogou } from "./perfil.js";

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

const GRAVURA = /^(canvas|img|video|svg)$/i;

/**
 * Os textos da página e os desenhos que não recebem toque (rostos na mesa, fichas): [elemento, retângulo, recebe toque?].
 * Nos pontos medidos por elementsFromPoint eles passariam batido.
 */
function enfeitesDaTela() {
  const lista = [], faixa = document.createRange();
  for (const el of document.body.querySelectorAll(":not(svg *,script,style,option)")) {
    const letras = [...el.childNodes].filter((n) => n.nodeType === 3 && n.data.trim()), desenho = GRAVURA.test(el.tagName);
    if (!letras.length && !desenho) continue;
    const toca = getComputedStyle(el).pointerEvents !== "none";
    if (desenho && toca || el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) === false) continue;
    const rs = desenho ? [el.getBoundingClientRect()] : letras.flatMap((n) => { faixa.selectNodeContents(n); return [...faixa.getClientRects()]; });
    for (const r of rs) if (r.width && area(r) < .4) lista.push([el, r, toca]);
  }
  return lista;
}

/**
 * O peso do que está debaixo do retângulo: 0 livre, 0,5 só um fundo, 1 texto, 3 controle. Se a página não rola,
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
  for (const px of [3, l / 2, l - 3]) for (const py of [3, a / 2, a - 3]) for (const el of document.elementsFromPoint(x + px, y + py)) {
    if (el === eu) continue;
    if (el === document.body || el === document.documentElement) break;
    const e = getComputedStyle(el), r = el.getBoundingClientRect(), grande = area(r) > .4;
    if (!vistos.has(el)) {
      vistos.add(el);
      if (el.shadowRoot || (!grande && (el.closest(CLICAVEL) || e.cursor === "pointer" || GRAVURA.test(el.tagName)))) pesa(el, true);
      else if (area(r) < .9 && (e.backgroundImage !== "none" || !/^rgba\(.*, 0\)$/.test(e.backgroundColor))) pior = Math.max(pior, .5);
    }
    if (grande && /^(rgb\(|rgba\(.*, (1|0?\.9\d*)\))/.test(e.backgroundColor)) break; // daqui para baixo está tapado
  }
  for (const [el, r, toca] of enfeites) {
    if (!bate(r)) continue;
    // Um texto atrás de um aviso ou de uma janela aberta não conta
    const mx = (Math.max(r.left, x) + Math.min(r.right, x + l)) / 2, my = (Math.max(r.top, y) + Math.min(r.bottom, y + a)) / 2;
    if (!toca || el.contains(document.elementsFromPoint(mx, my).find((e) => e !== eu))) pesa(el, false);
  }
  return pior;
}
/** O primeiro lugar com o menor peso. Cada lugar é [lado, altura], de 0 a 1. */
function lugar(eu, lugares, l, a, margem = 10) {
  const enfeites = enfeitesDaTela();
  let melhor = null;
  for (const [h, v] of lugares) {
    const x = margem + h * (largura() - l - 2 * margem), y = margem + v * (innerHeight - a - 2 * margem), p = peso(eu, x, y, l, a, false, enfeites);
    if (!melhor || p < melhor.p) melhor = { h, v, x, y, p };
    if (!p) break;
  }
  return melhor;
}
function caixa(estilo, dentro) {
  const d = document.createElement("div"), s = d.attachShadow({ mode: "open" });
  s.innerHTML = `<style>:host{position:fixed;z-index:56}*{box-sizing:border-box}[hidden]{display:none!important}${estilo}</style>${dentro}`;
  document.body.append(d);
  return [d, s];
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
  const LADO = 44, [d, s] = caixa(`button{display:grid;place-content:center;width:${LADO}px;height:${LADO}px;padding:0;border:0;border-radius:11px;cursor:pointer;background:#141a38;color:#f3f1ff;opacity:.6;box-shadow:0 0 0 1.5px #f3f1ff80;touch-action:manipulation;-webkit-tap-highlight-color:transparent;transition:opacity .15s}
    button:focus-visible{opacity:1}@media(hover:hover){button:hover{opacity:1}}button:focus-visible{outline:3px solid #ffd45c;outline-offset:2px}
    svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2.400;stroke-linecap:round;stroke-linejoin:round}`, '<button type="button" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg></button>');
  const b = s.querySelector("button"), desenho = s.querySelector("path");
  const mostra = () => {
    const sim = !!cheia(), nome = sim ? "Sair da tela cheia" : "Tela cheia";
    b.setAttribute("aria-label", nome); b.title = nome; desenho.setAttribute("d", sim ? FECHA : ABRE);
  };
  b.onclick = (ev) => {
    Promise.resolve((cheia() ? larga.call(document) : pede.call(raiz))).catch(() => {});
    if (ev.detail) b.blur(); // com o mouse ou o dedo, o teclado volta na hora para o jogo
  };
  // O jogo não fica sabendo do toque no botão, e quem estava escrevendo não perde o campo
  for (const ev of ["pointerdown", "pointerup", "mousedown", "mouseup", "touchstart", "touchend", "click", "keydown", "keyup"]) d.addEventListener(ev, (v) => { if (v.key !== "Escape") v.stopPropagation(); });
  b.addEventListener("mousedown", (ev) => ev.preventDefault());
  for (const ev of ["fullscreenchange", "webkitfullscreenchange"]) document.addEventListener(ev, mostra);
  mostra();

  // Fica no primeiro canto livre. Só muda se algo tomar o lugar por dois olhares seguidos, e se houver outro melhor
  let onde = null, tomado = 0, rolagem = 0, tela = "";
  const poe = (novo = lugar(d, LUGARES, LADO, LADO)) => { onde = novo; tomado = 0; d.style.left = onde.x + "px"; d.style.top = onde.y + "px"; b.hidden = false; };
  const olha = () => {
    if (document.hidden) return;
    d.hidden = !!document.pointerLockElement; // com o mouse preso no jogo não dá para clicar
    if (d.hidden || b.matches(MOUSE ? ":hover,:focus-visible" : ":focus-visible")) return;
    const agora = document.body.dataset.fase + "," + document.documentElement.scrollHeight;
    if (agora !== tela) { tela = agora; rolagem = scrollY; tomado = 1; } // mudou a tela do jogo, não foi a pessoa que rolou
    if (!onde) return poe();
    const p = peso(d, onde.x, onde.y, LADO, LADO, Math.abs(scrollY - rolagem) > 8);
    if (p < 1) { tomado = 0; return; }
    if (++tomado < 2) return;
    const novo = lugar(d, LUGARES, LADO, LADO);
    if (novo.p <= p - 1) poe(novo);
  };
  let espera = 0;
  addEventListener("resize", () => { clearTimeout(espera); espera = setTimeout(() => poe(), 250); });
  document.addEventListener("pointerlockchange", olha);
  new MutationObserver(() => setTimeout(olha, 500)).observe(document.body, { attributes: true, attributeFilter: ["data-fase", "data-tela"] });
  setTimeout(() => { olha(); setInterval(olha, 1200); }, 900);
}

// A Carreira NBA abre pedaços dela mesma em quadros: quem conta é a página de fora
if (JOGO && window.top === window) {
  if (!TELAO) contaTempo();
  if (document.body) telaCheia(); else addEventListener("DOMContentLoaded", telaCheia);
}
