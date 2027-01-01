// A tela do perfil: quem é, o nível, as conquistas, o histórico e o arquivo para levar a outro aparelho.
import { $, JOGOS, porId, esc, icone, capa, emblema, medalha, plural, duracao, quando, avisa, vazio, foca } from "./pecas.js";
import { perfil, nome, mudaNome, mudaVisual, esquece, nivel, seguidos, exporta, importa, EMBLEMAS, CORES } from "./perfil.js";
import { CONQUISTAS, METAIS } from "./conquistas.js";
import { sincroniza } from "./comunidade.js";
import { acendeSala } from "./turma.js";

const NOME_CORES = ["Amarelo", "Azul", "Verde-limão", "Rosa", "Roxo", "Laranja", "Verde", "Vermelho"]; // na ordem de CORES

function conquista(c, p) {
  const em = p.conquistas[c.id], tem = Math.min(c.feito(p), c.meta);
  return `<li class="${em ? "ganha" : ""}">${medalha(c, em)}<div><strong>${c.nome}</strong><span>${c.como}</span>${em ? `<small>${METAIS[c.metal]}, ${quando(em)}</small>` : `<span class="barra"><progress max="${c.meta}" value="${tem}" aria-label="${c.nome}"></progress><small>${tem} de ${c.meta}</small></span>`}</div></li>`;
}
function linhaHistorico(id, j) {
  const g = porId(id);
  return `<li><a href="#/jogo/${id}">${capa(id)}<span><strong>${esc(g.nome)}</strong><small>${quando(j.ultima)}</small></span></a><span class="num">${plural(j.vezes, "vez", "vezes")}</span><span class="num">${duracao(j.segundos)}</span><button type="button" class="tira" data-esquece="${id}" aria-label="Tirar ${esc(g.nome)} do histórico">${icone("fecha")}</button></li>`;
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
    <section class="bloco"><header><div><h2>Conquistas</h2></div></header><ul class="conquistas">${lista.map((c) => conquista(c, p)).join("")}</ul></section>
    <section class="bloco"><header><div><h2>Histórico</h2></div>${ids.length ? '<button type="button" class="mais" data-esquece="">Limpar tudo</button>' : ""}</header>${ids.length ? `<ol class="historico">${ids.map((id) => linhaHistorico(id, p.jogos[id])).join("")}</ol>` : vazio("Nenhum jogo por aqui ainda", "Cada jogo que você abrir aparece nesta lista, com o tempo e a data.", '<a class="botao forte" href="#/jogos">Escolher um jogo</a>')}</section>
    <section class="bloco aparelho"><header><div><h2>Seu perfil mora neste aparelho</h2><p>O site não tem cadastro. Para continuar em outro celular ou computador, baixe o arquivo aqui e abra lá.</p></div></header>
      <div class="botoes"><button type="button" class="botao" data-leva>${icone("baixa")}Baixar meu perfil</button><button type="button" class="botao" data-traz>${icone("sobe")}Abrir um perfil</button><input type="file" accept=".json,application/json" hidden></div></section>`;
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
