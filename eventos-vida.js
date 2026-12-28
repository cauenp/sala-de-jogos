"use strict";
/* Escolhas do ano do Vida em Sociedade. Para criar uma nova, copie um bloco e mude.
   de/ate: idade em que pode aparecer. com: precisa dessa pessoa ou bicho na família.
   Cada opção: [texto do botão, efeito, resultado]
     efeito: f felicidade, s saúde, i inteligência, a aparência, d dinheiro, n notas,
             w desempenho no trabalho, v vínculo com a pessoa, x ação especial (vida.js)
     custo: só libera com esse dinheiro. A primeira opção nunca pode ter custo.
   Opção com sorte: [botão, {sorte:60}, [efeito, "deu certo"], [efeito, "deu errado"]]
   No texto: {nome} nome, {papel} "seu pai", {Papel} "Seu pai", {ele} ele/ela, {o} o/a, {dele} dele/dela */
const E = (id, de, ate, titulo, texto, opcoes, extra = {}) => ({ id, de, ate, titulo, texto, opcoes, ...extra });

module.exports = [
  // ---------- Bebê ----------
  E("papinha", 1, 2, "🥣 Papinha de abóbora", "{Papel} chega com a colher fazendo aviãozinho. A papinha é de abóbora.", [
    ["Comer tudo", { s: 4, v: 5 }, "Você raspou o prato. {nome} comemorou como se fosse gol."],
    ["Cuspir na roupa {dele}", { f: 6, v: -4 }, "A camisa de {nome} nunca mais foi a mesma."],
    ["Jogar o prato no chão", { f: 4, v: -6 }, "O prato voou longe. O teto também ganhou abóbora."]], { com: ["pai", "mae"] }),
  E("vacina", 1, 4, "💉 Dia de vacina", "{Papel} levou você ao postinho. A fila anda e a agulha se aproxima.", [
    ["Segurar firme a mão {dele}", { s: 6, v: 5 }, "Foi uma picadinha só. Você ganhou um adesivo de coragem."],
    ["Chorar o posto inteiro", { s: 6, f: -4 }, "O bairro todo soube que você tomou vacina."],
    ["Tentar escapar engatinhando", { s: 5, f: 3, v: -2 }, "Você chegou até o bebedouro antes de ser alcançado."]], { com: ["pai", "mae"] }),
  E("palavra", 1, 1, "🗣️ Primeira palavra", "A família inteira em volta, celular gravando. O que sai?", [
    ["“Mamãe”", { f: 5, x: "mimaMae" }, "Sua mãe chorou. Seu pai fingiu que não ligou."],
    ["“Papai”", { f: 5, x: "mimaPai" }, "Seu pai mandou o vídeo para o trabalho inteiro."],
    ["“Não”", { f: 7, i: 3 }, "Personalidade forte desde cedo."]]),
  E("irmaozinho", 2, 9, "🍼 Notícia em casa", "Seus pais sentaram com você no sofá: vem mais um bebê por aí!", [
    ["Pular de alegria", { f: 6, x: "novoIrmao" }, "Você já separou metade dos brinquedos."],
    ["Perguntar se dá para trocar por um cachorro", { f: 2, i: 2, x: "novoIrmao" }, "Não dava. Mas eles riram bastante."],
    ["Fazer greve de fome até o jantar", { f: -4, x: "novoIrmaoRaiva" }, "A greve acabou quando fritaram batata."]], { se: (p, V) => V.vivos(p, "pai", "mae").length === 2 && V.vivos(p, "irmao").length < 3 && V.vivos(p, "mae")[0].idade < 44, peso: 2 }),

  // ---------- Criança ----------
  E("parede", 3, 6, "🖍️ Obra de arte", "Você achou uma caixa de giz de cera. A parede da sala está muito branca.", [
    ["Desenhar no papel mesmo", { i: 3, f: 2 }, "O desenho foi para a geladeira, com ímã e tudo."],
    ["Fazer um mural na parede", { f: 8, x: "paisBravos" }, "Ficou lindo. Seus pais não concordaram."],
    ["Desenhar no cachorro do vizinho", { f: 6, x: "paisBravos" }, "Ele voltou para casa azul."]]),
  E("monstro", 3, 7, "👻 Barulho no quarto", "É de madrugada e algo fez “croc” embaixo da cama.", [
    ["Chamar {papel}", { v: 6, f: 2 }, "{nome} olhou embaixo da cama. Era o chinelo."],
    ["Olhar com a lanterna", { i: 4, f: 3 }, "Era um pacote de bolacha esquecido. Você comeu."],
    ["Se esconder até de manhã", { f: -5, s: -2 }, "Você dormiu na aula de tanto sono."]], { com: ["pai", "mae"] }),
  E("mercado", 3, 7, "🛒 Birra no mercado", "O salgadinho está na altura dos seus olhos. {Papel} disse não.", [
    ["Aceitar numa boa", { v: 6, f: -2 }, "{nome} ficou com tanto orgulho que comprou um sorvete."],
    ["Deitar no chão e gritar", { sorte: 45 }, [{ f: 8, v: -5 }, "Funcionou. O salgadinho veio com um olhar que prometia conversa."], [{ f: -5, v: -8 }, "Você saiu carregado do mercado, sem salgadinho."]],
    ["Esconder no carrinho", { sorte: 50 }, [{ f: 7 }, "Ninguém percebeu até chegar em casa."], [{ f: -2, v: -4 }, "O caixa entregou o plano."]]], { com: ["pai", "mae"] }),
  E("filhote-rua", 5, 13, "🐶 Um filhote na chuva", "Voltando para casa, você encontra um cachorrinho encharcado olhando para você.", [
    ["Seguir andando", { f: -4 }, "Você pensou nele a semana toda."],
    ["Levar para casa escondido", { sorte: 60 }, [{ f: 12, x: "ganhaCachorro" }, "Seus pais descobriram em dez minutos. E deixaram ficar!"], [{ f: -3, x: "paisBravos" }, "Seus pais acharam um lar para ele com uma vizinha."]],
    ["Achar alguém que adote", { f: 6, i: 2 }, "Você colou cartazes e ele ganhou uma família."]], { se: (p, V) => V.vivos(p, "pet").length < 3, peso: 2 }),
  E("dente", 6, 8, "🦷 Dente mole", "O dente da frente está por um fio.", [
    ["Esperar cair", { f: 3, d: 10 }, "Caiu na maçã. Rendeu R$ 10 embaixo do travesseiro."],
    ["Amarrar na maçaneta", { f: 6, d: 10 }, "PÁ! Lendário. Todos os primos ficaram sabendo."],
    ["Pedir R$ 50 pelo dente", { sorte: 35 }, [{ d: 50, i: 3 }, "Negociação fechada. Você nasceu para isso."], [{ f: -1, d: 5 }, "A contraproposta foi R$ 5."]]]),

  // ---------- Escola ----------
  E("primeiro-dia", 6, 6, "🎒 Primeiro dia de aula", "Sala cheia, ninguém conhecido, lancheira na mão. Onde você senta?", [
    ["Na frente", { i: 5, n: 6 }, "A professora decorou seu nome primeiro."],
    ["No fundão", { f: 6, n: -4, x: "novoAmigo" }, "O fundão já tinha dono, e ele virou seu amigo."],
    ["Ao lado de quem está sem companhia", { f: 4, x: "novoAmigo" }, "Vocês dividiram o lanche. Começou uma amizade."]], { marco: true }),
  E("prova-cola", 8, 17, "📝 A cola", "A prova é dificílima e a folha do colega está bem visível.", [
    ["Fazer com o que sabe", { i: 4, n: 3 }, "Não foi perfeito, mas foi seu."],
    ["Copiar tudo", { sorte: 55 }, [{ n: 10, f: 3 }, "Nota alta! Pena que você copiou até o nome dele e teve que apagar."], [{ n: -14, f: -6, x: "paisBravos" }, "Prova recolhida, zero e bilhete para casa."]],
    ["Entregar em branco com um desenho", { f: 5, n: -8 }, "O professor deu zero, mas guardou o desenho."]]),
  E("valentao", 7, 15, "😠 Encrenca no recreio", "Um aluno mais velho pegou o lanche de um colega e está rindo.", [
    ["Chamar um professor", { i: 2, f: 4 }, "O lanche voltou e o valentão foi para a diretoria."],
    ["Enfrentar no papo", { sorte: 55 }, [{ f: 10, x: "novoAmigo" }, "Ele recuou. O colega virou seu amigo."], [{ s: -7, f: -3 }, "Você levou um empurrão, mas não abaixou a cabeça."]],
    ["Dividir o seu lanche depois", { f: 5, x: "novoAmigo" }, "Meio pão de queijo selou uma amizade."],
    ["Fingir que não viu", { f: -5 }, "Aquilo ficou na sua cabeça."]]),
  E("boletim", 9, 17, "📉 Boletim vermelho", "Suas notas despencaram. {Papel} ainda não sabe.", [
    ["Contar a verdade", { v: 4, n: 6, f: -2 }, "{nome} ficou bem sério, mas ajudou você a montar um plano de estudo."],
    ["Falsificar a assinatura", { sorte: 40 }, [{ f: 3, i: 1 }, "Ninguém percebeu. Desta vez."], [{ v: -14, f: -7 }, "A escola ligou. Foi um mês sem celular."]],
    ["Culpar a professora", { sorte: 30 }, [{ v: 1 }, "{nome} acreditou e foi tirar satisfação."], [{ v: -8 }, "{nome} conhecia a professora."]]], { com: ["pai", "mae"], se: (p) => p.notas < 45, peso: 3 }),
  E("olimpiada", 10, 17, "🏅 Olimpíada de Matemática", "Sua escola pode inscrever uma pessoa. Olharam para você.", [
    ["Agradecer e recusar", { f: 1 }, "Foi outra pessoa. Você dormiu até tarde."],
    ["Topar e treinar", { sorte: 50 }, [{ i: 9, n: 8, f: 8, d: 500 }, "Medalha! Saiu até no jornal do bairro."], [{ i: 6, n: 4, f: -1 }, "Sem medalha, mas você aprendeu muito."]]], { se: (p) => p.inteligencia >= 55 }),
  E("aniversario-amigo", 7, 14, "🎂 Festa no mesmo dia", "O aniversário de {nome} caiu no mesmo dia da final do seu campeonato.", [
    ["Ir à festa", { v: 12, f: 3 }, "{nome} deu o primeiro pedaço de bolo para você."],
    ["Jogar a final", { sorte: 55 }, [{ f: 10, s: 3, v: -7 }, "Campeão! {nome} viu a foto com uma pontinha de mágoa."], [{ f: -5, v: -7 }, "Perdeu a final e o bolo."]],
    ["Tentar ir aos dois", { f: 4, s: -3, v: 4 }, "Você chegou de uniforme, com suor e tudo, a tempo do parabéns."]], { com: ["amigo"] }),
  E("vidro", 7, 15, "⚽ A bola e a janela", "Seu chute foi lindo. A janela do vizinho discorda.", [
    ["Tocar a campainha e assumir", { i: 2, f: 2 }, "O vizinho se espantou com a honestidade e devolveu a bola."],
    ["Sair correndo", { sorte: 50 }, [{ f: 5, s: 1 }, "Fuga perfeita. A bola ficou para trás."], [{ f: -5, x: "paisBravos" }, "Ele conhecia sua mãe. Todo mundo conhece sua mãe."]],
    ["Pagar o conserto", { custo: 150, d: -150, f: 3 }, "Acabou a mesada, mas ficou a consciência leve."]]),
  E("fugir-casa", 8, 13, "🏕️ Mochila nas costas", "Depois de uma briga boba, você decidiu morar sozinho. Na mochila: bolacha e um gibi.", [
    ["Desistir no portão", { f: 1 }, "Estava ventando. Ninguém ficou sabendo."],
    ["Ir para a casa da avó", { f: 8, x: "mimaAvo" }, "Teve bolo. Seus pais buscaram você à noite."],
    ["Acampar na pracinha", { f: 4, s: -3, x: "paisBravos" }, "Durou duas horas. O bairro todo procurou."]]),

  // ---------- Adolescente ----------
  E("celular-novo", 12, 16, "📱 Todo mundo tem", "Sua turma inteira tem celular novo e o seu trava até no relógio.", [
    ["Usar esse mesmo", { i: 2 }, "Ele durou mais dois anos na base do elástico."],
    ["Vender brigadeiro para comprar", { d: 1200, f: 5, i: 3 }, "Você vendeu 600 brigadeiros. E comeu uns 80."],
    ["Pedir para {papel}", { sorte: 45 }, [{ f: 9, v: 2, x: "ganhaCelular" }, "Veio embrulhado, com um “cuida disso”."], [{ f: -4 }, "A resposta foi “você não é todo mundo”."]]], { com: ["pai", "mae"], se: (p) => !p.bens.includes("Celular novo") }),
  E("caminho16", 16, 16, "🧭 Cada um para um lado", "Seus amigos estão indo por caminhos bem diferentes. E você?", [
    ["Focar nos estudos", { i: 9, n: 10 }, "Você trocou as tardes livres pela biblioteca."],
    ["Arrumar um trabalho de meio período", { d: 4000, n: -3 }, "Dinheiro próprio no bolso pela primeira vez."],
    ["Andar com a turma da bagunça", { f: 9, i: -4, n: -10 }, "Muita história para contar, pouca aula para lembrar."]], { marco: true }),
  E("baile", 14, 17, "🪩 Baile da escola", "A pista está vazia e tocou a sua música.", [
    ["Ficar na mesa dos salgados", { f: 3, s: -1 }, "Você comeu 23 coxinhas. Sem arrependimento."],
    ["Abrir a pista", { sorte: 60 }, [{ f: 12, a: 3 }, "Todo mundo veio atrás. A noite foi sua."], [{ f: -4 }, "Você escorregou no segundo passo. O vídeo existe."]],
    ["Chamar a turma toda", { f: 8, x: "amigosMais" }, "Virou uma roda gigante. Melhor noite do ano."]]),
  E("bebida", 14, 17, "🥤 Uma festa estranha", "Alguém passa um copo e diz: “só um gole, ninguém vai saber”.", [
    ["Recusar e pegar um refri", { i: 3, f: 2 }, "Ninguém ligou. A festa seguiu igual."],
    ["Ligar para {papel} buscar você", { v: 10, s: 2 }, "{nome} veio sem fazer sermão. Vocês pararam para comer um lanche."],
    ["Aceitar", { s: -9, f: -5, x: "paisBravos" }, "Você vomitou no tapete da casa. A conta e a bronca chegaram."]], { com: ["pai", "mae"] }),
  E("banda", 13, 19, "🎸 Banda de garagem", "Uns amigos precisam de mais uma pessoa na banda. O nome é horrível.", [
    ["Só assistir aos ensaios", { f: 3 }, "Você virou fã número um, e único."],
    ["Entrar", { sorte: 45 }, [{ f: 11, d: 800, x: "musica" }, "Vocês tocaram na festa da cidade e receberam cachê!"], [{ f: 5, x: "musica" }, "O vizinho chamou a polícia no segundo ensaio."]],
    ["Entrar e mudar o nome", { f: 6, i: 2, x: "musica" }, "Depois de três votações, o nome novo ficou pior."]]),
  E("fofoca", 11, 17, "🤫 Segredo vazado", "Um segredo seu rodou a escola inteira. Quem contou foi {nome}.", [
    ["Conversar e tentar entender", { v: 6, f: 1 }, "{nome} chorou, pediu desculpas e vocês se acertaram."],
    ["Espalhar um segredo {dele}", { v: -25, f: 2 }, "Agora são dois segredos e uma amizade em pedaços."],
    ["Cortar relações", { v: -40, f: -4 }, "O recreio ficou esquisito por meses."]], { com: ["amigo"] }),
  E("espinha", 13, 17, "🪞 Véspera da foto", "Amanhã é a foto da turma e nasceu uma espinha com CEP próprio.", [
    ["Ir assim mesmo", { f: 3 }, "Você sorriu. Ficou uma das suas fotos favoritas."],
    ["Receita da internet com pasta de dente", { sorte: 35 }, [{ a: 4 }, "Milagre: sumiu."], [{ a: -5, f: -3 }, "Agora eram três."]],
    ["Fazer careta na foto", { f: 7 }, "Metade da turma copiou. O fotógrafo desistiu."]]),
  E("dezoito", 18, 18, "🎉 18 anos: e agora?", "Você virou adulto. Ninguém escolhe por você: qual é o próximo passo?", [
    ["Tentar uma faculdade", { x: "curso" }, "Hora de escolher o curso."],
    ["Procurar emprego", { x: "emprego" }, ""],
    ["Abrir uma empresa", { x: "empresa" }, "Você abriu sua empresa com um notebook velho e muita coragem."],
    ["Tirar um ano para pensar", { f: 8 }, "Você ajudou em casa, dormiu bem e pensou na vida."]], { marco: true, se: (p) => !p.caminho }),
  E("sair21", 21, 21, "🧳 Hora de sair de casa?", "Seus pais perguntaram, como quem não quer nada, quando você pretende morar fora.", [
    ["Ficar mais um tempo", { d: 6000 }, "Você economizou R$ 6.000 e continuou com comida pronta."],
    ["Sair agora", { f: 9, x: "sair" }, "Primeira noite: colchão no chão e miojo. Liberdade!"]], { marco: true, se: (p, V) => !p.moraFora && V.vivos(p, "pai", "mae").length > 0 }),

  // ---------- Família ----------
  E("pais-brigam", 7, 25, "🚪 Porta batendo", "Seus pais estão discutindo alto na cozinha.", [
    ["Ficar no quarto com música", { f: -3 }, "Passou. Mas você ouviu boa parte."],
    ["Entrar e contar uma piada", { sorte: 50 }, [{ f: 7, x: "paisMais" }, "A piada era péssima. Os dois riram."], [{ f: -4 }, "Não era a hora. Você voltou pé ante pé."]],
    ["Dizer que aquilo machuca", { i: 3, x: "paisMais" }, "Eles pararam na hora e abraçaram você."]], { se: (p, V) => V.vivos(p, "pai", "mae").length === 2 }),
  E("irmao-emprestou", 8, 30, "👕 Sumiu do armário", "{Papel} pegou sua camiseta favorita sem pedir. E manchou.", [
    ["Deixar para lá", { v: 6, f: -1 }, "{nome} percebeu e lavou a louça por uma semana."],
    ["Pegar algo {dele} em troca", { f: 4, v: -5 }, "Começou uma guerra fria de armários."],
    ["Contar para os pais", { v: -8, f: 1 }, "{nome} levou bronca e chamou você de dedo-duro."]], { com: ["irmao"], se: (p, V, x) => !x || x.idade >= 6 }),
  E("irmao-encrenca", 14, 45, "📞 Ligação à meia-noite", "{Papel} se meteu em encrenca e pede que você não conte a ninguém.", [
    ["Ir buscar na hora", { v: 14, s: -2 }, "Vocês voltaram em silêncio. No portão, veio um “obrigado”."],
    ["Emprestar R$ 1.000", { custo: 1000, d: -1000, v: 12 }, "Resolveu. O dinheiro, você nunca mais viu."],
    ["Contar para a família", { v: -12, i: 2 }, "Deu confusão, mas todo mundo ajudou."]], { com: ["irmao"], se: (p, V, x) => !x || x.idade >= 14 }),
  E("receita-avo", 7, 40, "🍲 A receita secreta", "{Papel} quer ensinar a você a receita que só {ele} sabe.", [
    ["Aprender com atenção", { v: 12, f: 5, i: 2 }, "O segredo era um dente de alho a mais. Agora é seu também."],
    ["Só provar", { v: 5, f: 6 }, "Você repetiu três vezes. {nome} amou."],
    ["Vender a receita na internet", { d: 700, v: -12 }, "Rendeu R$ 700 e um silêncio enorme no almoço de domingo."]], { com: ["avo"] }),
  E("avo-historia", 5, 35, "📻 Histórias antigas", "{Papel} começou a contar, pela décima vez, a história do rio.", [
    ["Ouvir como se fosse a primeira", { v: 10, f: 4 }, "Desta vez apareceu um detalhe novo: tinha um jacaré."],
    ["Gravar no celular", { v: 12, i: 3 }, "Aquele áudio vai valer ouro um dia."],
    ["Inventar uma desculpa e sair", { v: -7 }, "{nome} terminou a história para o gato."]], { com: ["avo"] }),
  E("pai-doente", 20, 65, "🏥 {Papel} no hospital", "{nome} passou mal e vai ficar uns dias internad{o}.", [
    ["Fazer companhia todos os dias", { v: 16, f: -3, w: -6 }, "Vocês conversaram mais naquela semana do que no ano inteiro."],
    ["Pagar um quarto melhor", { custo: 3000, d: -3000, v: 12 }, "{nome} reclamou do preço e agradeceu com os olhos."],
    ["Mandar mensagem", { v: -9 }, "{nome} respondeu com um joinha."]], { com: ["pai", "mae"], se: (p, V, x) => !x || x.idade >= 50 }),
  E("natal", 12, 80, "🎄 Ceia tensa", "A família inteira na mesa. Alguém puxou o assunto proibido.", [
    ["Mudar de assunto para futebol", { sorte: 50 }, [{ f: 5, x: "familiaMais" }, "Pior ideia que deu certo: todo mundo se uniu contra o juiz."], [{ f: -3 }, "Agora eram duas brigas."]],
    ["Trazer a sobremesa antes da hora", { f: 6, x: "familiaMais" }, "Ninguém briga com pavê na boca."],
    ["Botar mais lenha", { f: 5, x: "familiaMenos" }, "Foi um espetáculo. O grupo da família ficou mudo até março."]]),

  // ---------- Bichos ----------
  E("pet-sofa", 5, 90, "🛋️ O sofá já era", "{nome} fez confete do sofá e está com cara de inocente.", [
    ["Rir e tirar foto", { f: 6, v: 6 }, "A foto virou figurinha no grupo."],
    ["Ensinar com calma", { v: 4, i: 2 }, "Funcionou por quase uma semana."],
    ["Dar uma bronca", { v: -8, f: -2 }, "{nome} se escondeu atrás da cortina, com o rabo de fora."]], { com: ["pet"], especies: ["cachorro", "gato", "porquinho"] }),
  E("pet-fugiu", 6, 90, "🔎 {nome} sumiu!", "O portão ficou aberto e {nome} não está em lugar nenhum.", [
    ["Procurar de rua em rua", { sorte: 80 }, [{ f: 8, v: 10, s: 2 }, "Estava na padaria, sendo tratad{o} a pão de queijo."], [{ f: -8, x: "petVolta" }, "Você procurou até anoitecer. {nome} voltou no terceiro dia, com fome."]],
    ["Colar cartazes", { f: 3, v: 4 }, "Uma vizinha reconheceu {nome} na hora."],
    ["Esperar voltar", { f: -5, v: -6, x: "petVolta" }, "{nome} voltou dois dias depois e ignorou você."]], { com: ["pet"], especies: ["cachorro", "gato", "porquinho", "tartaruga"] }),
  E("pet-heroi", 6, 90, "🦸 {nome} em alerta", "De madrugada, {nome} não para de fazer barulho perto da cozinha.", [
    ["Levantar para ver", { f: 6, s: 4, v: 10 }, "Era um vazamento de gás. {nome} salvou a casa toda."],
    ["Mandar ficar quiet{o}", { s: -10, v: -3 }, "O gás vazou por horas. Você acordou com dor de cabeça e um belo susto."]], { com: ["pet"], especies: ["cachorro", "gato", "papagaio"] }),
  E("pet-concurso", 8, 90, "🏆 Concurso de bichos", "O bairro vai premiar o bicho mais carismático.", [
    ["Só assistir", { f: 2 }, "Ganhou um pato de gravata."],
    ["Inscrever {nome}", { sorte: 45 }, [{ f: 10, d: 600, v: 6 }, "{nome} venceu com folga! R$ 600 e uma faixa."], [{ f: 4, v: 3 }, "{nome} dormiu no meio do desfile. O público adorou."]]], { com: ["pet"] }),

  // ---------- Amor e filhos ----------
  E("par-aniversario", 18, 90, "📅 Que dia é hoje?", "{nome} está com uma cara de quem espera alguma coisa. Era aniversário de vocês.", [
    ["Admitir que esqueceu", { v: -4, i: 1 }, "{nome} suspirou, riu e pediu uma pizza."],
    ["Improvisar um piquenique", { sorte: 65 }, [{ v: 12, f: 6 }, "Pão, queijo e pôr do sol. Foi melhor que restaurante."], [{ v: 2, f: -2 }, "Choveu em cinco minutos. Vocês riram molhados."]],
    ["Comprar um presente caro", { custo: 1200, d: -1200, v: 10 }, "{nome} adorou. A fatura, nem tanto."]], { com: ["parceiro"] }),
  E("par-mudanca", 20, 70, "🌎 Proposta longe", "{nome} recebeu uma proposta de trabalho em outra cidade.", [
    ["Apoiar e fazer dar certo", { v: 14, f: -2 }, "Deu trabalho, mas vocês saíram mais fortes."],
    ["Pedir para ficar", { v: -8, f: 2 }, "{nome} ficou. O assunto volta de vez em quando."],
    ["Deixar a escolha com {ele}", { sorte: 60 }, [{ v: 6 }, "{nome} preferiu ficar perto de você."], [{ v: -5, f: -4 }, "{nome} esperava ouvir “fica”."]]], { com: ["parceiro"] }),
  E("par-louca", 18, 90, "🍽️ A louça", "A pia está cheia. {nome} jura que lavou ontem.", [
    ["Lavar em silêncio", { v: 4, f: -1 }, "Você lavou. {nome} notou e fez o café."],
    ["Propor revezamento", { v: 6, i: 2 }, "Nasceu uma tabela na geladeira."],
    ["Fazer um discurso", { v: -8, f: 2 }, "Foram vinte minutos sobre um garfo."]], { com: ["parceiro"] }),
  E("filho-escola", 24, 75, "🏫 Chamada da diretora", "{nome} aprontou na escola: soltou um sapo na sala dos professores.", [
    ["Conversar com calma", { v: 7, i: 1 }, "{nome} pediu desculpas ao sapo e à diretora."],
    ["Tirar o videogame", { v: -7 }, "{nome} ficou de cara fechada por uma semana."],
    ["Segurar o riso", { v: 9, f: 7 }, "Você não conseguiu. A diretora também não."]], { com: ["filho"], se: (p, V, x) => !x || (x.idade >= 6 && x.idade < 18) }),
  E("filho-febre", 20, 70, "🤒 Febre de madrugada", "{nome} acordou quente e chorando.", [
    ["Passar a noite ao lado", { v: 12, s: -3 }, "De manhã a febre cedeu. Você também, no sofá."],
    ["Correr para o pronto-socorro", { custo: 400, d: -400, v: 10 }, "Era só uma virose. Todo mundo respirou."]], { com: ["filho"], se: (p, V, x) => !x || x.idade < 10 }),
  E("filho-sonho", 30, 80, "🎤 O sonho de {nome}", "{nome} disse que quer largar tudo e viver de música.", [
    ["Apoiar de verdade", { v: 14, f: 3 }, "Você foi ao primeiro show. Eram nove pessoas, e você gritou por vinte."],
    ["Propor um plano B", { v: 3, i: 2 }, "Meio período de música, meio período de estudo."],
    ["Dizer que é bobagem", { v: -16 }, "{nome} bateu a porta. Doeu nos dois."]], { com: ["filho"], se: (p, V, x) => !x || x.idade >= 15 }),

  // ---------- Trabalho e vida adulta ----------
  E("chefe-credito", 17, 65, "😤 Ideia roubada", "Um colega apresentou a sua ideia como se fosse dele.", [
    ["Conversar com ele em particular", { w: 4, i: 2 }, "Ele ficou sem graça e corrigiu na reunião seguinte."],
    ["Corrigir ali na frente de todos", { sorte: 50 }, [{ w: 12, f: 6 }, "A chefia anotou o seu nome."], [{ w: -8, f: -3 }, "O clima ficou péssimo."]],
    ["Deixar passar", { f: -6, w: -2 }, "Ele ganhou um troféu de acrílico."]], { emprego: true }),
  E("hora-extra", 17, 65, "🌙 Fim de semana?", "A chefia pediu para você trabalhar no sábado e no domingo.", [
    ["Aceitar", { w: 9, d: 900, f: -5, s: -3 }, "Você entregou tudo e dormiu na segunda-feira."],
    ["Negociar só o sábado", { w: 4, d: 450 }, "Todo mundo saiu ganhando."],
    ["Dizer que já tem compromisso", { w: -5, f: 5 }, "O compromisso era a sua cama."]], { emprego: true }),
  E("email-errado", 17, 65, "📧 Responder a todos", "Você reclamou da chefia por e-mail. Para a empresa inteira.", [
    ["Pedir desculpas pessoalmente", { w: -3, i: 2 }, "A chefia riu. De leve."],
    ["Dizer que invadiram sua conta", { sorte: 35 }, [{ w: 1, f: 4 }, "A TI abriu um chamado. Você escapou."], [{ w: -15, f: -5 }, "A TI provou que não."]],
    ["Assumir e apontar os problemas", { sorte: 45 }, [{ w: 12, f: 5 }, "Os colegas apoiaram e a empresa mudou a regra."], [{ w: -12 }, "A avaliação do ano veio com “sinceridade em excesso”."]]], { emprego: true }),
  E("festa-firma", 18, 65, "🎤 Karaokê da firma", "O microfone chegou na sua mão. A chefia está olhando.", [
    ["Passar adiante", { f: 1 }, "O financeiro cantou três seguidas."],
    ["Cantar com a alma", { sorte: 60 }, [{ f: 9, w: 5 }, "Bis! Você virou lenda do corredor."], [{ f: -2, w: -1 }, "A caixa de som pediu demissão."]]], { emprego: true }),
  E("carteira-achada", 10, 90, "👛 Uma carteira no chão", "Tem R$ 700, documentos e uma foto de família dentro.", [
    ["Devolver", { f: 9, i: 1 }, "A dona chorou de alívio e fez um bolo para você."],
    ["Entregar na polícia", { f: 4 }, "Preencheu dois formulários e foi para casa com a consciência leve."],
    ["Ficar com o dinheiro", { d: 700, f: -5 }, "A foto da família ficou na sua cabeça."]]),
  E("golpe-zap", 18, 90, "📲 “Oi, mudei de número”", "Uma mensagem diz ser alguém da família pedindo R$ 2.000 urgente.", [
    ["Ligar para confirmar", { i: 4 }, "Era golpe. Você avisou o grupo inteiro."],
    ["Pedir para mandar um áudio", { i: 5, f: 4 }, "A pessoa bloqueou você na hora."],
    ["Transferir", { custo: 2000, d: -2000, f: -9 }, "Era golpe. O dinheiro sumiu em segundos."]]),
  E("vizinho", 20, 90, "🔊 Vizinho de cima", "São duas da manhã e parece que estão jogando boliche lá em cima.", [
    ["Bater na porta com educação", { sorte: 65 }, [{ f: 6, x: "novoAmigo" }, "Ele pediu mil desculpas e vocês ficaram amigos."], [{ f: -3 }, "Ele aumentou o som."]],
    ["Colocar fone", { f: -1 }, "Você dormiu com barulho de chuva."],
    ["Responder com pagode às sete", { f: 8 }, "O prédio inteiro acordou. Justiça foi feita."]], { se: (p) => p.moraFora }),
  E("multa", 18, 85, "🚓 Blitz", "O policial pede o documento do carro. Está vencido há um mês.", [
    ["Assumir e aceitar a multa", { d: -300, i: 1 }, "R$ 300 e uma lição."],
    ["Contar uma história triste", { sorte: 35 }, [{ f: 6 }, "Ele se emocionou e liberou com uma advertência."], [{ d: -300, f: -3 }, "Ele já tinha ouvido essa."]]], { se: (p) => p.bens.some((b) => ["Carro", "Moto", "Carro esportivo"].includes(b)) }),
  E("heranca-tia", 25, 70, "📜 Carta do cartório", "Uma tia distante deixou algo para você: escolha entre a coleção de selos e o fusca.", [
    ["Selos", { sorte: 40 }, [{ d: 22000, f: 8 }, "Um deles valia R$ 22 mil!"], [{ d: 90, f: 1 }, "Valiam R$ 90 no total. Mas são bonitos."]],
    ["Fusca", { d: 14000, f: 5 }, "Você vendeu o fusca por R$ 14.000, com o coração apertado."]]),
  E("reality", 18, 60, "📺 Convite da TV", "Um programa quer trancar você numa casa com 15 desconhecidos.", [
    ["Recusar", { f: 1 }, "Você assistiu do sofá, com pipoca."],
    ["Entrar para jogar", { sorte: 30 }, [{ d: 150000, f: 12 }, "Você chegou à final e ganhou R$ 150.000!"], [{ d: 3000, f: -3 }, "Saiu na primeira semana. Virou figurinha."]],
    ["Entrar para fazer amigos", { d: 5000, f: 6, x: "novoAmigo" }, "Você saiu no meio, mas com uma amizade para a vida."]], { se: (p) => p.aparencia >= 55 || p.felicidade >= 75 }),
  E("maratona", 18, 65, "🏃 Corrida da cidade", "Inscrição aberta para a corrida de rua.", [
    ["Torcer da calçada", { f: 3 }, "Você distribuiu água e gritos."],
    ["Correr", { sorte: 60 }, [{ s: 7, f: 8, a: 2 }, "Você cruzou a linha e chorou. Depois não andou por dois dias."], [{ s: -4, f: -1 }, "Cãibra no quilômetro três. Volta de ambulância, com sirene."]]]),
  E("ideia-negocio", 20, 60, "💡 “É a oportunidade da sua vida”", "Um conhecido promete dobrar seu dinheiro em um mês. Basta entrar com R$ 5.000.", [
    ["Recusar", { i: 3 }, "Dois meses depois, ele tinha sumido com o dinheiro de todo mundo."],
    ["Entrar", { custo: 5000, sorte: 12 }, [{ d: 5000, f: 6 }, "Você tirou o dinheiro a tempo. Pura sorte."], [{ d: -5000, f: -10 }, "Era pirâmide. Adeus, R$ 5.000."]],
    ["Denunciar", { f: 6, i: 2 }, "Você evitou que o bairro inteiro caísse."]]),

  // ---------- Terceira idade ----------
  E("neto-tecnologia", 62, 100, "🤳 Modernidades", "O aplicativo do banco mudou de novo.", [
    ["Pedir ajuda a um jovem", { f: 4, i: 1 }, "Resolveu em nove segundos e com paciência."],
    ["Descobrir na marra", { sorte: 50 }, [{ i: 6, f: 5 }, "Você aprendeu e virou o suporte da turma."], [{ f: -4 }, "Você trocou o idioma para finlandês."]]]),
  E("danca-idosos", 60, 100, "💃 Baile da terceira idade", "Toca um bolero e estendem a mão para você.", [
    ["Dançar a noite toda", { f: 10, s: -2, x: "novoAmigo" }, "Os joelhos reclamaram. O coração, não."],
    ["Assistir com um cafezinho", { f: 4 }, "Você comentou os passos de todo mundo."]]),
  E("memorias", 65, 100, "📖 Suas memórias", "Pediram que você contasse a sua vida em um livro.", [
    ["Contar só as partes bonitas", { f: 6, d: 2000 }, "Vendeu bem na família."],
    ["Contar tudo", { f: 9, d: 6000, x: "familiaMenos" }, "Sucesso! Alguns parentes pararam de atender."],
    ["Guardar para si", { f: 3 }, "Algumas histórias são só suas."]]),

  // ---------- Só acontecem quando a vida puxa ----------
  E("luto", 0, 0, "🕯️ Despedida", "Hoje é a despedida de {nome}, {papel}. Você quer dizer alguma coisa?", [
    ["Ficar perto da família", { f: 3, x: "familiaMais" }, "Ninguém precisou dizer nada. Bastou estar junto."],
    ["Falar algumas palavras", { f: 5, x: "familiaMais" }, "Você contou uma história engraçada {dele}. Todos riram e choraram."],
    ["Se despedir sem ninguém por perto", { f: 2 }, "Você foi mais tarde, com calma, e agradeceu."]], { chamada: true }),
  E("encontro", 0, 0, "💘 Encontro às cegas", "", [
    ["Seguir sem compromisso", { f: 1 }, "Foi um café simpático e só."],
    ["Chamar para sair de novo", { x: "namorar" }, ""]], { chamada: true }),
  E("casamento", 0, 0, "💒 {nome} disse SIM!", "Agora é decidir como vai ser a festa.", [
    ["Só no cartório", { x: "casa", f: 8, v: 6 }, "Vocês assinaram, comeram pastel e foram muito felizes."],
    ["Festa no quintal", { custo: 6000, d: -6000, x: "casa", f: 13, v: 10 }, "Teve churrasco, choro e um tio no microfone."],
    ["Festão inesquecível", { custo: 50000, d: -50000, x: "casa", f: 18, v: 14 }, "Trezentos convidados. Você conhecia uns cem."]], { chamada: true }),
  E("curso", 0, 0, "🎓 Qual curso?", "Escolha com carinho: o diploma abre vagas só dele.", [], { chamada: true, cursos: true }),
  E("particular", 0, 0, "📩 Não foi desta vez", "Você não passou na pública. Uma faculdade particular oferece a vaga por R$ 9.000 por ano.", [
    ["Tentar de novo ano que vem", { i: 5 }, "Você comprou apostilas e colou um plano na parede."],
    ["Entrar na particular", { x: "particular" }, "Matrícula feita. As mensalidades começam no ano que vem."],
    ["Pedir que a família ajude a pagar", { sorte: 50 }, [{ x: "bolsaPais", f: 6 }, "A família se juntou e vai pagar tudo. Capricha!"], [{ f: -4 }, "Não cabia no orçamento deles."]]], { chamada: true }),
  E("formatura", 0, 0, "🎓 Diploma na mão", "Chapéu para o alto! Você se formou. O que vem agora?", [
    ["Procurar vaga na área", { x: "empregoArea" }, ""],
    ["Descansar um pouco antes", { f: 9 }, "Você dormiu por três semanas. Merecido."],
    ["Abrir uma empresa", { x: "empresa" }, "Você transformou o TCC em negócio."]], { chamada: true }),
];
