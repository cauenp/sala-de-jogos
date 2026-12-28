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

const LOJA = [
  { id: "bike", emoji: "🚲", nome: "Bicicleta", preco: 800, idadeMin: 10, felicidade: 6 },
  { id: "celular", emoji: "📱", nome: "Celular novo", preco: 2500, idadeMin: 12, felicidade: 8 },
  { id: "pc", emoji: "💻", nome: "Computador gamer", preco: 6000, idadeMin: 14, felicidade: 10, inteligencia: 4 },
  { id: "moto", emoji: "🏍️", nome: "Moto", preco: 18000, idadeMin: 18, felicidade: 12 },
  { id: "carro", emoji: "🚗", nome: "Carro", preco: 65000, idadeMin: 18, felicidade: 14 },
  { id: "casa", emoji: "🏡", nome: "Casa própria", preco: 450000, idadeMin: 18, felicidade: 20 },
  { id: "mansao", emoji: "🏰", nome: "Mansão", preco: 5000000, idadeMin: 18, felicidade: 25 },
];

const ATIVIDADES = [
  { id: "estudar", emoji: "📚", nome: "Estudar sério", idadeMin: 6, desc: "+Inteligência, abre portas no futuro", efeito: (eu) => { eu.inteligencia = limitar(eu.inteligencia + aleatorio(3, 7)); eu.felicidade = limitar(eu.felicidade - 2); return "Você estudou sério esse ano. Sua cabeça agradece."; } },
  { id: "exercicio", emoji: "🏃", nome: "Fazer exercício", idadeMin: 6, desc: "+Saúde e +Aparência", efeito: (eu) => { eu.saude = limitar(eu.saude + aleatorio(3, 6)); eu.aparencia = limitar(eu.aparencia + aleatorio(1, 4)); return "Você se exercitou e se sentiu muito bem."; } },
  { id: "amigos", emoji: "🎉", nome: "Sair com amigos", idadeMin: 8, desc: "+Felicidade", efeito: (eu) => { eu.felicidade = limitar(eu.felicidade + aleatorio(4, 9)); return "Você curtiu com os amigos da sociedade."; } },
  { id: "bico", emoji: "🧹", nome: "Fazer um bico", idadeMin: 14, desc: "Ganhar um dinheirinho", efeito: (eu) => { const g = aleatorio(300, 2500); eu.dinheiro += g; return `Você fez uns bicos e ganhou ${moeda(g)}.`; } },
  { id: "emprego", emoji: "💼", nome: "Procurar emprego", idadeMin: 16, desc: "Trabalho honesto, salário todo ano", efeito: (eu) => definirEmprego(eu, "trabalho") },
  { id: "faculdade", emoji: "🎓", nome: "Entrar na faculdade", idadeMin: 17, desc: "4 anos estudando para uma profissão top", efeito: (eu) => { eu.caminho = "faculdade"; eu.estudando = true; eu.profissao = "Universitário"; eu.atividadeFixa = "estudando na faculdade"; return "Você entrou na faculdade! Formatura em 4 anos."; } },
  { id: "empreender", emoji: "🚀", nome: "Abrir uma empresa", idadeMin: 18, desc: "Risco alto, pode virar multimilionário", efeito: (eu) => { eu.caminho = "empresa"; eu.profissao = "Empresário"; eu.atividadeFixa = "abrindo uma empresa"; return "Você abriu sua empresa. Agora é fazer ela crescer!"; } },
  { id: "crime", emoji: "🥷", nome: "Entrar para o crime", idadeMin: 16, desc: "Dinheiro rápido, risco de prisão", efeito: (eu) => { eu.caminho = "crime"; eu.profissao = "Fora da lei"; eu.atividadeFixa = "planejando um golpe"; return "Você entrou para o crime. Que comece o jogo sujo…"; } },
  { id: "morar-fora", emoji: "🧳", nome: "Morar fora / sair de casa", idadeMin: 18, desc: "Independência, mas paga aluguel", efeito: (eu) => { eu.moraFora = true; eu.felicidade = limitar(eu.felicidade + 6); return "Você saiu da casa dos seus pais. Liberdade!"; } },
];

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
  { id: "presentear", emoji: "🎁", nome: "Presentear", idadeMin: 8, desc: "Dar R$ 500 e fazer amizade", risco: "Sem risco" },
  { id: "desafiar", emoji: "⚔️", nome: "Desafiar", idadeMin: 8, desc: "Disputa valendo R$ 1.000 e moral", risco: "Risco médio" },
  { id: "denunciar", emoji: "📣", nome: "Denunciar", idadeMin: 10, desc: "Chamar a polícia para a pessoa", risco: "Pode dar treta" },
  { id: "emprestar", emoji: "🤝", nome: "Pedir empréstimo", idadeMin: 16, desc: "Pedir R$ 5.000 emprestado", risco: "Depende da amizade" },
  { id: "investir", emoji: "📈", nome: "Investir junto", idadeMin: 18, desc: "Investir R$ 10.000 num negócio", risco: "Pode lucrar ou perder" },
  { id: "contratar", emoji: "🧑‍💼", nome: "Contratar", idadeMin: 18, desc: "Contratar para sua empresa (R$ 8.000)", risco: "Custo alto" },
  { id: "roubar", emoji: "🥷", nome: "Roubar", idadeMin: 16, desc: "Tentar levar o dinheiro da pessoa", risco: "Risco alto: prisão" },
];


function decisaoDoAno(idade, eu) {
  if (idade === 10) return {
    titulo: "📚 Escola",
    texto: "A professora disse que você tem potencial. Como você encara os estudos?",
    opcoes: [
      { rotulo: "Estudar pra valer", efeito: () => { eu.inteligencia = limitar(eu.inteligencia + 10); return "Você virou o CDF da turma. Inteligência +10."; } },
      { rotulo: "Só brincar e aprontar", efeito: () => { eu.felicidade = limitar(eu.felicidade + 10); eu.inteligencia = limitar(eu.inteligencia - 4); return "Você se divertiu muito, mas as notas caíram."; } },
    ],
  };
  if (idade === 16) return {
    titulo: "🧭 Adolescência",
    texto: "Seus amigos estão entrando em caminhos bem diferentes. E você?",
    opcoes: [
      { rotulo: "Focar nos estudos", efeito: () => { eu.inteligencia = limitar(eu.inteligencia + 9); return "Você focou no futuro. Inteligência +9."; } },
      { rotulo: "Arrumar um bico", efeito: () => { eu.dinheiro += 4000; return "Você começou a ganhar seu próprio dinheiro: +R$ 4.000."; } },
      { rotulo: "Andar com a turma errada", efeito: () => { eu.felicidade = limitar(eu.felicidade + 6); eu.inteligencia = limitar(eu.inteligencia - 6); return "Muita festa, pouca escola…"; } },
    ],
  };
  if (idade === 18) return {
    titulo: "🎓 18 anos: e agora?",
    texto: "Você virou adulto. Ninguém escolhe por você: qual é o seu próximo passo?",
    opcoes: [
      { rotulo: "Entrar na faculdade", efeito: () => { eu.caminho = "faculdade"; eu.estudando = true; eu.profissao = "Universitário"; eu.atividadeFixa = "estudando na faculdade"; return "Você entrou na faculdade!"; } },
      { rotulo: "Procurar emprego", efeito: () => definirEmprego(eu, "trabalho") },
      { rotulo: "Abrir uma empresa", efeito: () => { eu.caminho = "empresa"; eu.profissao = "Empresário"; eu.atividadeFixa = "abrindo uma empresa"; return "Você abriu sua empresa!"; } },
      { rotulo: "Entrar para o crime", efeito: () => { eu.caminho = "crime"; eu.profissao = "Fora da lei"; eu.atividadeFixa = "planejando um golpe"; return "Você entrou para o crime…"; } },
    ],
  };
  if (idade === 21 && !eu.moraFora) return {
    titulo: "🧳 Sair de casa?",
    texto: "Seus pais perguntaram quando você vai morar fora. E aí?",
    opcoes: [
      { rotulo: "Morar fora agora", efeito: () => { eu.moraFora = true; eu.felicidade = limitar(eu.felicidade + 8); return "Você saiu de casa. Liberdade (e aluguel)!"; } },
      { rotulo: "Ficar mais um tempo", efeito: () => { eu.dinheiro += 6000; return "Você ficou e economizou: +R$ 6.000."; } },
    ],
  };
  return null;
}


module.exports={aleatorio,chance,limitar,escolher,moeda,escapar,AVATARES,NOMES,SOBRENOMES,faseDaVida,atividadeAleatoria,novoJogador,resumo,LOJA,ATIVIDADES,definirEmprego,EVENTOS,ACOES,decisaoDoAno};
