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
  desenharFamilia();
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

/* ---------- Família, amor, amizades e bichos ---------- */
const barraVinculo = (n) => `<span class="vinculo" role="img" aria-label="Vínculo ${n} de 100"><i class="${n < 30 ? "baixo" : n < 55 ? "medio" : ""}" style="width:${n}%"></i></span>`;
const primeiroNome = (x) => (x.tipo === "pet" ? x.nome : x.nome.split(" ")[0]);
const anos = (n) => `${n} ${n === 1 ? "ano" : "anos"}`;
function desenharFamilia() {
  const eu = estado.eu, f = eu?.familia;
  if (!f) return;
  const cartao = (x) => `<button class="pessoa" data-pessoa="${x.id}"><span class="avatar">${VIDA.rosto(x)}</span>
    <span class="dados"><strong>${escapar(x.nome)}</strong><small>${VIDA.papel(x)} · ${anos(x.idade)}</small>${barraVinculo(x.vinculo)}</span></button>`;
  const grupo = (titulo, tipos, vazio = "") => {
    const l = VIDA.vivos(eu, ...tipos);
    return l.length || vazio ? `<h3 class="grupo">${titulo}</h3>${l.length ? `<div class="pessoas">${l.map(cartao).join("")}</div>` : `<p class="vazio">${vazio}</p>`}` : "";
  };
  const amor = estado.jogadores.find((j) => j.id === eu.namoro);
  const lembrancas = f.filter((x) => !x.vivo);
  $("#tela-familia").innerHTML = `<h2 class="titulo-tela">Minha gente</h2>
    ${amor ? `<h3 class="grupo">Amor</h3><div class="pessoas"><button class="pessoa" data-jogador="${amor.id}"><span class="avatar">${amor.avatar}</span><span class="dados"><strong>${escapar(amor.nome)}</strong><small>${eu.casadoCom === amor.id ? "Casamento" : "Namoro"} · joga com você</small>${barraVinculo(eu.relacoes?.[amor.id] ?? 50)}</span></button></div>` : grupo("Amor", ["parceiro"])}
    ${grupo("Filhos", ["filho"])}
    ${grupo("Família", ["mae", "pai", "irmao", "avo"], "Sua família agora mora nas lembranças.")}
    ${grupo("Bichos", ["pet"], "Nenhum bicho em casa ainda.")}
    <button class="btn-secundario" data-pets>🐾 Adotar um bicho</button>
    ${grupo("Amigos", ["amigo"], "Faça amigos na escola, na rua e nas escolhas do ano.")}
    ${lembrancas.length ? `<h3 class="grupo">Lembranças</h3><p class="vazio">${lembrancas.map((x) => `${VIDA.rosto(x)} ${escapar(primeiroNome(x))} (${VIDA.papel(x).toLowerCase()}, ${anos(x.idade)})`).join("<br>")}</p>` : ""}`;
}
const JEITOS = { calmo: "Tem calma para tudo", brincalhao: "Leva tudo na brincadeira", exigente: "Cobra bastante", generoso: "Tem a mão aberta", sensivel: "Sente tudo em dobro" };
const travado = (eu) => (eu.morto ? "Sua história terminou" : eu.anoPronto ? "Aguardando o próximo ano" : null);
function abrirPessoa(id) {
  const eu = estado.eu, x = eu.familia.find((x) => x.id === id);
  if (!x) return fecharFolha();
  const pet = x.tipo === "pet";
  const extra = pet ? `Saúde ${x.saude}/100${x.truques ? ` · ${x.truques} ${x.truques === 1 ? "truque" : "truques"}` : ""}` : `${JEITOS[x.jeito]}${x.netos ? ` · ${x.netos} ${x.netos === 1 ? "criança" : "crianças"} em casa` : ""}`;
  mostrarFolha(`<div class="perfil"><span class="avatar">${VIDA.rosto(x)}</span><div><h2>${escapar(x.nome)}</h2><small>${VIDA.papel(x)} · ${anos(x.idade)}<br>${extra}</small></div></div>
    <div class="perfil-vinculo"><span>Vínculo</span>${barraVinculo(x.vinculo)}<strong>${x.vinculo}</strong></div>
    <div class="linhas">${VIDA.ACOES_PESSOA.filter((a) => VIDA.servePessoa(eu, x, a)).map((a) => {
      const m = travado(eu) || VIDA.motivoPessoa(eu, x, a);
      return linhaAcao(a, m, a.id === "nome" ? `data-renomear="${x.id}"` : `data-familia="${a.id}" data-alvo="${x.id}"`);
    }).join("")}</div>
    <button class="btn-secundario" data-fechar>Fechar</button>`);
}
function linhaAcao(a, motivo, dados) {
  const desc = motivo || (a.custo ? `${a.desc ? a.desc + " · " : ""}${moeda(a.custo)}${a.pais && VIDA.temPais(estado.eu) ? " (a família paga)" : ""}` : a.desc || "");
  return `<button class="linha-acao" ${dados} ${motivo ? "disabled" : ""}><span class="emoji">${a.emoji}</span><span><strong>${a.nome}</strong>${desc ? `<small>${desc}</small>` : ""}</span></button>`;
}
function abrirRenomear(id) {
  const x = estado.eu.familia.find((x) => x.id === id);
  mostrarFolha(`<h2>🏷️ Trocar o nome</h2><label class="campo"><span>Novo nome</span><input id="novo-nome" maxlength="18" value="${escapar(primeiroNome(x))}"></label>
    <button class="btn-principal" data-salvar-nome="${id}">Salvar</button><button class="btn-secundario espaco" data-pessoa="${id}">Voltar</button>`);
}
function abrirPets() {
  const eu = estado.eu, a = VIDA.ATIVIDADES.find((a) => a.id === "adotar-pet"), comPais = VIDA.temPais(eu);
  const geral = travado(eu) || VIDA.motivoAtividade(eu, a) || (VIDA.vivos(eu, "pet").length >= 5 ? "A casa está cheia de bichos" : null);
  mostrarFolha(`<h2>🐾 Adotar um bicho</h2><p class="descricao">${comPais ? "Quem decide é a sua família. Um bom vínculo ajuda no sim." : "Você paga a adoção e cuida dele pela vida toda."} Um pedido por ano.</p>
    <label class="campo"><span>Nome (opcional)</span><input id="nome-pet" maxlength="18" placeholder="Paçoca, Thor, Luna…"></label>
    <div class="linhas">${VIDA.ESPECIES.map((e) => linhaAcao({ ...e, desc: comPais ? "Pedir à família" : moeda(e.preco) }, geral || (eu.idade < (e.min || 0) ? `Só com ${e.min}+ anos` : !comPais && eu.dinheiro < e.preco ? `Custa ${moeda(e.preco)}` : null), `data-adotar="${e.id}"`)).join("")}</div>
    <button class="btn-secundario" data-fechar>Fechar</button>`);
}

/* ---------- Atividades, trabalho e bens ---------- */
estado.categoria = "lazer";
function desenharBens(eu) {
  return `<p class="vazio">Saldo: <strong>${moeda(eu.dinheiro)}</strong></p>` + VIDA.LOJA.map((i) => {
    const tem = eu.bens.includes(i.nome), m = travado(eu) || VIDA.motivoCompra(eu, i);
    return tem
      ? `<div class="linha-acao tem"><span class="emoji">${i.emoji}</span><span><strong>${i.nome}</strong><small>É seu</small></span><button class="btn-mini" data-vender="${i.nome}" ${travado(eu) ? "disabled" : ""}>Vender</button></div>`
      : linhaAcao({ ...i, desc: moeda(i.preco) }, m && `${moeda(i.preco)} · ${m}`, `data-comprar="${i.id}"`);
  }).join("");
}
function desenharAtividades() {
  const eu = estado.eu;
  if (!eu?.familia) return;
  const cat = estado.categoria, tela = $("#tela-atividades"), rolagem = tela.querySelector(".chips")?.scrollLeft || 0;
  const status = cat === "estudo" && eu.idade >= 6 && eu.idade < 18 ? `Notas: ${(eu.notas / 10).toFixed(1).replace(".", ",")}${eu.clube ? ` · Clube: ${eu.clube}` : ""}`
    : cat === "estudo" && eu.diplomas.length ? `Diplomas: ${eu.diplomas.map((d) => VIDA.CURSOS.find((c) => c.id === d).nome).join(", ")}`
    : cat === "trabalho" && eu.salario ? `${escapar(eu.profissao)} · ${moeda(eu.salario)} por ano${eu.caminho === "trabalho" ? ` · Desempenho ${eu.desempenho}/100` : ""}`
    : cat === "saude" && eu.problemas.length ? `Incomodando: ${eu.problemas.join(" e ")}` : "";
  tela.innerHTML = `<h2 class="titulo-tela">O que fazer este ano</h2>
    <div class="chips">${VIDA.CATEGORIAS.map(([id, nome]) => `<button class="chip ${id === cat ? "ativo" : ""}" data-categoria="${id}">${nome}</button>`).join("")}</div>
    ${status ? `<p class="status-ano">${status}</p>` : ""}
    <div class="linhas">${cat === "bens" ? desenharBens(eu) : VIDA.ATIVIDADES.filter((a) => a.cat === cat).map((a) => linhaAcao(a, travado(eu) || VIDA.motivoAtividade(eu, a), a.tela ? `data-${a.tela}` : `data-atividade="${a.id}"`)).join("")}</div>`;
  const chips = tela.querySelector(".chips"), ativo = chips.querySelector(".ativo");
  chips.scrollLeft = rolagem;
  if (ativo.offsetLeft < chips.scrollLeft || ativo.offsetLeft + ativo.offsetWidth > chips.scrollLeft + chips.clientWidth) chips.scrollLeft = ativo.offsetLeft - 20;
}
function abrirVagas() {
  const eu = estado.eu;
  const lista = eu.vagas.map((id) => VIDA.EMPREGOS.find((v) => v.id === id)).sort((a, b) => b.salario - a.salario);
  mostrarFolha(`<h2>🗞️ Vagas do ano</h2><p class="descricao">Sua inteligência: ${eu.inteligencia}. Estudar abre vagas melhores.</p>
    <div class="linhas">${lista.map((v) => {
      const m = travado(eu) || (eu.caminho === "trabalho" && eu.cargo === v.nome ? "É o seu emprego atual" : VIDA.motivoVaga(eu, v));
      return linhaAcao({ emoji: "💼", nome: v.nome, desc: `${moeda(v.salario)} por ano` }, m && `${moeda(v.salario)} · ${m}`, `data-vaga="${v.id}"`);
    }).join("")}</div><button class="btn-secundario" data-fechar>Fechar</button>`);
}

/* Resultado de cada escolha, com o que mudou */
function mostrarResultado(r, voltarPara) {
  const chips = r.efeitos.map(([n, v]) => `<span class="efeito ${v < 0 ? "menos" : ""}">${escapar(n)} ${v > 0 ? "+" : "−"}${n === "Dinheiro" ? moeda(Math.abs(v)) : Math.abs(v)}</span>`).join("");
  mostrarFolha(`<div class="resultado"><h2>${escapar(r.titulo)}</h2><p>${escapar(r.texto)}</p>${chips ? `<div class="efeitos">${chips}</div>` : ""}</div>
    <button class="btn-principal" ${voltarPara ? `data-pessoa="${voltarPara}"` : "data-fechar"}>Continuar</button>`);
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
    <h2>${escapar(decisao.titulo)}</h2>
    <p class="descricao escolha">${escapar(decisao.texto)}</p>
    <div class="linhas">
      ${decisao.opcoes.map((o, i) => `<button class="acao" data-escolha="${i}" ${o.trava ? "disabled" : ""}><strong>${escapar(o.rotulo)}</strong>${o.nota ? `<small>${escapar(o.nota)}${o.trava ? " · sem saldo" : ""}</small>` : ""}</button>`).join("")}
    </div>`);
}

/* ---------- Ações entre jogadores ---------- */
/* idadeMin: interações ganham força na vida adulta */
const ACOES = [
  {id:"amizade",emoji:"🫶",nome:"Fazer amizade",idadeMin:6,desc:"Fortalecer o vínculo",risco:"Sem custo"},
  {id:"namorar",emoji:"💌",nome:"Pedir namoro",idadeMin:16,desc:"Enviar pedido de namoro",risco:"Precisa aceitar"},
  {id:"terminar",emoji:"💬",nome:"Terminar namoro",idadeMin:16,desc:"Encerrar vínculo romântico",risco:"Afeta felicidade"},
  {id:"casar",emoji:"💒",nome:"Pedir em casamento",idadeMin:18,desc:"Casar com quem você namora",risco:"Precisa aceitar"},
  {id:"filho",emoji:"👶",nome:"Ter um filho juntos",idadeMin:18,desc:"A criança entra nas duas famílias",risco:"Precisa aceitar"},
  {id:"pegadinha",emoji:"🤡",nome:"Fazer pegadinha",idadeMin:6,desc:"Pode render risada ou raiva",risco:"Depende do vínculo"},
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
    Poupança: <strong>${moeda(j.dinheiro)}</strong> · Resumo da vida: ${resumo(j)} ${c.emoji} (${c.rotulo})<br>Vínculo com você: ${estado.eu.relacoes?.[j.id]??50}/100 ${estado.eu.namoro===j.id?estado.eu.casadoCom===j.id?"· 💒 Casamento":"· 💌 Namorando":""}</p>
    <div class="grade-acoes">
      ${ACOES.map((a) => {
        const liberadaEm = estado.recargas[`${a.id}:${j.id}`] || 0;
        const bloqueada = (a.id==="terminar"&&estado.eu.namoro!==j.id) || (["casar","filho"].includes(a.id)&&estado.eu.namoro!==j.id) || (a.id==="casar"&&!!estado.eu.casadoCom) || (a.id==="namorar"&&(!!estado.eu.namoro||!!VIDA.parceiro(estado.eu))) || j.morto || j.retirado || estado.eu.morto || estado.eu.anoPronto || estado.eu.idade < a.idadeMin || estado.eu.idade < liberadaEm;
        const motivo = ["terminar","casar","filho"].includes(a.id)&&estado.eu.namoro!==j.id ? "Vocês não estão namorando" : estado.eu.idade < a.idadeMin ? `Só com ${a.idadeMin}+ anos` : estado.eu.idade < liberadaEm ? `De novo aos ${liberadaEm} anos` : `${a.desc} · ${a.risco}`;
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

