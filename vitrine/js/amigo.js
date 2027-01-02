// A tela de quem recebeu o link: diz o nome, vota e espera o jogo abrir.
import { $, porId, esc, foca } from "./pecas.js";
import { le, guarda } from "./perfil.js";
import { BASE, pede, entra, olha, vai, saindo, caiu, rotaDe, telao, pinta, montaJogos, ligaPecas } from "./votacao.js";
import { mostraNoite } from "./noite.js";

let tentou = false; // já tentou entrar sozinho com o nome guardado?
$("#nome").value = le("sala-nome") || "";

async function entrar(nome) {
  let erro;
  try {
    const [codigo, r] = await entra(nome);
    if (codigo === 200) { guarda("sala-nome", nome.trim()); scrollTo(0, 0); mostra(r); foca($("#junto h1")); return; }
    erro = r.erro;
  } catch { erro = "Não consegui falar com a sala. Confira sua internet."; }
  $("#entrada").hidden = false;
  $("#erro").textContent = erro;
}
$("#nomeia").onsubmit = (e) => { e.preventDefault(); $("#erro").textContent = ""; entrar($("#nome").value); };

async function vota(jogo) {
  try { mostra((await pede("votar", { jogo }))[1]); } catch { caiu(true); }
}
montaJogos("Votar em", vota);
let meu = null;
$("#tira").onclick = async () => { const jogo = meu; if (!jogo) return; await vota(jogo); $(`.jogo[data-k="${jogo}"] button`).focus({ preventScroll: true }); }; // votar de novo no mesmo jogo tira o voto

function meuVoto(voto) {
  if (voto === meu && $("#voto").dataset.pronto) return;
  meu = voto;
  $("#voto").dataset.pronto = "sim";
  $("#voto").classList.toggle("sim", !!voto);
  $("#voto").style.setProperty("--jogo", voto ? porId(voto).cor : "");
  $("#voto p").innerHTML = voto ? `<small>Seu voto</small><strong>${esc(porId(voto).nome)}</strong>` : "<strong>Toque em um jogo para votar</strong><small>Dá para trocar quando quiser.</small>";
  $("#tira").hidden = !voto;
  for (const el of document.querySelectorAll(".jogo")) { el.classList.toggle("meu", el.dataset.k === voto); $("button", el).setAttribute("aria-pressed", el.dataset.k === voto); }
}

/** Partida em um jogo de servidor próprio: leva a pessoa uma vez só. Se ela voltar para cá, fica o botão. */
function partida(p) {
  const nome = esc(porId(p.jogo).nome), vez = p.n + p.codigo, guardado = "partida" + BASE;
  telao(`partida ${vez}`, [p.jogo], p.codigo ? `<p>Aberto na sala</p><h2>${nome}</h2><a class="botao forte grande" href="${rotaDe(p.jogo, p.codigo)}">Entrar na partida</a>`
    : `<p>Quem criou a sala está abrindo</p><h2>${nome}</h2><p>Você entra sozinho.</p>`);
  if (!p.codigo) return;
  let foi = null;
  try { foi = sessionStorage.getItem(guardado); } catch { /* navegador sem memória */ }
  if (foi === vez) return;
  try { sessionStorage.setItem(guardado, vez); } catch { /* navegador sem memória */ }
  vai(rotaDe(p.jogo, p.codigo));
}

function mostra(e) {
  if (saindo()) return;
  if (e.ativo) return vai();
  if (!e.eu && !tentou && le("sala-nome")) { tentou = true; return entrar(le("sala-nome")); }
  $("#entrada").hidden = !!e.eu;
  $("#junto").hidden = $("#voto").hidden = !e.eu;
  document.body.classList.toggle("votando", !!e.eu);
  if (!e.eu) {
    $("#estao").textContent = e.gente.length ? `${new Intl.ListFormat("pt-BR").format(e.gente)} já ${e.gente.length > 1 ? "estão" : "está"} na sala.` : "";
    return;
  }
  tentou = false;
  if (e.partida) partida(e.partida);
  if (saindo()) return;
  meuVoto(e.eu.voto);
  pinta(e, { sub: "O jogo mais votado aparece aqui.", semTelao: mostraNoite(e) || !!e.partida });
}
await olha(mostra);
setInterval(() => olha(mostra), 1000);
ligaPecas();
