// As reações da turma: o botão com os 8 emojis, os emojis subindo na tela de todos e a notícia de que uma partida acabou.
// As telas da sala e as páginas dos jogos usam este mesmo arquivo.
import { le } from "./perfil.js";

// A ordem é a mesma do servidor
const EMOJIS = [["😂", "Rindo"], ["🔥", "Fogo"], ["👏", "Palmas"], ["😱", "Susto"], ["😭", "Chorando"], ["😡", "Raiva"], ["🤡", "Palhaço"], ["❤️", "Coração"]];
const A_CADA = 1500, DURA = 2800, ESPERA = 550; // milissegundos
const calmo = () => matchMedia("(prefers-reduced-motion:reduce)").matches;

/** Uma caixa por cima da página, com o estilo fechado dentro dela: o CSS do jogo não entra, e o dela não sai. */
export function caixa(estilo, dentro, em = document.body) {
  // Com um nome só dela, a caixa escapa das regras que os jogos têm para "body > div"
  const d = document.createElement("sala-caixa"), s = d.attachShadow({ mode: "open" });
  s.innerHTML = `<style>:host{position:fixed;z-index:56;margin:0!important;padding:0!important;border:0!important;min-width:0!important;min-height:0!important;background:none!important;box-shadow:none!important;font:600 15px/1.3 system-ui,sans-serif!important;letter-spacing:normal!important;text-transform:none!important;text-align:left!important;text-shadow:none!important;white-space:normal!important}*{box-sizing:border-box}[hidden]{display:none!important}${estilo}</style>${dentro}`;
  em.append(d);
  return [d, s];
}
/** O jogo não fica sabendo do toque nem da tecla que foi para a caixa. */
export function isola(d) {
  for (const ev of ["pointerdown", "pointermove", "pointerup", "mousedown", "mousemove", "mouseup", "touchstart", "touchmove", "touchend", "click", "dblclick", "contextmenu", "wheel", "keydown", "keyup", "keypress"])
    d.addEventListener(ev, (v) => { if (v.key !== "Escape") v.stopPropagation(); }, { passive: true });
}

// ---------- Os emojis subindo ----------

let ceu = null, fila = 0;
/** Mostra um emoji com o nome de quem mandou. Não recebe toque, e o leitor de tela não fala. */
function sobe(emoji, nome, atraso) {
  const quieto = calmo();
  if (!ceu?.[0].isConnected) ceu = caixa(`:host{inset:0;z-index:2147480000;pointer-events:none!important;overflow:hidden!important;contain:strict}
    div{position:absolute;inset:0}div.quieto{inset:auto 10px 20%;display:flex;flex-wrap:wrap;justify-content:center;gap:8px}
    p{position:absolute;bottom:12%;margin:0;width:min(126px,33vw);display:grid;justify-items:center;gap:2px}.quieto p{position:static;width:auto;max-width:126px}
    i{font:normal 42px/1.15 "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif}
    b{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12.5px;padding:2px 7px;border-radius:99px;background:#141a38;color:#f3f1ff}`, '<div aria-hidden="true"></div>');
  const campo = ceu[1].querySelector("div"), p = document.createElement("p"), i = document.createElement("i"), b = document.createElement("b");
  i.textContent = emoji; b.textContent = nome;
  p.append(i, b);
  campo.className = quieto ? "quieto" : "";
  if (!quieto) {
    // Cada um sobe na sua raia, para os nomes não ficarem uns por cima dos outros
    const raias = Math.max(3, Math.floor(innerWidth / 190) | 1), raia = (fila++ * 2) % raias; // ímpar: pulando de duas em duas, passa por todas
    p.style.left = `calc(${(raia + .5) / raias * 100}% - min(63px,16.5vw))`;
  }
  while (campo.childElementCount >= (quieto ? 6 : 12)) campo.firstChild.remove();
  campo.append(p);
  if (!quieto) {
    const alto = innerHeight * .5;
    p.animate([{ opacity: 0, transform: "translateY(20px) scale(.5)" }, { opacity: 1, transform: `translateY(${-alto * .15}px) scale(1.1)`, offset: .15 },
      { opacity: 1, transform: `translateY(${-alto * .7}px)`, offset: .7 }, { opacity: 0, transform: `translateY(${-alto}px)` }], { duration: DURA, delay: atraso, fill: "both", easing: "ease-out" });
  }
  setTimeout(() => p.remove(), DURA + (quieto ? 0 : atraso));
}

// ---------- O botão e o painel ----------

const LADO = 44;
function botao(manda) {
  const [d, s] = caixa(`:host([aberto]){z-index:2147480500}:host([data-dentro]){position:relative;display:inline-block;z-index:auto}:host([data-dentro][aberto]){z-index:60}
    button{font:inherit;border:0;padding:0;cursor:pointer;color:#f3f1ff;touch-action:manipulation;-webkit-tap-highlight-color:transparent}button:focus-visible{outline:3px solid #ffd45c;outline-offset:2px}
    #abre{display:grid;place-content:center;width:${LADO}px;height:${LADO}px;border-radius:11px;background:#141a38;opacity:.6;box-shadow:0 0 0 1.5px #f3f1ff80}:host([aberto]) #abre,:host([data-dentro]) #abre,#abre:focus-visible{opacity:1}@media(hover:hover){#abre:hover{opacity:1}#painel button:hover{background:#2a3470}}
    svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
    #painel{position:fixed;inset:auto;margin:0;border:0;overflow:visible;color:#f3f1ff;width:214px;padding:8px;border-radius:14px;background:#141a38;box-shadow:0 0 0 1.5px #f3f1ff80,0 12px 28px #0008}
    #painel div{display:grid;grid-template-columns:repeat(4,1fr);gap:4px}#painel button{height:46px;border-radius:10px;background:none;font:normal 28px/1 "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif;transition:opacity .15s}.espera button{opacity:.45}#painel button.foi{opacity:1;background:#3b478f}
    small{display:block;color:#f3f1ff;font-size:13px;text-align:center}small:not(:empty){padding:6px 2px 2px}`,
  `<button type="button" id="abre" aria-label="Reagir" title="Reagir" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 14c1 2 2.400 3 4 3s3-1 4-3M9 9v.01M15 9v.01"/></svg></button>
   <div id="painel" popover="manual" role="group" aria-label="Reações" hidden><div>${EMOJIS.map(([e, n], i) => `<button type="button" data-e="${i}" aria-label="${n}" title="${n}">${e}</button>`).join("")}</div><small role="status"></small></div>`);
  isola(d);
  const abre = s.querySelector("#abre"), painel = s.querySelector("#painel"), recado = s.querySelector("small");
  let prazo = 0, livre = 0;
  const daqui = (ms) => { clearTimeout(prazo); prazo = setTimeout(() => { if (painel.querySelector(":focus-visible")) daqui(ms); else fecha(); }, ms); };
  const poe = () => {
    // Abre para o lado de dentro da tela, sem sair dela
    const r = abre.getBoundingClientRect(), l = painel.offsetWidth, a = painel.offsetHeight, tela = Math.min(innerWidth, document.documentElement.clientWidth);
    painel.style.left = Math.max(8, Math.min(tela - l - 8, r.left + r.width / 2 > tela / 2 ? r.right - l : r.left)) + "px";
    painel.style.top = (r.bottom + a + 16 < innerHeight ? r.bottom + 8 : Math.max(8, r.top - a - 8)) + "px";
  };
  const fora = (v) => { if (!v.composedPath().includes(d)) fecha(); };
  const tecla = (v) => { if (v.key === "Escape") { v.preventDefault(); v.stopImmediatePropagation(); const dentro = s.activeElement; fecha(); if (dentro) abre.focus(); } };
  function fecha() {
    if (painel.hidden) return;
    painel.hidden = true; painel.hidePopover?.(); d.removeAttribute("aberto"); abre.setAttribute("aria-expanded", "false"); recado.textContent = "";
    clearTimeout(prazo);
    if (s.activeElement) s.activeElement.blur(); // o teclado volta para o jogo
    removeEventListener("pointerdown", fora, true); removeEventListener("keydown", tecla, true); removeEventListener("resize", fecha); removeEventListener("scroll", poe, true);
  }
  abre.onclick = (ev) => {
    if (!painel.hidden) return fecha();
    painel.hidden = false; painel.showPopover?.(); d.setAttribute("aberto", ""); abre.setAttribute("aria-expanded", "true");
    poe(); daqui(6000);
    if (ev.detail) abre.blur(); else painel.querySelector("button").focus();
    addEventListener("pointerdown", fora, true); addEventListener("keydown", tecla, true); addEventListener("resize", fecha); addEventListener("scroll", poe, true);
  };
  d.addEventListener("mousedown", (ev) => ev.preventDefault()); // quem estava escrevendo não perde o campo
  painel.onclick = async (ev) => {
    const b = ev.target.closest("[data-e]");
    if (!b || Date.now() < livre) return;
    livre = Infinity;
    if (ev.detail) b.blur();
    b.classList.add("foi"); painel.classList.add("espera"); recado.textContent = "";
    const comeco = Date.now(), erro = await manda(+b.dataset.e);
    livre = Math.max(Date.now(), comeco + ESPERA);
    setTimeout(() => { b.classList.remove("foi"); painel.classList.remove("espera"); }, livre - Date.now());
    if (painel.hidden) return;
    recado.textContent = erro; poe(); daqui(erro ? 5000 : 3000);
  };
  return { d, abre, fecha };
}

// ---------- A conversa com a sala ----------

/**
 * Liga as reações de uma sala. Não chame em partida de uma pessoa só, em telão nem em quadro.
 * `base`: o começo do endereço, como "/KX7P2" (vazio no computador de alguém).
 * `onde`: o elemento que recebe o botão, ou uma função (caixa, lado, aberto) que acha o lugar dele na tela.
 * `aoResultado(resultado, manda)`: chamada uma vez por partida que acaba enquanto a pessoa está aqui.
 * `aoOlhar(resposta)`: chamada a cada resposta da sala, com o último resultado dela.
 * Devolve uma função que desliga tudo.
 */
export function ligaReacoes({ base, onde, aoResultado, aoOlhar }) {
  let n, visto = 0, falhas = 0, relogio = 0, olhando = false, denovo = false, fim = false;
  const pede = (rota, d) => fetch(`${base}/central/${rota}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chave: le("sala-chave"), ...d }), signal: AbortSignal.timeout(8000) });

  async function olha() {
    clearTimeout(relogio);
    if (fim || document.hidden) return; // ao voltar para a aba, o visibilitychange chama de novo
    if (olhando) { denovo = true; return; }
    olhando = true; denovo = false;
    let x = null;
    try { const r = await pede("reacoes", { desde: n }); if (r.ok) x = await r.json(); } catch { /* sem internet: tenta de novo daqui a pouco */ }
    olhando = false;
    if (fim) return;
    const certo = typeof x?.n === "number";
    falhas = certo ? 0 : falhas + 1;
    // Sem internet ou com a sala fechada, pergunta cada vez menos
    relogio = setTimeout(olha, denovo ? 0 : Math.min(12e3, A_CADA * 2 ** Math.min(falhas, 3)));
    if (!certo) return;
    const primeira = n === undefined, ultimo = x.resultado?.n || 0, novo = !primeira && ultimo > visto;
    n = x.n; visto = ultimo;
    // A página se recarrega no meio da partida: a primeira resposta só diz onde a conversa está
    if (!primeira) (x.novas || []).slice(-12).forEach((v, i) => EMOJIS[v.emoji] && sobe(EMOJIS[v.emoji][0], v.nome, i * 140));
    aoOlhar?.(x);
    if (novo) aoResultado?.(x.resultado, x.manda);
  }
  const b = botao(async (emoji) => {
    try {
      const r = await pede("reagir", { emoji, nome: le("sala-nome") || "Alguém" });
      if (r.ok) { olha(); return ""; }
      return r.status === 429 ? "Calma, uma de cada vez." : "Não deu para reagir agora.";
    } catch { return "Sem conexão. Tente de novo."; }
  });
  if (typeof onde === "function") onde(b.d, LADO, () => b.d.hasAttribute("aberto"));
  else { b.d.dataset.dentro = ""; (onde || document.body).append(b.d); }

  const volta = () => { if (document.hidden) b.fecha(); else { falhas = 0; olha(); } };
  document.addEventListener("visibilitychange", volta); addEventListener("online", volta);
  olha();
  return () => { fim = true; clearTimeout(relogio); b.fecha(); b.d.remove(); document.removeEventListener("visibilitychange", volta); removeEventListener("online", volta); };
}
