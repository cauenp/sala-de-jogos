// Criar a sala, voltar para ela, entrar com código e abrir um save. Aparece no início e na tela dos amigos.
import { $, esc, icone, avisa } from "./pecas.js";
import { le, guarda } from "./perfil.js";
import { novaSala, minhaSala, entraComCodigo, abreSave } from "./partida.js";

/** A luz do salão toma a cor do jogo que está em cena. */
export const acendeSala = (cor) => document.body.style.setProperty("--luz-sala", cor);

export const formularioTurma = (sala) => `<div class="acoes-turma">
  ${sala ? `<a class="botao forte" href="/${esc(sala)}">Voltar para a sala ${esc(sala)}</a>` : ""}
  <button type="button" class="botao ${sala ? "" : "forte"}" data-sala="nova">${sala ? "Criar outra sala" : "Criar uma sala"}</button>
  <form class="codigo"><input name="codigo" maxlength="200" placeholder="Código ou link" aria-label="Código da sala ou link" autocomplete="off" autocapitalize="characters" spellcheck="false" required><button class="botao">Entrar</button></form>
  <button type="button" class="botao leve" data-sala="save">${icone("sobe")}Abrir um save</button><input type="file" accept=".json,application/json" hidden>
  <p class="erro" role="alert"></p></div>`;

export function ligaTurma(el) {
  const erro = $(".erro", el), arquivo = $("input[type=file]", el);
  /** Trava o botão enquanto espera, e mostra o que deu errado. */
  async function tenta(botao, faz, espera) {
    if (botao.disabled) return;
    const antes = botao.innerHTML;
    erro.textContent = ""; botao.disabled = true; botao.textContent = espera;
    try { await faz(); } catch (e) { erro.textContent = e.message; botao.disabled = false; botao.innerHTML = antes; botao.focus(); return false; }
    setTimeout(() => { botao.disabled = false; botao.innerHTML = antes; }, 4000); // a página já está mudando
    return true;
  }
  $("[data-sala=nova]", el).onclick = (e) => tenta(e.currentTarget, () => novaSala(), "Criando…");
  $(".codigo", el).onsubmit = (e) => { e.preventDefault(); tenta($("button", e.target), () => entraComCodigo(e.target.codigo.value.trim()), "Procurando…"); };
  $("[data-sala=save]", el).onclick = () => arquivo.click();
  arquivo.onchange = async () => {
    const f = arquivo.files[0];
    arquivo.value = "";
    if (f && await tenta($("[data-sala=save]", el), async () => abreSave(await f.text()), "Abrindo…")) { avisa("Save aberto. Os jogos estão em Continue jogando."); dispatchEvent(new Event("hashchange")); }
  };
}

/** Deixa a minha sala aberta sem sair desta tela: a que já existia, com os jogos como estavam, ou uma nova. Devolve o código. */
export async function abreMinhaSala() {
  const minha = minhaSala(), d = minha ? { sala: minha, save: le("salva-" + minha), volta: true } : {};
  const abre = async (corpo) => {
    const r = await fetch("/criar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
    const x = await r.json();
    if (!r.ok) throw Object.assign(new Error(x.erro || "A sala não abriu. Tente de novo."), { codigo: r.status });
    return x.sala;
  };
  const sala = await abre(d).catch((x) => { if (!minha || x.codigo !== 400) throw x; return abre({}); }); // o save estragou: abre uma nova
  guarda("minha-sala", sala);
  // Os botões desta tela passam a oferecer a volta para a sala
  const el = $("#tela .turma"), campo = el && $(".codigo input", el);
  if (campo && !campo.value) { $(".acoes-turma", el).outerHTML = formularioTurma(sala); ligaTurma(el); }
  return sala;
}
