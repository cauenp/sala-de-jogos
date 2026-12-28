/* ============================================================
   Vida em Sociedade — lógica do jogo (JavaScript puro, sem build)

   Regra de ouro do Cauê: ninguém escolhe o que vai ser no começo.
   Todo jogador nasce bebê (idade 0) e a vida acontece ano a ano
   pelo botão +Idade: infância, escola, adolescência, faculdade
   ou não, morar fora, primeiros empregos e a carreira que nasce
   das decisões (estudar, trabalhar, empreender, crime...).
   Todos na sociedade envelhecem juntos.
   ============================================================ */

"use strict";

/* ---------- Utilidades ---------- */
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];
const moeda = (v) =>
  (v < 0 ? "-R$ " : "R$ ") + Math.abs(Math.round(v)).toLocaleString("pt-BR");
const escapar = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- Dados fixos ---------- */
const AVATARES = ["🙂", "😎", "🤠", "🦸", "🧑‍🚀", "👩‍🎤", "🧔", "👩🏽", "🧑🏿", "👱‍♀️", "🦊", "🐼"];
/* Fases da vida conforme a idade */
function faseDaVida(idade) {
  if (idade < 2) return "Bebê";
  if (idade < 6) return "Criança";
  if (idade < 12) return "Criança na escola";
  if (idade < 18) return "Adolescente";
  if (idade < 30) return "Jovem adulto";
  if (idade < 60) return "Adulto";
  return "Idoso";
}

/* ---------- Estado do jogo ---------- */
const estado = {
  comecou: false,
  codigoSala: "",
  avatarEscolhido: AVATARES[0],
  eu: null,               // o jogador humano
  jogadores: [],          // todos na sociedade (inclui você)
  feed: [],               // acontecimentos da sociedade
  busca: "",
  ordenacao: "riqueza",
  abaPainel: "participantes",
  mostrarQuantos: 40,
  filtro: "todos",     // paginação da lista (escala para 200+)
  recargas: {},           // cooldown das ações: "acao:id" -> idade em que libera
  atividadesFeitasNoAno: new Set(),
  escolhaPendente: null,
  morto: false,
};

/* Carinha de resumo: média dos 4 atributos */
function resumo(p) {
  return Math.round((p.felicidade + p.saude + p.inteligencia + p.aparencia) / 4);
}
function carinha(p) {
  const m = resumo(p);
  if (m >= 65) return { emoji: "😊", classe: "feliz", rotulo: "vida boa" };
  if (m >= 40) return { emoji: "😐", classe: "seria", rotulo: "vida mediana" };
  return { emoji: "😢", classe: "triste", rotulo: "vida difícil" };
}
function selo(p) {
  if (p.retirado) return '<span class="selo">Saiu</span>';
  if (p.morto) return '<span class="selo">Memória</span>';
  if (p.idade >= 18 && p.dinheiro >= 1000000) return '<span class="selo">💰 Milionário</span>';
  if (p.presoAte > p.idade) return '<span class="selo perigo">🚔 Preso</span>';
  if (p.caminho === "crime" && p.idade >= 18) return '<span class="selo perigo">Procurado</span>';
  if (p.idade >= 18 && p.dinheiro < -5000) return '<span class="selo perigo">Falido</span>';
  return "";
}

/* ---------- Desenhar a tela ---------- */
function atualizarTudo() {
  const eu = estado.eu;
  if (!eu) return;
  $("#meu-avatar").textContent = eu.avatar;
  $("#meu-nome").textContent = eu.nome;
  $("#minha-profissao").textContent = `${eu.profissao} · ${eu.idade} ${eu.idade === 1 ? "ano" : "anos"}`;
  $("#meu-saldo").textContent = moeda(eu.dinheiro);
  $("#nav-fase").textContent = faseDaVida(eu.idade).split(" ")[0];

  const atributos = [
    ["Felicidade", eu.felicidade],
    ["Saúde", eu.saude],
    ["Inteligência", eu.inteligencia],
    ["Aparência", eu.aparencia],
  ];
  $("#atributos").innerHTML = atributos
    .map(([rotulo, valor]) => {
      const classe = valor < 35 ? "baixo" : valor < 55 ? "medio" : "";
      return `<div class="atributo"><label>${rotulo}</label>
        <div class="trilho"><div class="preenchimento ${classe}" style="width:${valor}%">${valor}%</div></div></div>`;
    })
    .join("");

  desenharPaineis();
  desenharBens();
  desenharAtividades();
}

function jogadoresFiltrados() {
  let lista = estado.jogadores.filter((j) =>
    j.nome.toLowerCase().includes(estado.busca.toLowerCase()) && (estado.filtro === "todos" || (estado.filtro === "humanos" ? j.humano : !j.humano))
  );
  if (estado.ordenacao === "riqueza") lista.sort((a, b) => b.dinheiro - a.dinheiro);
  if (estado.ordenacao === "resumo") lista.sort((a, b) => resumo(b) - resumo(a));
  if (estado.ordenacao === "nome") lista.sort((a, b) => a.nome.localeCompare(b.nome));
  return lista;
}

function cartaoJogador(j) {
  const c = carinha(j);
  return `<button class="cartao-jogador" data-jogador="${j.id}" title="Resumo ${resumo(j)} — ${c.rotulo}">
    <span class="avatar">${j.avatar}</span>
    <span class="dados">
      <span class="linha1"><span class="nome">${escapar(j.nome)}${j.id === estado.eu?.id ? " (você)" : j.humano ? " · pessoa" : " · robô"}</span>${selo(j)}</span>
      <span class="atividade">${escapar(j.profissao)} · ${j.idade} ${j.idade===1?"ano":"anos"}<br>${escapar(j.nome.split(" ")[0])} está ${escapar(j.atividade)}</span>
    </span>
    <span class="dinheiro">${moeda(j.dinheiro)}</span>
    <span class="carinha ${c.classe}" aria-label="${c.rotulo}">${c.emoji}</span>
  </button>`;
}

function listaJogadoresHTML() {
  const lista = jogadoresFiltrados();
  const visiveis = lista.slice(0, estado.mostrarQuantos);
  return (
    visiveis.map(cartaoJogador).join("") +
    (lista.length > visiveis.length
      ? `<button class="btn-secundario" data-acao="mostrar-mais">Mostrar mais (${lista.length - visiveis.length} restantes)</button>`
      : "") +
    (lista.length === 0 ? "<p>Ninguém encontrado com esse nome.</p>" : "")
  );
}

function feedHTML() {
  if (!estado.feed.length) return "<p>Ainda nada aconteceu na sociedade.</p>";
  return estado.feed
    .slice(0, 80)
    .map((f) => `<div class="feed-item ${f.comigo ? "comigo" : ""}">${escapar(f.texto)}<small>quando você tinha ${f.ano} anos</small></div>`)
    .join("");
}

function painelHTML() {
  const total = estado.jogadores.length;
  return `
    <div class="painel-cabecalho">
      <h2>👥 Sociedade</h2><span>${total} ${total===1?"participante":"participantes"} · sala ${estado.codigoSala}</span>
    </div>
    <div class="abas">
      <button class="aba ${estado.abaPainel === "participantes" ? "ativa" : ""}" data-aba="participantes">Participantes</button>
      <button class="aba ${estado.abaPainel === "feed" ? "ativa" : ""}" data-aba="feed">Acontecimentos</button>
    </div>
    ${estado.abaPainel === "participantes"
      ? `<div class="ferramentas">
           <input class="busca-jogador" type="search" placeholder="Buscar jogador…" value="${escapar(estado.busca)}">
           <select class="ordenar-jogador" aria-label="Ordenar">
             <option value="riqueza" ${estado.ordenacao === "riqueza" ? "selected" : ""}>Mais ricos</option>
             <option value="resumo" ${estado.ordenacao === "resumo" ? "selected" : ""}>Melhor vida</option>
             <option value="nome" ${estado.ordenacao === "nome" ? "selected" : ""}>Nome</option>
           </select><select class="filtrar-jogador" aria-label="Tipo de jogador"><option value="todos" ${estado.filtro==="todos"?"selected":""}>Todos</option><option value="humanos" ${estado.filtro==="humanos"?"selected":""}>Pessoas</option><option value="robos" ${estado.filtro==="robos"?"selected":""}>Robôs</option>
           </select>
         </div>
         <div class="lista-jogadores">${listaJogadoresHTML()}</div>`
      : `<div class="lista-feed">${feedHTML()}</div>`}`;
}

function desenharPaineis() {
  // O mesmo painel aparece na lateral (PC) e na tela Sociedade (celular)
  $("#painel-lateral").innerHTML = painelHTML();
  $("#tela-sociedade").innerHTML = painelHTML();
}
function atualizarListas() {
  $$(".lista-jogadores").forEach((el) => (el.innerHTML = listaJogadoresHTML()));
}

/* ---------- Bens ---------- */
const LOJA = [
  { id: "bike", emoji: "🚲", nome: "Bicicleta", preco: 800, idadeMin: 10, felicidade: 6 },
  { id: "celular", emoji: "📱", nome: "Celular novo", preco: 2500, idadeMin: 12, felicidade: 8 },
  { id: "pc", emoji: "💻", nome: "Computador gamer", preco: 6000, idadeMin: 14, felicidade: 10, inteligencia: 4 },
  { id: "moto", emoji: "🏍️", nome: "Moto", preco: 18000, idadeMin: 18, felicidade: 12 },
  { id: "carro", emoji: "🚗", nome: "Carro", preco: 65000, idadeMin: 18, felicidade: 14 },
  { id: "casa", emoji: "🏡", nome: "Casa própria", preco: 450000, idadeMin: 18, felicidade: 20 },
  { id: "mansao", emoji: "🏰", nome: "Mansão", preco: 5000000, idadeMin: 18, felicidade: 25 },
];
function desenharBens() {
  const eu = estado.eu;
  if (!eu) return;
  $("#tela-bens").innerHTML =
    `<h2 class="titulo-tela">🏠 Meus bens</h2>
     <p style="margin-bottom:12px">Saldo: <strong>${moeda(eu.dinheiro)}</strong> · ${eu.bens.length ? "Você tem: " + eu.bens.map(escapar).join(", ") : "Você ainda não tem nada."}</p>
     <div class="grade-simples">` +
    LOJA.map((item) => {
      const jaTem = eu.bens.includes(item.nome);
      const pode = !eu.anoPronto && !eu.morto && !jaTem && eu.idade >= item.idadeMin && eu.dinheiro >= item.preco;
      const motivo = jaTem ? "Você já tem" : eu.idade < item.idadeMin ? `Só com ${item.idadeMin}+ anos` : eu.dinheiro < item.preco ? "Sem dinheiro" : "Comprar";
      return `<div class="cartao-simples"><span class="emoji">${item.emoji}</span><strong>${item.nome}</strong>
        <small>${moeda(item.preco)} · +${item.felicidade} felicidade</small>
        <button class="btn-mini" data-comprar="${item.id}" ${pode ? "" : "disabled"}>${motivo}</button></div>`;
    }).join("") +
    "</div>";
}

/* ---------- Atividades (decisões que constroem a vida) ---------- */
const ATIVIDADES = [
  { id: "estudar", emoji: "📚", nome: "Estudar sério", idadeMin: 6, desc: "+Inteligência, abre portas no futuro" },
  { id: "exercicio", emoji: "🏃", nome: "Fazer exercício", idadeMin: 6, desc: "+Saúde e +Aparência" },
  { id: "amigos", emoji: "🎉", nome: "Sair com amigos", idadeMin: 8, desc: "+Felicidade" },
  { id: "bico", emoji: "🧹", nome: "Fazer um bico", idadeMin: 14, desc: "Ganhar um dinheirinho" },
  { id: "emprego", emoji: "💼", nome: "Procurar emprego", idadeMin: 16, desc: "Trabalho honesto, salário todo ano" },
  { id: "faculdade", emoji: "🎓", nome: "Entrar na faculdade", idadeMin: 17, desc: "4 anos estudando para uma profissão top" },
  { id: "empreender", emoji: "🚀", nome: "Abrir uma empresa", idadeMin: 18, desc: "Risco alto, pode virar multimilionário" },
  { id: "crime", emoji: "🥷", nome: "Entrar para o crime", idadeMin: 16, desc: "Dinheiro rápido, risco de prisão" },
  { id: "morar-fora", emoji: "🧳", nome: "Morar fora / sair de casa", idadeMin: 18, desc: "Independência, mas paga aluguel" },
];
function desenharAtividades() {
  const eu = estado.eu;
  if (!eu) return;
  $("#tela-atividades").innerHTML =
    `<h2 class="titulo-tela">••• Atividades</h2>
     <p style="margin-bottom:12px">Suas decisões constroem sua vida. Cada atividade pode ser feita 1 vez por ano.</p>
     <div class="grade-simples">` +
    ATIVIDADES.map((a) => {
      const feita = estado.atividadesFeitasNoAno.has(a.id);
      const pode = !eu.anoPronto && !eu.morto && eu.idade >= a.idadeMin && !feita;
      const motivo = feita ? "Feito este ano ✓" : eu.idade < a.idadeMin ? `Só com ${a.idadeMin}+ anos` : "Fazer";
      return `<div class="cartao-simples"><span class="emoji">${a.emoji}</span><strong>${a.nome}</strong>
        <small>${a.desc}</small>
        <button class="btn-mini" data-atividade="${a.id}" ${pode ? "" : "disabled"}>${motivo}</button></div>`;
    }).join("") +
    "</div>";
}

/* ---------- Folha inferior (escolhas e ações) ---------- */
function mostrarFolha(html) {
  $("#folha").innerHTML = html;
  $("#overlay-folha").classList.remove("escondida");
}
function fecharFolha() { $("#overlay-folha").classList.add("escondida"); }

function mostrarEscolha(decisao) {
  estado.escolhaPendente = decisao;
  mostrarFolha(`
    <h2>${decisao.titulo}</h2>
    <p class="descricao">${decisao.texto}</p>
    <div class="grade-acoes">
      ${decisao.opcoes.map((o, i) => `<button class="acao" data-escolha="${i}"><strong>${o.rotulo}</strong></button>`).join("")}
    </div>`);
}

/* ---------- Ações entre jogadores ---------- */
/* idadeMin: interações ganham força na vida adulta */
const ACOES = [
  {id:"amizade",emoji:"🫶",nome:"Fazer amizade",idadeMin:6,desc:"Fortalecer o vínculo",risco:"Sem custo"},
  {id:"namorar",emoji:"💌",nome:"Pedir namoro",idadeMin:16,desc:"Enviar pedido de namoro",risco:"Precisa aceitar"},
  {id:"terminar",emoji:"💬",nome:"Terminar namoro",idadeMin:16,desc:"Encerrar vínculo romântico",risco:"Afeta felicidade"},
  { id: "presentear", emoji: "🎁", nome: "Presentear", idadeMin: 8, desc: "Dar R$ 500 e fazer amizade", risco: "Sem risco" },
  { id: "desafiar", emoji: "⚔️", nome: "Desafiar", idadeMin: 8, desc: "Disputa valendo até R$ 1.000", risco: "Precisa aceitar" },
  { id: "denunciar", emoji: "📣", nome: "Denunciar", idadeMin: 10, desc: "Chamar a polícia para a pessoa", risco: "Pode dar treta" },
  { id: "emprestar", emoji: "🤝", nome: "Pedir empréstimo", idadeMin: 16, desc: "Pedir R$ 5.000, com pagamento automático nos próximos anos", risco: "Precisa aceitar" },
  { id: "investir", emoji: "📈", nome: "Investir junto", idadeMin: 18, desc: "Cada um investe R$ 10.000 com consentimento", risco: "Pode lucrar ou perder" },
  { id: "contratar", emoji: "🧑‍💼", nome: "Contratar", idadeMin: 18, desc: "Oferta de R$ 48.000 anuais + bônus de R$ 8.000", risco: "Precisa aceitar" },
  { id: "roubar", emoji: "🥷", nome: "Roubar", idadeMin: 16, desc: "Tentar levar o dinheiro da pessoa", risco: "Risco alto: prisão" },
];

function abrirJogador(id) {
  const j = estado.jogadores.find((x) => x.id === id);
  if (!j) return;
  const c = carinha(j);
  if (j.id === estado.eu?.id) {
    mostrarFolha(`<h2>${j.avatar} ${escapar(j.nome)} (você)</h2>
      <p class="descricao">${escapar(j.profissao)}, ${j.idade} ${j.idade===1?"ano":"anos"}. Poupança: <strong>${moeda(j.dinheiro)}</strong>.<br>
      Resumo da vida: ${resumo(j)} ${c.emoji} (${c.rotulo}) — Felicidade ${j.felicidade}, Saúde ${j.saude}, Inteligência ${j.inteligencia}, Aparência ${j.aparencia}.</p>
      <button class="btn-principal" data-fechar>Fechar</button>`);
    return;
  }
  mostrarFolha(`
    <h2>${j.avatar} ${escapar(j.nome)} ${selo(j)}</h2>
    <p class="descricao">${escapar(j.profissao)}, ${j.idade} ${j.idade===1?"ano":"anos"}. Está ${escapar(j.atividade)}.<br>
    Poupança: <strong>${moeda(j.dinheiro)}</strong> · Resumo da vida: ${resumo(j)} ${c.emoji} (${c.rotulo})<br>Vínculo com você: ${estado.eu.relacoes?.[j.id]??50}/100 ${estado.eu.namoro===j.id?"· 💌 Namorando":""}</p>
    <div class="grade-acoes">
      ${ACOES.map((a) => {
        const liberadaEm = estado.recargas[`${a.id}:${j.id}`] || 0;
        const bloqueada = (a.id==="terminar"&&estado.eu.namoro!==j.id) || (a.id==="namorar"&&!!estado.eu.namoro) || j.morto || j.retirado || estado.eu.morto || estado.eu.anoPronto || estado.eu.idade < a.idadeMin || estado.eu.idade < liberadaEm;
        const motivo = a.id==="terminar"&&estado.eu.namoro!==j.id ? "Vocês não estão namorando" : estado.eu.idade < a.idadeMin ? `Só com ${a.idadeMin}+ anos` : estado.eu.idade < liberadaEm ? `De novo aos ${liberadaEm} anos` : `${a.desc} · ${a.risco}`;
        return `<button class="acao" data-acao-jogador="${a.id}" data-alvo="${j.id}" ${bloqueada ? "disabled" : ""}>
          <strong>${a.emoji} ${a.nome}</strong><small>${motivo}</small></button>`;
      }).join("")}
    </div>
    <button class="btn-secundario" data-fechar>Voltar</button>`);
}

function confirmarAcao(acaoId, alvoId) {
  const acao = ACOES.find((a) => a.id === acaoId);
  const alvo = estado.jogadores.find((j) => j.id === alvoId);
  mostrarFolha(`
    <h2>${acao.emoji} ${acao.nome} ${escapar(alvo.nome)}?</h2>
    <p class="descricao">${acao.desc}.<br><strong>${acao.risco}.</strong> Tem certeza?</p>
    <button class="btn-principal" data-confirmar="${acao.id}" data-alvo="${alvo.id}">Confirmar</button>
    <button class="btn-secundario" style="margin-top:10px" data-voltar-jogador="${alvo.id}">Voltar</button>`);
}

/* ---------- Toast ---------- */
let toastTimer;
function mostrarToast(texto) {
  const toast = $("#toast");
  toast.textContent = texto;
  toast.classList.remove("escondida");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add("escondida"), 3400);
}

