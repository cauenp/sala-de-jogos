// Liga os jogos de servidor próprio (Top 100, Vida em Sociedade e Donos da Bola) à sala da turma.
// Quem criou a sala abre o jogo; o código da partida vai para a sala, e os amigos entram sozinhos.
(() => {
  "use strict";
  const JOGO = { "top100": { id: "top100", nome: "#nick", nomeE: "#joinNick", cod: "#joinCode", entra: "#join", sessao: null }, "vida-em-sociedade": { id: "vida", nome: "#input-nome", nomeE: "#input-nome", cod: "#input-codigo", entra: "#btn-entrar", sessao: "vida-sociedade-session-v2" }, "donos-da-bola": { id: "donos", nome: "#nome", nomeE: "#nome", cod: "#cod", entra: "[data-x=entrar]", sessao: "donos:ses" } }[location.pathname.split("/")[1]];
  if (!JOGO) return;
  const le = (k) => { try { return localStorage.getItem(k); } catch { return null; } }, q = (s) => document.querySelector(s);
  const P = new URLSearchParams(location.search), turma = /^([A-Z0-9]{5}|local)$/.test(P.get("turma") || "") ? P.get("turma") : null, convite = P.get("sala") || P.get("room");

  // O campo de código do jogo também aceita o código da sala da turma, que tem 5 letras
  const daTurma = (ev) => {
    const c = (q(JOGO.cod)?.value || "").trim().toUpperCase(); if (!/^[A-Z0-9]{5}$/.test(c)) return;
    ev.preventDefault(); ev.stopImmediatePropagation(); location.href = "/" + c;
  };
  addEventListener("click", (ev) => { if (ev.target.closest?.(JOGO.entra)) daTurma(ev); }, true);
  addEventListener("keydown", (ev) => { if (ev.key === "Enter" && ev.target.matches?.(JOGO.cod)) { daTurma(ev); if (!ev.defaultPrevented) { ev.preventDefault(); q(JOGO.entra)?.click(); } } }, true);
  if (!turma) return;

  const base = turma === "local" ? "" : "/" + turma;
  // O endereço continua dizendo de que turma é a partida, mesmo quando o jogo troca ele
  const troca = history.replaceState.bind(history);
  history.replaceState = (a, b, u) => { try { const x = new URL(u ?? location.href, location.href); x.searchParams.set("turma", turma); u = x.href; } catch { /* segue como veio */ } return troca(a, b, u); };
  // Quem abre um jogo novo para a turma não cai na partida antiga dele; ela continua guardada
  if (!convite && JOGO.sessao) { const v = le(JOGO.sessao); if (v) { try { localStorage.removeItem(JOGO.sessao); } catch { /* sem espaço */ } addEventListener("load", () => { try { if (le(JOGO.sessao) == null) localStorage.setItem(JOGO.sessao, v); } catch { /* sem espaço */ } }); } }

  const pede = async (rota, d = {}) => { const r = await fetchDe(base + "/central/" + rota, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chave: le("sala-chave"), ...d }) }); return r.ok ? r.json() : null; };
  const fetchDe = window.fetch.bind(window); let avisado = "", minha = null, dono = false;
  // O código aparece na resposta de criar, de entrar ou no próprio endereço do pedido
  window.fetch = async (u, o) => {
    const r = await fetchDe(u, o);
    if (r.ok && r.status !== 204) { const alvo = String(u?.url || u); if (/\/api\//.test(alvo) && !/\/q\?|\/save/.test(alvo)) r.clone().json().then((d) => { const s = d.estado || d.e || d.state; if (s && s.mode !== "solo") registra(s.codigo || s.code); }).catch(() => {}); }
    return r;
  };
  async function registra(c) { if (!/^[A-Z0-9]{6}$/.test(c || "") || c === avisado) return; avisado = c; if (dono) try { if (!await pede("partida", { jogo: JOGO.id, codigo: c })) avisado = ""; } catch { avisado = ""; } }

  let barra = null;
  function mostra(t, botao, vai) {
    if (!barra) { barra = document.createElement("div"); const s = barra.attachShadow({ mode: "open" }); s.innerHTML = '<style>:host{position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:2147480000;width:min(430px,calc(100vw - 24px))}div{box-sizing:border-box;display:flex;gap:12px;align-items:center;justify-content:space-between;font:600 15px/1.35 system-ui,sans-serif;background:#f3f1ff;color:#141a38;border-radius:14px;padding:11px 12px 11px 16px;box-shadow:0 0 0 2px #141a38,0 12px 26px #0007}button{font:inherit;font-weight:700;border:0;border-radius:10px;padding:10px 14px;cursor:pointer;background:#ffd45c;color:#141a38;flex:none}button[hidden]{display:none}button:focus-visible{outline:3px solid #6a4fe0}</style><div role="status"><span></span><button></button></div>'; document.body.append(barra); }
    const s = barra.shadowRoot; s.querySelector("span").textContent = t; const b = s.querySelector("button"); b.hidden = !botao; b.textContent = botao; b.onclick = vai;
  }
  const esperam = (e) => (e.gente || []).filter((n) => n !== le("sala-nome"));
  async function olha() {
    try {
      const e = await pede("estado"); if (!e) return; dono = !!e.daqui; if (minha === null) minha = e.partida?.n ?? null;
      if (dono && avisado && e.partida?.jogo === JOGO.id && e.partida.codigo !== avisado && e.partida.n === minha) { const c = avisado; avisado = ""; registra(c); }
      if (e.ativo || e.partida && e.partida.n !== minha) mostra("A turma foi para outro jogo.", "Ir junto", () => (location.href = base || "/"));
      else if (dono && JOGO.id !== "donos" && !avisado && !convite && esperam(e).length) { const g = esperam(e); mostra((g.length > 1 ? g.slice(0, -1).join(", ") + " e " + g.at(-1) + " estão esperando" : g[0] + " está esperando") + " na sala. Crie a partida e a turma entra junto.", "", null); }
      else if (barra) { barra.remove(); barra = null; }
    } catch { /* tenta de novo depois */ }
  }
  addEventListener("click", (ev) => { const a = ev.target.closest?.('a[href="/"]'); if (a) { ev.preventDefault(); location.href = base || "/"; } }, true);
  const pronto = olha();
  addEventListener("load", async () => {
    await pronto; setInterval(olha, 5000);
    const nome = le("sala-nome"); await new Promise((r) => setTimeout(r, 250));
    for (const s of [JOGO.nome, JOGO.nomeE]) { const i = q(s); if (i && nome) i.value = nome; }
    // No Donos da Bola a partida já abre criada, para a turma entrar na hora. As regras se mudam na sala do jogo
    if (dono && !convite && !avisado && turma !== "local" && JOGO.id === "donos") { const i = q(JOGO.nome), b = q("[data-x=criar]"); if (i && b) { if (!i.value) i.value = "Anfitrião"; b.click(); } }
    // No Vida em Sociedade a pessoa ainda escolhe o personagem; nos outros, já entra
    if (convite && !dono && nome && JOGO.id !== "vida") { const b = q(JOGO.entra); if (b && b.offsetParent) b.click(); }
  });
})();
