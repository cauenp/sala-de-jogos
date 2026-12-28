"use strict";
// Dados que o servidor e a tela usam juntos: o que existe e quando cada coisa fica liberada.
// Os efeitos ficam só no servidor (vida.js).
(function (raiz) {
  const FAMILIA = ["pai", "mae", "avo", "irmao"];
  const GENTE = [...FAMILIA, "amigo", "parceiro", "filho"];
  const temCasa = (p) => p.bens.some((b) => ["Apartamento", "Casa própria", "Mansão"].includes(b));
  const vivos = (p, ...tipos) => (p.familia || []).filter((x) => x.vivo && (!tipos.length || tipos.includes(x.tipo)));
  const parceiro = (p) => vivos(p, "parceiro")[0];

  // pmin/pmax: idade da outra pessoa. min/max: idade de quem joga.
  const ACOES_PESSOA = [
    { id: "sorrir", emoji: "😄", nome: "Dar um sorriso", tipos: ["pai", "mae", "avo", "irmao"], max: 3 },
    { id: "chorar", emoji: "😭", nome: "Abrir o berreiro", tipos: ["pai", "mae", "avo"], max: 3 },
    { id: "conversar", emoji: "💬", nome: "Conversar", tipos: GENTE, min: 3, pmin: 3 },
    { id: "tempo", emoji: "🍿", nome: "Passar um tempo junto", tipos: GENTE, min: 3, pmin: 2 },
    { id: "abracar", emoji: "🤗", nome: "Dar um abraço", tipos: GENTE, min: 2 },
    { id: "elogiar", emoji: "🌟", nome: "Elogiar", tipos: GENTE, min: 4, pmin: 3 },
    { id: "ajudar", emoji: "🧽", nome: "Ajudar em casa", tipos: ["pai", "mae", "avo"], min: 5, max: 25 },
    { id: "conselho", emoji: "🧠", nome: "Pedir um conselho", tipos: ["pai", "mae", "avo", "amigo", "parceiro"], min: 8, pmin: 8 },
    { id: "dinheiro", emoji: "💵", nome: "Pedir dinheiro", tipos: ["pai", "mae", "avo", "irmao"], min: 6, pmin: 18 },
    { id: "festa", emoji: "🕺", nome: "Pedir para ir a uma festa", tipos: ["pai", "mae"], min: 12, max: 17 },
    { id: "presentear", emoji: "🎁", nome: "Dar um presente", tipos: GENTE, min: 8, custo: 200 },
    { id: "jantar", emoji: "🍝", nome: "Sair para jantar", tipos: ["parceiro"], min: 18, custo: 250 },
    { id: "licao", emoji: "✏️", nome: "Ajudar na lição", tipos: ["filho", "irmao"], min: 10, pmin: 6, pmax: 17 },
    { id: "mesada", emoji: "🪙", nome: "Dar mesada", tipos: ["filho"], min: 18, pmin: 6, pmax: 25, custo: 600 },
    { id: "bronca", emoji: "☝️", nome: "Dar uma bronca", tipos: ["filho"], min: 18, pmin: 3, pmax: 17 },
    { id: "peca", emoji: "🤡", nome: "Pregar uma peça", tipos: GENTE, min: 5, pmin: 4 },
    { id: "discutir", emoji: "🗯️", nome: "Discutir", tipos: GENTE, min: 6, pmin: 6 },
    { id: "ofender", emoji: "🤬", nome: "Ofender", tipos: GENTE, min: 6, pmin: 6 },
    { id: "desculpa", emoji: "🕊️", nome: "Pedir desculpas", tipos: GENTE, min: 4, pmin: 4, ate: 60 },
    { id: "casar", emoji: "💍", nome: "Pedir em casamento", tipos: ["parceiro"], min: 18, custo: 2000, se: (p, x) => (x.casado ? "Vocês já se casaram" : x.vinculo < 50 ? "O vínculo ainda está fraco" : null) },
    { id: "filho", emoji: "🍼", nome: "Ter ou adotar um filho", tipos: ["parceiro"], min: 18, se: (p) => (vivos(p, "filho").length >= 6 ? "A casa está cheia" : p.idade > 55 ? "Só até os 55 anos" : null) },
    { id: "terminar", emoji: "💔", nome: "Terminar", tipos: ["parceiro"], min: 18 },
    { id: "afastar", emoji: "👋", nome: "Encerrar a amizade", tipos: ["amigo"], min: 6 },

    { id: "carinho", emoji: "🫳", nome: "Fazer carinho", tipos: ["pet"] },
    { id: "brincar", emoji: "🎾", nome: "Brincar", tipos: ["pet"], min: 2 },
    { id: "passear", emoji: "🦮", nome: "Levar para passear", tipos: ["pet"], min: 7, especies: ["cachorro", "cavalo", "gato"] },
    { id: "petisco", emoji: "🦴", nome: "Dar um petisco", tipos: ["pet"], min: 3, custo: 20 },
    { id: "banho", emoji: "🛁", nome: "Dar banho", tipos: ["pet"], min: 7, especies: ["cachorro", "gato", "cavalo", "porquinho"] },
    { id: "treinar", emoji: "🎓", nome: "Ensinar um truque", tipos: ["pet"], min: 7, especies: ["cachorro", "gato", "papagaio", "cavalo", "porquinho"] },
    { id: "veterinario", emoji: "🩺", nome: "Levar ao veterinário", tipos: ["pet"], min: 6, custo: 300, pais: true },
    { id: "doar", emoji: "🏡", nome: "Encontrar outro lar", tipos: ["pet"], min: 12 },
    { id: "nome", emoji: "🏷️", nome: "Trocar o nome", tipos: ["pet", "filho"], min: 3, pmax: 17, livre: true },
  ];

  const ESPECIES = [
    { id: "cachorro", emoji: "🐶", nome: "Cachorro", preco: 200, vida: [10, 15] },
    { id: "gato", emoji: "🐱", nome: "Gato", preco: 150, vida: [12, 18] },
    { id: "hamster", emoji: "🐹", nome: "Hamster", preco: 80, vida: [2, 4] },
    { id: "coelho", emoji: "🐰", nome: "Coelho", preco: 120, vida: [7, 11] },
    { id: "tartaruga", emoji: "🐢", nome: "Tartaruga", preco: 250, vida: [40, 80] },
    { id: "papagaio", emoji: "🦜", nome: "Papagaio", preco: 1800, vida: [30, 55] },
    { id: "porquinho", emoji: "🐷", nome: "Porquinho", preco: 900, vida: [12, 18] },
    { id: "cavalo", emoji: "🐴", nome: "Cavalo", preco: 15000, vida: [22, 30], min: 18 },
  ];

  const LOJA = [
    { id: "bola", emoji: "⚽", nome: "Bola de futebol", preco: 90, idadeMin: 5, felicidade: 4 },
    { id: "bike", emoji: "🚲", nome: "Bicicleta", preco: 800, idadeMin: 10, felicidade: 6 },
    { id: "violao", emoji: "🎸", nome: "Violão", preco: 700, idadeMin: 10, felicidade: 6, inteligencia: 2 },
    { id: "celular", emoji: "📱", nome: "Celular novo", preco: 2500, idadeMin: 12, felicidade: 8 },
    { id: "videogame", emoji: "🎮", nome: "Videogame", preco: 3800, idadeMin: 10, felicidade: 9 },
    { id: "pc", emoji: "💻", nome: "Computador gamer", preco: 6000, idadeMin: 14, felicidade: 10, inteligencia: 4 },
    { id: "moto", emoji: "🏍️", nome: "Moto", preco: 18000, idadeMin: 18, felicidade: 12, carteira: true },
    { id: "carro", emoji: "🚗", nome: "Carro", preco: 65000, idadeMin: 18, felicidade: 14, carteira: true },
    { id: "esportivo", emoji: "🏎️", nome: "Carro esportivo", preco: 780000, idadeMin: 18, felicidade: 20, carteira: true },
    { id: "ape", emoji: "🏢", nome: "Apartamento", preco: 260000, idadeMin: 18, felicidade: 16 },
    { id: "casa", emoji: "🏡", nome: "Casa própria", preco: 450000, idadeMin: 18, felicidade: 20 },
    { id: "sitio", emoji: "🌾", nome: "Sítio", preco: 900000, idadeMin: 18, felicidade: 18 },
    { id: "lancha", emoji: "🚤", nome: "Lancha", preco: 1400000, idadeMin: 18, felicidade: 20 },
    { id: "mansao", emoji: "🏰", nome: "Mansão", preco: 5000000, idadeMin: 18, felicidade: 25 },
  ];

  const CURSOS = [
    { id: "administracao", nome: "Administração", anos: 4, int: 40 },
    { id: "pedagogia", nome: "Pedagogia", anos: 4, int: 35 },
    { id: "artes", nome: "Artes", anos: 4, int: 30 },
    { id: "edfisica", nome: "Educação Física", anos: 4, int: 30 },
    { id: "enfermagem", nome: "Enfermagem", anos: 5, int: 45 },
    { id: "computacao", nome: "Computação", anos: 4, int: 55 },
    { id: "veterinaria", nome: "Veterinária", anos: 5, int: 60 },
    { id: "direito", nome: "Direito", anos: 5, int: 60 },
    { id: "engenharia", nome: "Engenharia", anos: 5, int: 65 },
    { id: "medicina", nome: "Medicina", anos: 6, int: 80 },
  ];

  const EMPREGOS = [
    ["atendente", "Atendente", 26000, 0], ["entregador", "Entregador", 30000, 0, null, 18], ["vendedor", "Vendedor", 34000, 0],
    ["garcom", "Garçom", 28000, 0], ["pedreiro", "Pedreiro", 42000, 0, null, 18], ["cozinheiro", "Cozinheiro", 40000, 20],
    ["motorista", "Motorista de ônibus", 45000, 20, null, 21, true], ["bombeiro", "Bombeiro", 70000, 40, null, 18],
    ["eletricista", "Eletricista", 58000, 35, null, 18], ["cabeleireiro", "Cabeleireiro", 38000, 15], ["musico", "Músico de bar", 32000, 20],
    ["streamer", "Streamer", 48000, 35], ["bancario", "Bancário", 65000, 50, null, 18], ["tecnico", "Técnico de informática", 60000, 50],
    ["policial", "Policial", 72000, 45, null, 21], ["comissario", "Comissário de bordo", 68000, 45, null, 18],
    ["professor", "Professor", 58000, 0, "pedagogia"], ["diretor", "Diretor de escola", 98000, 60, "pedagogia"],
    ["gerente", "Gerente de loja", 82000, 0, "administracao"], ["analista", "Analista financeiro", 105000, 55, "administracao"],
    ["designer", "Designer", 66000, 0, "artes"], ["ator", "Ator de teatro", 52000, 0, "artes"],
    ["personal", "Personal trainer", 60000, 0, "edfisica"], ["tecnicofut", "Técnico de futebol", 120000, 45, "edfisica"],
    ["enfermeiro", "Enfermeiro", 85000, 0, "enfermagem"], ["dev", "Desenvolvedor de software", 135000, 0, "computacao"],
    ["dados", "Cientista de dados", 165000, 70, "computacao"], ["vet", "Veterinário", 98000, 0, "veterinaria"],
    ["advogado", "Advogado", 140000, 0, "direito"], ["juiz", "Juiz", 320000, 80, "direito", 30],
    ["engenheiro", "Engenheiro", 155000, 0, "engenharia"], ["piloto", "Engenheiro aeronáutico", 230000, 80, "engenharia"],
    ["medico", "Médico", 240000, 0, "medicina"], ["cirurgiao", "Cirurgião", 390000, 88, "medicina", 30],
  ].map(([id, nome, salario, int, curso = null, min = 16, carteira = false]) => ({ id, nome, salario, int, curso, min, carteira }));

  const CATEGORIAS = [["lazer", "🎉 Lazer"], ["estudo", "🎒 Estudo"], ["trabalho", "💼 Trabalho"], ["saude", "🩺 Corpo e mente"], ["amor", "💞 Relações"], ["risco", "🥷 Risco"], ["bens", "🏠 Bens"]];
  const naEscola = (p) => p.idade >= 6 && p.idade < 18;
  const soEscola = (p) => (naEscola(p) ? null : "Só na idade da escola");
  const soEmprego = (p) => (p.salario > 0 && p.caminho === "trabalho" ? null : "Você não tem emprego");
  const soPreso = (p) => (p.presoAte > p.idade ? null : "Só na prisão");
  const ATIVIDADES = [
    { id: "estudar", cat: "estudo", emoji: "📚", nome: "Estudar sério", idadeMin: 6, desc: "Sobe inteligência e notas", preso: true },
    { id: "biblioteca", cat: "estudo", emoji: "📖", nome: "Ler um livro", idadeMin: 5, desc: "Uma história nova por ano", preso: true },
    { id: "matar-aula", cat: "estudo", emoji: "🏃‍♂️", nome: "Matar aula", idadeMin: 10, desc: "Diversão agora, bronca depois", se: soEscola },
    { id: "colega", cat: "estudo", emoji: "🧑‍🤝‍🧑", nome: "Puxar papo na turma", idadeMin: 6, desc: "Pode render um amigo novo", se: (p) => (naEscola(p) || p.estudando ? null : "Só estudando") },
    { id: "clube", cat: "estudo", emoji: "🎭", nome: "Entrar para um clube da escola", idadeMin: 8, desc: "Time, teatro, xadrez ou banda", se: (p) => soEscola(p) || (p.clube ? `Você já é do clube: ${p.clube}` : null) },
    { id: "faculdade", cat: "estudo", emoji: "🎓", nome: "Prestar vestibular", idadeMin: 17, desc: "Escolha o curso e tente a vaga", se: (p) => (p.estudando ? "Você já está na faculdade" : null) },
    { id: "trancar", cat: "estudo", emoji: "🚪", nome: "Largar a faculdade", idadeMin: 17, desc: "Encerrar o curso sem diploma", se: (p) => (p.estudando ? null : "Você não está na faculdade") },

    { id: "vagas", cat: "trabalho", emoji: "🗞️", nome: "Ver vagas de emprego", idadeMin: 16, desc: "Vagas novas todo ano", tela: "vagas" },
    { id: "bico", cat: "trabalho", emoji: "🧹", nome: "Fazer um bico", idadeMin: 14, desc: "Um dinheirinho rápido" },
    { id: "caprichar", cat: "trabalho", emoji: "📈", nome: "Trabalhar com capricho", idadeMin: 16, desc: "Melhora seu desempenho", se: soEmprego },
    { id: "aumento", cat: "trabalho", emoji: "🙋", nome: "Pedir aumento", idadeMin: 16, desc: "Depende do seu desempenho", se: soEmprego },
    { id: "chefia", cat: "trabalho", emoji: "☕", nome: "Tomar café com a chefia", idadeMin: 16, desc: "Pode ajudar ou soar forçado", se: soEmprego },
    { id: "demissao", cat: "trabalho", emoji: "📦", nome: "Pedir demissão", idadeMin: 16, desc: "Sair do emprego atual", se: soEmprego },
    { id: "empreender", cat: "trabalho", emoji: "🚀", nome: "Abrir uma empresa", idadeMin: 18, desc: "Risco alto, pode virar uma fortuna", se: (p) => (p.caminho === "empresa" ? "Você já tem empresa" : null) },
    { id: "fechar", cat: "trabalho", emoji: "🔒", nome: "Fechar a empresa", idadeMin: 18, desc: "Encerrar o negócio", se: (p) => (p.caminho === "empresa" ? null : "Você não tem empresa") },
    { id: "aposentar", cat: "trabalho", emoji: "🌅", nome: "Aposentar", idadeMin: 60, desc: "Metade do salário, todo o tempo livre", se: soEmprego },

    { id: "exercicio", cat: "saude", emoji: "🏋️", nome: "Fazer exercício", idadeMin: 6, desc: "Saúde e aparência", preso: true },
    { id: "meditar", cat: "saude", emoji: "🧘", nome: "Meditar", idadeMin: 8, desc: "Um ano mais leve", preso: true },
    { id: "medico", cat: "saude", emoji: "🩺", nome: "Ir ao médico", idadeMin: 0, desc: "Cuida do que estiver incomodando", custo: 250, pais: true },
    { id: "salao", cat: "saude", emoji: "💇", nome: "Mudar o visual", idadeMin: 6, desc: "Pode ficar ótimo. Ou não", custo: 80 },
    { id: "terapia", cat: "saude", emoji: "🛋️", nome: "Fazer terapia", idadeMin: 10, desc: "Conversar com quem entende", custo: 900, pais: true },

    { id: "amigos", cat: "lazer", emoji: "🎉", nome: "Sair com a turma", idadeMin: 8, desc: "Risada garantida" },
    { id: "cinema", cat: "lazer", emoji: "🎬", nome: "Ir ao cinema", idadeMin: 6, desc: "Pipoca grande", custo: 60 },
    { id: "praia", cat: "lazer", emoji: "🏖️", nome: "Dia de praia", idadeMin: 3, desc: "Sol, mar e milho" },
    { id: "viajar", cat: "lazer", emoji: "✈️", nome: "Viajar", idadeMin: 18, desc: "Um destino surpresa", custo: 4500 },
    { id: "musica", cat: "lazer", emoji: "🎸", nome: "Tocar um instrumento", idadeMin: 7, desc: "Treine todo ano e fique craque" },
    { id: "video", cat: "lazer", emoji: "📹", nome: "Postar um vídeo", idadeMin: 13, desc: "Vai que viraliza" },
    { id: "doar", cat: "lazer", emoji: "🫶", nome: "Ajudar quem precisa", idadeMin: 10, desc: "Trabalho voluntário no bairro" },

    { id: "conhecer", cat: "amor", emoji: "💘", nome: "Conhecer alguém", idadeMin: 18, desc: "Um encontro às cegas", se: (p) => (p.namoro || parceiro(p) ? "Você já está com alguém" : null) },
    { id: "adotar-pet", cat: "amor", emoji: "🐾", nome: "Adotar um bicho", idadeMin: 4, desc: "Cachorro, gato, tartaruga e mais", tela: "pets" },
    { id: "adotar-filho", cat: "amor", emoji: "👶", nome: "Adotar uma criança", idadeMin: 25, desc: "Abrir a casa e o coração", custo: 5000, se: (p) => (vivos(p, "filho").length >= 6 ? "A casa está cheia" : null) },
    { id: "reuniao", cat: "amor", emoji: "🍖", nome: "Churrasco em família", idadeMin: 16, desc: "Aproxima todo mundo de uma vez", custo: 350 },
    { id: "morar-fora", cat: "amor", emoji: "🧳", nome: "Sair da casa dos pais", idadeMin: 18, desc: "Liberdade, com aluguel", se: (p) => (p.moraFora ? "Você já mora fora" : null) },
    { id: "voltar", cat: "amor", emoji: "🏚️", nome: "Voltar para a casa dos pais", idadeMin: 18, desc: "Sem aluguel, com palpite", se: (p) => (!p.moraFora ? "Você mora com a família" : !vivos(p, "pai", "mae").length ? "Seus pais já se foram" : null) },
    { id: "carteira", cat: "lazer", emoji: "🚦", nome: "Tirar carteira de motorista", idadeMin: 18, desc: "Precisa dela para ter carro e moto", custo: 1800, se: (p) => (p.carteira ? "Você já tem carteira" : null) },

    { id: "loteria", cat: "risco", emoji: "🎟️", nome: "Jogar na loteria", idadeMin: 18, desc: "Quase ninguém ganha", custo: 50 },
    { id: "acoes", cat: "risco", emoji: "📊", nome: "Aplicar 10% do saldo", idadeMin: 18, desc: "Pode render ou encolher", se: (p) => (p.dinheiro < 1000 ? "Precisa de R$ 1.000" : null) },
    { id: "furtar", cat: "risco", emoji: "🧤", nome: "Furtar uma loja", idadeMin: 16, desc: "Pode acabar na cadeia" },
    { id: "crime", cat: "risco", emoji: "🥷", nome: "Entrar para o crime", idadeMin: 16, desc: "Dinheiro rápido, risco de prisão", se: (p) => (p.caminho === "crime" ? "Você já está nessa vida" : null) },
    { id: "sair-crime", cat: "risco", emoji: "🌤️", nome: "Largar o crime", idadeMin: 16, desc: "Recomeçar do lado certo", se: (p) => (p.caminho === "crime" ? null : "Você não está no crime") },
    { id: "comportar", cat: "risco", emoji: "😇", nome: "Ter bom comportamento", idadeMin: 16, desc: "Pode reduzir a pena", preso: true, se: soPreso },
    { id: "fugir", cat: "risco", emoji: "🕳️", nome: "Tentar fugir da prisão", idadeMin: 16, desc: "Tudo ou nada", preso: true, se: soPreso },
  ];

  const temPais = (p) => p.idade < 18 && vivos(p, "pai", "mae").length > 0;
  // Devolvem null quando pode, ou o motivo quando não pode.
  function motivoAtividade(p, a) {
    if (p.idade < a.idadeMin) return `Só com ${a.idadeMin}+ anos`;
    if (p.feitas.includes(a.id)) return "Feito este ano ✓";
    if (p.presoAte > p.idade && !a.preso) return "Indisponível na prisão";
    const m = a.se && a.se(p);
    if (m) return m;
    if (a.custo && p.dinheiro < a.custo && !(a.pais && temPais(p))) return `Custa R$ ${a.custo.toLocaleString("pt-BR")}`;
    return null;
  }
  function servePessoa(p, x, a) {
    return a.tipos.includes(x.tipo) && p.idade >= (a.min || 0) && p.idade <= (a.max ?? 999) && x.idade >= (a.pmin || 0) &&
      (x.tipo === "pet" || x.idade <= (a.pmax ?? 999)) && (!a.especies || a.especies.includes(x.especie)) && (!a.ate || x.vinculo < a.ate);
  }
  function motivoPessoa(p, x, a) {
    if (!x.vivo) return "Ficou na memória";
    if (!servePessoa(p, x, a)) return "Indisponível";
    if (p.presoAte > p.idade && !["conversar", "desculpa"].includes(a.id)) return "Na prisão, só conversa";
    if (!a.livre && p.feitas.includes(`p${x.id}:${a.id}`)) return "Feito este ano ✓";
    const m = a.se && a.se(p, x);
    if (m) return m;
    if (a.custo && p.dinheiro < a.custo && !(a.pais && temPais(p))) return `Custa R$ ${a.custo.toLocaleString("pt-BR")}`;
    return null;
  }
  function motivoVaga(p, v) {
    if (p.idade < v.min) return `Só com ${v.min}+ anos`;
    if (v.curso && !(p.diplomas || []).includes(v.curso)) return `Pede diploma: ${CURSOS.find((c) => c.id === v.curso).nome}`;
    if (p.inteligencia < v.int) return `Pede inteligência ${v.int}`;
    if (v.carteira && !p.carteira) return "Pede carteira de motorista";
    if (p.presoAte > p.idade) return "Indisponível na prisão";
    if (p.feitas.includes("vaga:" + v.id)) return "Já tentou este ano";
    return null;
  }
  function motivoCompra(p, i) {
    if (p.bens.includes(i.nome)) return "Você já tem";
    if (p.idade < i.idadeMin) return `Só com ${i.idadeMin}+ anos`;
    if (i.carteira && !p.carteira) return "Precisa de carteira";
    if (p.dinheiro < i.preco) return "Sem dinheiro";
    return null;
  }
  const PAPEIS = { pai: ["Pai", "Pai"], mae: ["Mãe", "Mãe"], avo: ["Avô", "Avó"], irmao: ["Irmão", "Irmã"], amigo: ["Amigo", "Amiga"], filho: ["Filho", "Filha"] };
  function papel(x) {
    if (x.tipo === "pet") return ESPECIES.find((e) => e.id === x.especie).nome;
    const f = x.genero === "f" ? 1 : 0;
    if (x.tipo === "parceiro") return x.casado ? ["Marido", "Esposa"][f] : ["Namorado", "Namorada"][f];
    return PAPEIS[x.tipo][f];
  }
  function rosto(x) {
    if (x.tipo === "pet") return ESPECIES.find((e) => e.id === x.especie).emoji;
    const f = x.genero === "f" ? 1 : 0;
    return x.idade < 3 ? "👶" : x.idade < 13 ? ["👦", "👧"][f] : x.idade < 60 ? ["👨", "👩"][f] : ["👴", "👵"][f];
  }
  const api = { FAMILIA, GENTE, ACOES_PESSOA, ESPECIES, LOJA, CURSOS, EMPREGOS, CATEGORIAS, ATIVIDADES, temCasa, vivos, parceiro, temPais, motivoAtividade, servePessoa, motivoPessoa, motivoVaga, motivoCompra, papel, rosto };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else raiz.VIDA = api;
})(globalThis);
