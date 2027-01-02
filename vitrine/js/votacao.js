// O que a tela de quem criou a sala e a dos convidados têm em comum: falar com a sala, mostrar quem está,
// os jogos com os votos em cima, o telão com o jogo na frente, a busca e os tipos.
import { $, JOGOS, CATEGORIAS, IMAGENS, porId, esc, icone, emblema, capa, vazio, plural, foca } from "./pecas.js";
import { CORES, le, guarda } from "./perfil.js";
import { acha } from "./lista.js";
import { acendeSala } from "./turma.js";

/** O começo do endereço da sala, como "/KX7P2". Fica vazio quando o site roda no computador de alguém. */
export const BASE = document.documentElement.dataset.base, SALA = BASE.slice(1);
// A Última Vigília tem grupos próprios, e os presenciais usam um aparelho só: os dois abrem pela página inicial
export const DA_SALA = JOGOS.filter((j) => j.abre !== "presencial" && j.id !== "vigilia").map((j) => j.id);

// ---------- Falar com a sala ----------

let chave = le("sala-chave"), indo = false, mexeu = 0, olhando = null; // olhando: a pergunta que está no caminho
export async function pede(rota, d = {}) {
  const muda = rota !== "estado";
  if (muda) mexeu++;
  try {
    const r = await fetch(`${BASE}/central/${rota}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chave, ...d }), signal: muda ? undefined : AbortSignal.timeout(10e3) });
    return [r.status, await r.json()];
  } finally { if (muda) mexeu++; }
}
export async function entra(nome) {
  const [codigo, r] = await pede("entrar", { nome });
  if (codigo === 200) { chave = r.chave; guarda("sala-chave", chave); }
  return [codigo, r];
}
export const caiu = (sim) => { $("#cai").hidden = !sim; };

/** Pergunta como a sala está. Se um jogo abriu ou a sala fechou, a página muda sozinha. */
export function olha(mostra) {
  return olhando ??= pergunta(mostra).finally(() => { olhando = null; }); // com a internet lenta, uma pergunta de cada vez
}
/** Depois de mudar alguma coisa: a resposta que já vinha está velha, então espera por ela e pergunta de novo. */
export async function olhaDeNovo(mostra) { while (olhando) await olhando; await olha(mostra); }
async function pergunta(mostra) {
  const antes = mexeu;
  let codigo, e;
  try { [codigo, e] = await pede("estado"); } catch { return caiu(true); }
  if (indo) return;
  if (codigo > 399) return location.reload();
  caiu(false);
  if (antes === mexeu) mostra(e); // se a pessoa votou no meio do caminho, esta resposta já está velha
}
/** Vai para o jogo. Os jogos de sala abrem neste mesmo endereço; os de servidor próprio, na página deles. */
export function vai(url) {
  if (indo) return;
  indo = true;
  if (url) location.href = url; else location.reload();
}
export const saindo = () => indo;
export const rotaDe = (jogo, codigo) => `${porId(jogo).rota}?turma=${SALA || "local"}${codigo ? (jogo === "top100" ? "&room=" : "&sala=") + codigo : ""}`;

// ---------- Gente e votos ----------

/** Cada nome tem sempre a mesma cor, na lista de gente e nas fichas de voto. */
const cores = new Map();
/** A cor sai do nome; se alguém já estiver com ela, vai para a próxima livre. */
export function corDe(nome) {
  if (!cores.has(nome)) {
    const comeco = [...nome].reduce((h, l) => (h * 31 + l.charCodeAt()) % 997, 0), usadas = new Set(cores.values());
    const fila = CORES.map((_, i) => CORES[(comeco + i) % CORES.length]);
    cores.set(nome, fila.find((c) => !usadas.has(c)) || fila[0]);
  }
  return cores.get(nome);
}
/** Só mexe em quem chegou ou saiu, para os outros não se mexerem de novo. */
function acerta(el, nomes, desenha, anima) {
  const tem = new Map([...el.children].map((x) => [x.dataset.n, x]));
  for (const [n, x] of tem) if (!nomes.includes(n)) x.remove();
  for (const n of nomes) if (!tem.has(n)) {
    const x = document.createElement(el.matches("ul") ? "li" : "span");
    x.dataset.n = n;
    x.style.setProperty("--c", corDe(n));
    x.innerHTML = desenha(n);
    if (anima) x.className = "chegou";
    el.append(x);
  }
}
let primeira = true; // quem já estava aqui quando a página abriu não precisa de animação

function povo(nomes) {
  acerta($("#gente"), nomes, (n) => `<i aria-hidden="true">${esc([...n][0].toUpperCase())}</i>${esc(n)}`, !primeira);
  $("#ninguem").hidden = !!nomes.length;
  if ($("#quantos").textContent !== `${nomes.length || ""}`) $("#quantos").textContent = nomes.length || "";
}
const NA_CAPA = 4; // em cima da capa cabem poucas fichas; o resto vira um número
function votosNaCapa(el, nomes) {
  acerta($(".fichas", el), nomes, esc, !primeira);
  el.classList.toggle("votado", !!nomes.length);
  el.classList.toggle("cheio", nomes.length > NA_CAPA);
  if (nomes.length > NA_CAPA) $(".fichas", el).dataset.mais = `+${nomes.length - NA_CAPA + 1}`;
}

/** Quem está na frente da votação. No empate, vêm todos os empatados. */
export function naFrente(votos) {
  const conta = (k) => votos[k]?.length || 0, mais = Math.max(...DA_SALA.map(conta));
  return mais ? DA_SALA.filter((k) => conta(k) === mais) : [];
}

// ---------- O telão ----------

let noTelao = null;
const imagem = (k) => `<img src="${IMAGENS}/capas/${k}-g.webp" srcset="${IMAGENS}/capas/${k}.webp 480w, ${IMAGENS}/capas/${k}-g.webp 1280w" sizes="(max-width: 900px) 100vw, 760px" alt="" decoding="async">`;
/** Troca o que está no telão só quando muda, para a imagem não piscar. `classe` e `cor` são para quando não há um jogo em cena. */
export function telao(marca, jogos, texto, classe = "apagado", cor = "#7a5cff") {
  if (marca === noTelao) return;
  noTelao = marca;
  const t = $("#telao");
  if (jogos.length) { classe = ""; cor = porId(jogos[0]).cor; }
  t.className = `telao ${classe}`;
  t.style.setProperty("--jogo", cor);
  const dentro = t.contains(document.activeElement);
  t.innerHTML = `<div class="imagens">${jogos.slice(0, 3).map(imagem).join("")}</div><div class="texto">${texto}</div>`;
  if (dentro) foca($("button, a", t) || $("h2, p", t));
  acendeSala(cor);
}
function votacao(e, sub, botao) {
  const f = naFrente(e.votos), votos = e.votos[f[0]]?.length, nomes = f.map((k) => porId(k).nome);
  telao(`votos ${votos} ${f} ${!!e.noite}`, f, !f.length ? `${emblema("ficha", "#5b67ab")}<h2>Ninguém votou ainda</h2><p>${sub}</p>${botao?.(f) ?? ""}`
    : `<p>${f.length > 1 ? `Empate, com ${plural(votos, "voto", "votos")} cada` : `Na frente, com ${plural(votos, "voto", "votos")}`}</p>
       <h2>${f.length > 2 ? `${f.length} jogos empatados` : nomes.map(esc).join(" e ")}</h2><div class="fichas"></div>${botao?.(f) ?? ""}`);
  if (f.length) acerta($("#telao .fichas"), f.flatMap((k) => e.votos[k]), esc, false);
}

/** Põe na tela a gente, os votos e o jogo na frente. `sub` é o recado do telão vazio. */
export function pinta(e, { sub, botao, semTelao }) {
  povo(e.gente);
  for (const el of document.querySelectorAll(".jogo")) votosNaCapa(el, e.votos[el.dataset.k] || []);
  if (!semTelao) votacao(e, sub, botao);
  primeira = false;
}

// ---------- Os jogos ----------

/** Monta a grade, a busca e os tipos. `verbo` é o que o toque faz: "Abrir" ou "Votar em". */
export function montaJogos(verbo, aoTocar) {
  const el = $("#jogos"), tipos = Object.entries(CATEGORIAS).filter(([t]) => DA_SALA.some((k) => porId(k).categorias.includes(t)));
  $("#procura").innerHTML = `<label>${icone("busca")}<span class="so-leitor">Procurar um jogo</span><input id="busca" type="search" placeholder="Procurar um jogo" autocomplete="off" enterkeyhint="search"></label>`;
  $("#tipos").innerHTML = `<button type="button" data-tipo="" aria-pressed="true">Todos</button>${tipos.map(([t, n]) => `<button type="button" data-tipo="${t}" aria-pressed="false">${n}</button>`).join("")}`;
  el.innerHTML = DA_SALA.map((k) => {
    const j = porId(k);
    return `<div class="jogo" data-k="${k}" style="--jogo:${j.cor}"><button type="button" aria-label="${verbo} ${esc(j.nome)}" aria-describedby="e-${k} r-${k} c-${k}"><span class="tela">${capa(k)}</span><strong>${esc(j.nome)}</strong><small class="resumo" id="r-${k}">${esc(j.resumo)}</small><span id="e-${k}" hidden></span><small class="cabem" id="c-${k}">${esc(j.jogadores.texto)}</small></button><div class="fichas"></div></div>`;
  }).join("");
  el.addEventListener("click", (e) => { const b = e.target.closest(".jogo > button"); if (b && !indo) aoTocar(b.parentNode.dataset.k); });

  let tipo = "";
  const filtra = () => {
    const q = $("#busca").value.trim(), achados = new Set(acha({ q, tipo }).map((j) => j.id));
    let quantos = 0;
    for (const x of el.children) { x.hidden = !achados.has(x.dataset.k); quantos += !x.hidden; }
    $("#nada").hidden = !!quantos;
    $("#achou").textContent = plural(quantos, "jogo encontrado", "jogos encontrados");
  };
  $("#nada").innerHTML = vazio("Nenhum jogo encontrado", "Confira a escrita ou procure em outro tipo.", '<button type="button" class="botao" data-limpa>Ver todos os jogos</button>');
  const escolheTipo = (t) => { tipo = t; for (const b of $("#tipos").children) b.setAttribute("aria-pressed", b.dataset.tipo === t); filtra(); };
  $("#busca").oninput = filtra;
  $("#procura").onsubmit = (e) => { e.preventDefault(); $("#busca").blur(); };
  $("#tipos").onclick = (e) => { const b = e.target.closest("[data-tipo]"); if (b) escolheTipo(b.dataset.tipo); };
  $("#nada").onclick = (e) => { if (e.target.closest("[data-limpa]")) { $("#busca").value = ""; escolheTipo(""); $("#busca").focus(); } };
}

// ---------- O que toda página da sala faz ao abrir ----------

history.scrollRestoration = "manual";
addEventListener("pageshow", (e) => { if (e.persisted) location.reload(); }); // voltou de um jogo pelo botão do navegador
// Uma capa que não veio deixa só a cor do jogo
document.addEventListener("error", (e) => { if (e.target.matches?.("img")) e.target.style.visibility = "hidden"; }, true);
$("#anima").textContent = ANIMACOES.ligadas ? "Desligar animações" : "Ligar animações";
$("#anima").onclick = () => ANIMACOES.muda(!ANIMACOES.ligadas);
if (SALA) {
  document.title = `Sala ${SALA} | Sala de Jogos`;
  for (const x of document.querySelectorAll("[data-codigo]")) { x.textContent = SALA; x.closest("[hidden]")?.removeAttribute("hidden"); }
} else for (const x of document.querySelectorAll(".marca")) x.removeAttribute("href"); // no computador, a sala já é a página inicial

// ---------- As peças de outras partes: se uma falhar, a tela segue sem ela ----------

const peca = (nome, usa) => import(`./${nome}.js`).then(usa).catch((erro) => console.warn(nome, erro));
/** Reações, convites de amigos e o crachá da conta. Quem criou a sala também tem a lista de amigos para chamar. */
export function ligaPecas() {
  peca("reacoes", (m) => m.ligaReacoes({ base: BASE, onde: $("#reage") }));
  if (!SALA) return; // no computador de alguém não há contas
  peca("cracha", (m) => m.renovaCracha());
  peca("convites", (m) => m.escutaConvites((convite) => peca("amigos", (a) => a.mostraConvite(convite))));
  if ($("#amigos")) peca("amigos", (m) => m.chamarAmigos($("#amigos"), SALA));
}
