"use strict";
// Dados e regras reaproveitados do jogo original. Apenas o servidor aplica efeitos.
const aleatorio = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const chance = (pct) => Math.random() * 100 < pct;
const limitar = (v) => Math.max(0, Math.min(100, Math.round(v)));
const escolher = (lista) => lista[Math.floor(Math.random() * lista.length)];
const moeda = (v) =>
  (v < 0 ? "-R$ " : "R$ ") + Math.abs(Math.round(v)).toLocaleString("pt-BR");
const escapar = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- Dados fixos ---------- */
const AVATARES = ["🙂", "😎", "🤠", "🦸", "🧑‍🚀", "👩‍🎤", "🧔", "👩🏽", "🧑🏿", "👱‍♀️", "🦊", "🐼"];
const NOMES = [
  "Roberto", "Pedro", "Ana", "Maria", "João", "Lucas", "Beatriz", "Gabriel",
  "Larissa", "Rafael", "Juliana", "Bruno", "Camila", "Diego", "Fernanda",
  "Thiago", "Amanda", "Vinícius", "Patrícia", "André", "Mariana", "Felipe",
  "Renata", "Gustavo", "Carolina", "Rodrigo", "Aline", "Marcos", "Tatiane",
  "Leandro", "Vanessa", "Caio", "Bianca", "Daniel", "Priscila", "Eduardo",
  "Natália", "Henrique", "Débora", "Fábio",
];
// Nomes de família coerentes com os papéis narrados no diário.
const NOMES_PAI = ["Roberto","Pedro","João","Lucas","Gabriel","Rafael","Bruno","Diego","Thiago","Vinícius","André","Felipe","Gustavo","Rodrigo","Marcos","Leandro","Caio","Daniel","Eduardo","Henrique","Fábio"];
const NOMES_MAE = ["Ana","Maria","Beatriz","Larissa","Juliana","Camila","Fernanda","Amanda","Patrícia","Mariana","Renata","Carolina","Aline","Tatiane","Vanessa","Bianca","Priscila","Natália","Débora"];
const SOBRENOMES = ["Silva", "Santos", "Oliveira", "Souza", "Costa", "Pereira", "Almeida", "Ferreira", "Rodrigues", "Gomes"];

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

/* O que a pessoa está fazendo, conforme a fase (painel de participantes) */
const ATIVIDADES_POR_FASE = {
  bebe: ["dormindo no berço", "aprendendo a engatinhar", "chorando por mamadeira", "dando os primeiros passinhos"],
  crianca: ["brincando no quintal", "desenhando na parede", "correndo atrás de pipa", "assistindo desenho"],
  escola: ["estudando para a prova", "jogando bola no recreio", "fazendo lição de casa", "colecionando figurinhas"],
  adolescente: ["no celular com os amigos", "treinando para o vestibular", "jogando videogame", "sonhando com o futuro"],
  adulto: ["trabalhando", "cuidando das contas", "planejando o futuro", "aproveitando o fim de semana"],
  idoso: ["contando histórias", "cuidando das plantas", "jogando dominó na praça", "aproveitando a aposentadoria"],
};
function atividadeAleatoria(p) {
  if (p.atividadeFixa) return p.atividadeFixa;
  const chave =
    p.idade < 2 ? "bebe" : p.idade < 6 ? "crianca" : p.idade < 12 ? "escola"
    : p.idade < 18 ? "adolescente" : p.idade < 60 ? "adulto" : "idoso";
  return escolher(ATIVIDADES_POR_FASE[chave]);
}


let proximoId = 1;
function novoJogador(nome, avatar, humano = false) {
  const pai = `${escolher(NOMES_PAI)} ${escolher(SOBRENOMES)}`;
  const mae = `${escolher(NOMES_MAE)} ${escolher(SOBRENOMES)}`;
  return {
    id: proximoId++,
    nome,
    avatar,
    humano,
    idade: 0,                       // todo mundo nasce bebê
    dinheiro: 0,                    // e sem um real no bolso
    felicidade: aleatorio(45, 85),
    saude: aleatorio(70, 100),
    inteligencia: aleatorio(25, 85),
    aparencia: aleatorio(25, 95),
    profissao: "Bebê",
    caminho: null,                  // decidido na vida, não no começo
    salario: 0,
    estudando: false,
    moraFora: false,
    presoAte: 0,
    pai, mae,
    atividade: "dormindo no berço",
    atividadeFixa: null,
    bens: [],
    pronto: humano ? false : chance(70),
  };
}


function resumo(p) {
  return Math.round((p.felicidade + p.saude + p.inteligencia + p.aparencia) / 4);
}


function definirEmprego(eu, tipo) {
  // O emprego depende da inteligência construída estudando
  const opcoes = eu.inteligencia >= 75
    ? [["Desenvolvedor de software", 140000], ["Engenheiro", 165000], ["Dentista", 155000], ["Pesquisador", 125000], ["Médico", 220000], ["Advogado", 180000]]
    : eu.inteligencia >= 55
      ? [["Analista", 75000], ["Professor", 55000], ["Designer", 62000], ["Contador", 80000], ["Técnico", 65000]]
      : [["Vendedor", 38000], ["Entregador", 34000], ["Atendente", 30000]];
  const [cargo, salario] = escolher(opcoes);
  eu.caminho = tipo;
  eu.profissao = cargo;
  eu.salario = salario;
  eu.atividadeFixa = `trabalhando como ${cargo.toLowerCase()}`;
  return `Você conseguiu um emprego de ${cargo}, ganhando ${moeda(salario)} por ano!`;
}


const EVENTOS = {
  bebe: ["Você aprendeu a falar suas primeiras palavras.", "Você deu os primeiros passinhos e caiu de bunda.", "Você fez a família inteira rir com suas caretas."],
  crianca: ["Você perdeu um dente de leite.", "Você fez um desenho que foi parar na geladeira.", "Você aprendeu a andar de bicicleta sem rodinhas."],
  escola: ["Você tirou uma nota ótima em matemática.", "Você fez um novo melhor amigo na escola.", "Você foi escolhido para o time da escola.", "Você esqueceu a lição e levou bronca."],
  adolescente: ["Você teve sua primeira paixonite.", "Você passou o ano grudado no celular.", "Você brigou com um amigo e depois fez as pazes.", "Você começou a sonhar com o que quer ser."],
  adulto: ["Foi um ano tranquilo, sem grandes dramas.", "Você fez uma viagem inesquecível.", "Você reencontrou velhos amigos da sociedade.", "Você teve uma ideia que pode mudar tudo."],
  idoso: ["Você contou histórias para os netos da vizinhança.", "Você cuidou do jardim e tomou sol.", "Você ganhou no dominó na praça."],
};


const ACOES = [
  {id:"amizade",emoji:"🫶",nome:"Fazer amizade",idadeMin:6,desc:"Fortalecer o vínculo com a pessoa",risco:"Sem custo"},
  {id:"namorar",emoji:"💌",nome:"Pedir namoro",idadeMin:16,desc:"Enviar um pedido de namoro",risco:"Precisa aceitar"},
  {id:"terminar",emoji:"💬",nome:"Terminar namoro",idadeMin:16,desc:"Encerrar o vínculo romântico",risco:"Afeta felicidade"},
  {id:"casar",emoji:"💒",nome:"Pedir em casamento",idadeMin:18,desc:"Casar com quem você namora na sociedade",risco:"Precisa aceitar"},
  {id:"filho",emoji:"👶",nome:"Ter um filho juntos",idadeMin:18,desc:"A criança entra nas duas famílias",risco:"Precisa aceitar"},
  {id:"pegadinha",emoji:"🤡",nome:"Fazer pegadinha",idadeMin:6,desc:"Pode render risada ou raiva",risco:"Depende do vínculo"},
  { id: "presentear", emoji: "🎁", nome: "Presentear", idadeMin: 8, desc: "Dar R$ 500 e fazer amizade", risco: "Sem risco" },
  { id: "desafiar", emoji: "⚔️", nome: "Desafiar", idadeMin: 8, desc: "Disputa valendo R$ 1.000 e moral", risco: "Risco médio" },
  { id: "denunciar", emoji: "📣", nome: "Denunciar", idadeMin: 10, desc: "Chamar a polícia para a pessoa", risco: "Pode dar treta" },
  { id: "emprestar", emoji: "🤝", nome: "Pedir empréstimo", idadeMin: 16, desc: "Pedir R$ 5.000 emprestado", risco: "Depende da amizade" },
  { id: "investir", emoji: "📈", nome: "Investir junto", idadeMin: 18, desc: "Investir R$ 10.000 num negócio", risco: "Pode lucrar ou perder" },
  { id: "contratar", emoji: "🧑‍💼", nome: "Contratar", idadeMin: 18, desc: "Contratar para sua empresa (R$ 8.000)", risco: "Custo alto" },
  { id: "roubar", emoji: "🥷", nome: "Roubar", idadeMin: 16, desc: "Tentar levar o dinheiro da pessoa", risco: "Risco alto: prisão" },
];




module.exports={NOMES_PAI,NOMES_MAE,aleatorio,chance,limitar,escolher,moeda,escapar,AVATARES,NOMES,SOBRENOMES,faseDaVida,atividadeAleatoria,novoJogador,resumo,definirEmprego,EVENTOS,ACOES};
