// A tela de quem criou a sala: o convite, a escolha do jogo e os saves.
import { $, porId, esc, icone, avisa } from "./pecas.js";
import { le, guarda } from "./perfil.js";
import { BASE, SALA, DA_SALA, pede, entra, olha, olhaDeNovo, vai, saindo, rotaDe, naFrente, pinta, montaJogos, ligaPecas } from "./votacao.js";
import { mostraNoite, ligaDono, botaoRoleta } from "./noite.js";

let estado = null, quer = null, doZero = null; // quer: o jogo que espera a resposta da janela "ficou no meio"; doZero: como ele recomeça
// A página inicial manda o jogo no endereço, como em /KX7P2#truco: ele abre direto
let pedido = DA_SALA.includes(location.hash.slice(1)) ? location.hash.slice(1) : null;
if (pedido) history.replaceState(null, "", location.pathname);

// ---------- Escolher o jogo ----------

async function abre(jogo, zero = false) {
  const cartao = $(`.jogo[data-k="${jogo}"]`);
  cartao.classList.add("abrindo");
  const [codigo, r] = await pede("escolher", { jogo, zero }).catch(() => [0]);
  // O jogo de servidor próprio abre na página dele, que avisa a sala qual é o código da partida
  if (codigo === 200) return vai(porId(jogo).rota ? rotaDe(jogo, r.partida?.codigo) : "");
  cartao.classList.remove("abrindo");
  avisa("O jogo não abriu. Tente de novo.", "ruim");
}
function escolhe(jogo) {
  if (!estado?.andando.includes(jogo)) return abre(jogo);
  pergunta(jogo, () => abre(jogo, true));
}
function pergunta(jogo, zero) {
  quer = jogo; doZero = zero;
  $("#tVolta").textContent = porId(jogo).nome;
  $("#volta").returnValue = "";
  $("#volta").showModal();
}
$("#volta").onclose = () => { const v = $("#volta").returnValue; if (v === "zero") doZero(); else if (v) abre(quer); };
montaJogos("Abrir", escolhe);
$("#telao").onclick = (e) => {
  if (!e.target.closest("[data-vota]") || saindo()) return;
  const f = naFrente(estado.votos);
  if (f.length) escolhe(f[(Math.random() * f.length) | 0]);
};

ligaDono({ abre: escolhe, segue: pergunta, muda: () => olhaDeNovo(mostra) });

// ---------- O convite ----------

const TUNEL = { baixando: "Preparando o link. Na primeira vez demora mais.", falhou: "Não consegui criar o link. Confira a internet e abra o programa de novo." };
function convite(e) {
  const titulo = e.link ? "Mande o link para os amigos" : TUNEL[e.tunel] || "Criando o link da sala…";
  if ($("#tConvite").textContent !== titulo) $("#tConvite").textContent = titulo;
  if ($("#link").textContent !== (e.link || "")) $("#link").textContent = e.link || "";
  $("#mandar").hidden = !e.link;
}
/** Troca o texto do botão por um instante. */
function diz(botao, texto) {
  const t = $("span", botao), antes = t.dataset.antes ??= t.textContent;
  t.textContent = texto;
  clearTimeout(botao.volta);
  botao.volta = setTimeout(() => { t.textContent = antes; }, 2200);
}
$("#copia").onclick = async (e) => {
  const b = e.currentTarget;
  try { await navigator.clipboard.writeText(estado.link); } catch { getSelection().selectAllChildren($("#link")); document.execCommand("copy"); }
  diz(b, "Copiado"); avisa("Link copiado.");
};
$("#manda").hidden = !navigator.share;
$("#manda").onclick = () => navigator.share({ title: "Sala de Jogos", text: "Entre na minha sala de jogos", url: estado.link }).catch(() => {}); // a pessoa fechou a janela

// ---------- O nome de quem criou ----------

$("#meu").value = le("sala-nome") || "";
$("#eu").onsubmit = async (e) => {
  e.preventDefault();
  const nome = $("#meu").value.trim(), b = $("#eu button");
  if (!nome) return $("#meu").focus();
  const [codigo, r] = await entra(nome).catch(() => [0]);
  if (codigo === 200) guarda("sala-nome", nome);
  $("#eu .erro").textContent = codigo === 200 ? "" : r?.erro || "Não consegui falar com a sala. Tente de novo.";
  diz(b, codigo === 200 ? "Salvo" : codigo === 409 ? "Nome em uso" : "Não salvou");
  olha(mostra);
};

// ---------- Os saves ----------

$("#baixa").onclick = async (e) => {
  const b = e.currentTarget, [, r] = await pede("guardar").catch(() => [0, null]);
  if (!r) return diz(b, "Sem conexão");
  if (!r.save) return diz(b, "Nada para salvar ainda");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([r.save], { type: "application/json" }));
  a.download = `save_dos_jogos_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60e3);
  diz(b, "Save baixado");
};
let arquivo = null;
$("#sobe").onclick = () => $("#arq").click();
$("#arq").onchange = () => {
  const f = $("#arq").files[0];
  $("#arq").value = "";
  if (!f) return;
  if (!estado?.andando.length) return abreSave(f);
  arquivo = f;
  $("#troca").returnValue = "";
  $("#troca").showModal();
};
$("#troca").onclose = () => { if ($("#troca").returnValue === "sim") abreSave(arquivo); };
async function abreSave(f) {
  const [codigo] = await f.text().then((save) => pede("restaurar", { save })).catch(() => [0]);
  diz($("#sobe"), codigo === 200 ? "Save aberto" : "Esse arquivo não serve");
  olha(mostra);
}
// Na internet, o andamento de tudo também fica guardado neste navegador, para reabrir a sala se ela fechar
if (BASE) {
  guarda("minha-sala", SALA);
  let marca = null;
  setInterval(async () => {
    try {
      const [, r] = await pede("guardar", { marca });
      if (r.save) { marca = r.marca; guarda("salva-" + SALA, r.save); }
    } catch { /* tenta de novo daqui a pouco */ }
  }, 20000);
}

// ---------- A sala ao vivo ----------

function mostra(e) {
  estado = e;
  if (e.ativo) return vai();
  if (pedido) { const jogo = pedido; pedido = null; escolhe(jogo); }
  convite(e);
  pinta(e, {
    semTelao: mostraNoite(e),
    sub: "O jogo mais votado aparece aqui. Se preferir, abra um da lista.",
    botao: (f) => `<div class="botoes">${f.length ? `<button type="button" class="botao forte grande" data-vota>${icone("jogar")}${f.length > 1 ? "Sortear e abrir" : `Abrir ${esc(porId(f[0]).nome)}`}</button>` : ""}${e.noite ? botaoRoleta : ""}</div>`,
  });
  for (const el of document.querySelectorAll(".jogo")) { const sim = e.andando.includes(el.dataset.k); el.classList.toggle("parou", sim); $(`#e-${el.dataset.k}`).textContent = sim ? "Ficou no meio." : ""; }
}
if (!BASE) $("#cai").textContent = "O programa foi fechado. Abra de novo para continuar.";
for (const x of document.querySelectorAll("[data-icone]")) x.insertAdjacentHTML("afterbegin", icone(x.dataset.icone));
if (le("sala-nome")) await entra(le("sala-nome")).catch(() => {});
olha(mostra);
setInterval(() => olha(mostra), 900);
ligaPecas();
