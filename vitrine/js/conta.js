// A tela do perfil: quem é, o nível, as conquistas, o histórico, a conta Google e o arquivo para levar a outro aparelho.
import { $, JOGOS, porId, esc, icone, capa, emblema, medalha, plural, duracao, quando, avisa, vazio, foca } from "./pecas.js";
import { perfil, nome, mudaNome, mudaVisual, esquece, nivel, seguidos, exporta, importa, EMBLEMAS, CORES } from "./perfil.js";
import { CONQUISTAS, METAIS } from "./conquistas.js";
import { sincroniza } from "./comunidade.js";
import { acendeSala } from "./turma.js";
import * as nuvem from "./nuvem.js";

const NOME_CORES = ["Amarelo", "Azul", "Verde-limão", "Rosa", "Roxo", "Laranja", "Verde", "Vermelho"]; // na ordem de CORES

function conquista(c, p) {
  const em = p.conquistas[c.id], tem = Math.min(c.feito(p), c.meta);
  return `<li class="${em ? "ganha" : ""}">${medalha(c, em)}<div><strong>${c.nome}</strong><span>${c.como}</span>${em ? `<small>${METAIS[c.metal]}, ${quando(em)}</small>` : `<span class="barra"><progress max="${c.meta}" value="${tem}" aria-label="${c.nome}"></progress><small>${tem} de ${c.meta}</small></span>`}</div></li>`;
}
function linhaHistorico(id, j) {
  const g = porId(id);
  return `<li><a href="#/jogo/${id}">${capa(id)}<span><strong>${esc(g.nome)}</strong><small>${quando(j.ultima)}</small></span></a><span class="num">${plural(j.vezes, "vez", "vezes")}</span><span class="num">${duracao(j.segundos)}</span><button type="button" class="tira" data-esquece="${id}" aria-label="Tirar ${esc(g.nome)} do histórico">${icone("fecha")}</button></li>`;
}

const G = '<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
const botaoGoogle = `<a class="google" href="/conta/entrar">${G}Continuar com o Google</a>`;
const PRIVACIDADE = '<a href="/privacidade">O que o site guarda</a>';

/** O pedaço da conta. Enquanto o dono do site não liga as contas, só existe o arquivo. */
function blocoConta() {
  const s = nuvem.situacao();
  if (!nuvem.disponivel) return "";
  const titulo = (t, p) => `<section class="bloco da-conta"><header><div><h2>${t}</h2><p>${p}</p></div></header>`;
  if (!s) return titulo("Leve seu perfil para qualquer aparelho", "Entre com o Google e continue de onde parou no celular ou no computador. É opcional: dá para jogar tudo sem conta.") + `<div class="botoes">${botaoGoogle}</div><p class="miudo">O site não guarda seu e-mail. ${PRIVACIDADE}</p></section>`;
  if (s.fora) return titulo("Entre de novo na sua conta", "Seu prazo neste aparelho acabou. O que você jogou aqui vai junto quando você entrar.") + `<div class="botoes">${botaoGoogle}</div><p class="miudo">${PRIVACIDADE}</p></section>`;
  return titulo("Seu perfil está na sua conta Google", `Entre com a mesma conta em outro aparelho para continuar de lá. Guardado ${quando(s.em)}.`)
    + `<div class="botoes"><button type="button" class="botao" data-sai>Sair da conta</button><button type="button" class="link" data-apaga>Apagar minha conta</button></div><p class="miudo">${PRIVACIDADE}</p></section>`;
}
function ligaConta(el) {
  const ocupa = async (b, faz) => { b.disabled = true; try { await faz(); } catch (x) { avisa(esc(x instanceof TypeError ? "Sem internet agora. Tente de novo." : x.message), "ruim"); } finally { b.disabled = false; } };
  const sai = $("[data-sai]", el), apaga = $("[data-apaga]", el);
  if (sai) sai.onclick = () => ocupa(sai, async () => {
    if (!confirm("Sair da conta? O perfil some deste aparelho e volta quando você entrar de novo.")) return;
    let foi = false;
    try { foi = await nuvem.atualiza(); } catch { /* pergunta logo abaixo */ }
    if (!foi && !confirm("Não consegui guardar na conta o que você jogou por último. Sair mesmo assim e perder essa parte?")) return;
    await nuvem.sai(); conta(el); foca($("h1", el)); avisa("Você saiu da conta.");
  });
  if (apaga) apaga.onclick = () => ocupa(apaga, async () => {
    if (!confirm("Apagar sua conta do site? O perfil guardado nela some de vez. O deste aparelho continua aqui.")) return;
    await nuvem.apaga(); conta(el); foca($("h1", el)); avisa("Conta apagada.");
  });
}

export function conta(el) {
  const p = perfil(), n = nivel(p), ids = Object.keys(p.jogos).filter(porId).sort((a, b) => p.jogos[b].ultima - p.jogos[a].ultima);
  const total = ids.reduce((s, id) => s + p.jogos[id].segundos, 0), ganhas = CONQUISTAS.filter((c) => p.conquistas[c.id]);
  const lista = [...ganhas.sort((a, b) => p.conquistas[b.id] - p.conquistas[a.id]), ...CONQUISTAS.filter((c) => !p.conquistas[c.id]).sort((a, b) => b.feito(p) / b.meta - a.feito(p) / a.meta)];
  acendeSala(p.cor);
  el.innerHTML = `<section class="identidade" style="--jogo:${p.cor}">${emblema(p.emblema, p.cor, "enorme")}
      <div class="quem"><h1>${esc(nome() || "Jogador")}</h1><p>Nível ${n.nivel}</p><progress max="1" value="${n.parte}" aria-label="Caminho até o próximo nível"></progress><small>Faltam ${plural(n.faltam, "ponto", "pontos")} para o nível ${n.nivel + 1}. Cada minuto jogado vale 1, cada conquista vale 40.</small></div>
      <details class="editar"><summary class="botao">Editar perfil</summary><form><label class="campo">Nome nos jogos<input name="nome" maxlength="14" autocomplete="off" value="${esc(nome())}"></label>
        <fieldset><legend>Emblema</legend>${EMBLEMAS.map((x) => `<label><input type="radio" name="emblema" value="${x}" aria-label="${x}" ${x === p.emblema ? "checked" : ""}>${emblema(x, p.cor)}</label>`).join("")}</fieldset>
        <fieldset><legend>Cor</legend>${CORES.map((x, i) => `<label><input type="radio" name="cor" value="${x}" aria-label="${NOME_CORES[i]}" ${x === p.cor ? "checked" : ""}><span class="amostra" style="--c:${x}"></span></label>`).join("")}</fieldset><button class="botao forte">Salvar</button></form></details></section>
    <dl class="numeros"><div><dt>Tempo de jogo</dt><dd>${total ? duracao(total) : "0 min"}</dd></div><div><dt>Jogos diferentes</dt><dd>${ids.length} <small>de ${JOGOS.length}</small></dd></div><div><dt>Dias seguidos</dt><dd>${seguidos(p.dias)}</dd></div><div><dt>Conquistas</dt><dd>${ganhas.length} <small>de ${CONQUISTAS.length}</small></dd></div></dl>
    ${nuvem.dentro() ? "" : blocoConta()}
    <section class="bloco"><header><div><h2>Conquistas</h2></div></header><ul class="conquistas">${lista.map((c) => conquista(c, p)).join("")}</ul></section>
    <section class="bloco"><header><div><h2>Histórico</h2></div>${ids.length ? '<button type="button" class="mais" data-esquece="">Limpar tudo</button>' : ""}</header>${ids.length ? `<ol class="historico">${ids.map((id) => linhaHistorico(id, p.jogos[id])).join("")}</ol>` : vazio("Nenhum jogo por aqui ainda", "Cada jogo que você abrir aparece nesta lista, com o tempo e a data.", '<a class="botao forte" href="#/jogos">Escolher um jogo</a>')}</section>
    ${nuvem.dentro() ? blocoConta() : ""}
    <section class="bloco aparelho"><header><div><h2>${nuvem.disponivel ? "Guardar em um arquivo" : "Seu perfil mora neste aparelho"}</h2><p>${nuvem.disponivel ? "Uma cópia do seu perfil, para guardar ou abrir em outro aparelho sem usar conta." : "O site não tem cadastro. Para continuar em outro celular ou computador, baixe o arquivo aqui e abra lá."}</p></div></header>
      <div class="botoes"><button type="button" class="botao" data-leva>${icone("baixa")}Baixar meu perfil</button><button type="button" class="botao" data-traz>${icone("sobe")}Abrir um perfil</button><input type="file" accept=".json,application/json" hidden></div></section>`;
  ligaConta(el);
  const arquivo = $("input[type=file]", el);
  $("form", el).onsubmit = (e) => { e.preventDefault(); const d = new FormData(e.target); mudaNome(d.get("nome")); mudaVisual({ emblema: d.get("emblema"), cor: d.get("cor") }); conta(el); foca($(".editar summary", el)); if (nome() === d.get("nome").trim()) avisa("Perfil salvo."); };
  $("[data-leva]", el).onclick = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([exporta()], { type: "application/json" })); a.download = "perfil_sala_de_jogos.json"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  $("[data-traz]", el).onclick = () => arquivo.click();
  arquivo.onchange = async () => {
    const f = arquivo.files[0];
    arquivo.value = ""; // para dar para escolher o mesmo arquivo de novo
    if (!f || !confirm("O perfil do arquivo vai ficar no lugar do que está neste aparelho. Continuar?")) return;
    try { importa(await f.text()); conta(el); avisa("Perfil aberto."); sincroniza(); } catch (x) { avisa(esc(x instanceof SyntaxError ? "Esse arquivo não é um perfil da Sala de Jogos." : x.message), "ruim"); }
  };
  for (const b of el.querySelectorAll("[data-esquece]")) b.onclick = () => {
    const id = b.dataset.esquece;
    if (!confirm(id ? `Tirar ${porId(id).nome} do histórico? O tempo jogado some junto.` : "Limpar todo o histórico? O tempo jogado some junto. Favoritos e conquistas ficam.")) return;
    esquece(id); conta(el); foca($(".tira", el) || $("h1", el)); sincroniza();
  };
}
