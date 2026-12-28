"use strict";
// Vida pessoal do Vida em Sociedade: família, bichos, amor, trabalho e escolhas do ano.
const R = require("./rules"), D = require("./dados-vida"), EVENTOS = require("./eventos-vida");
const { aleatorio, chance, limitar, escolher, moeda } = R;
const { vivos, papel } = D;
function exige(cond, msg) { if (!cond) { const e = new Error(msg); e.status = 400; throw e; } }
const primeiro = (x) => (x.tipo === "pet" ? x.nome : x.nome.split(" ")[0]);
const JEITOS = ["calmo", "brincalhao", "exigente", "generoso", "sensivel"];
const NOMES_PET = ["Paçoca", "Pipoca", "Farofa", "Bolinha", "Feijão", "Mel", "Thor", "Luna", "Nescau", "Amora", "Bidu", "Tapioca", "Fumaça", "Jujuba", "Cuscuz", "Panqueca"];

/* ---------- Pessoas ---------- */
function pessoa(p, tipo, dados = {}) {
  const genero = dados.genero || escolher(["m", "f"]);
  const x = { id: p.proxPessoa++, tipo, genero, nome: escolher(genero === "f" ? R.NOMES_MAE : R.NOMES_PAI), idade: 0, vivo: true, vinculo: aleatorio(45, 75), jeito: escolher(JEITOS), ...dados };
  p.familia.push(x);
  return x;
}
function pet(p, especie, nome, vinculo = 60) {
  const e = D.ESPECIES.find((e) => e.id === especie);
  return pessoa(p, "pet", { especie, genero: escolher(["m", "f"]), nome: limparNome(nome) || escolher(NOMES_PET), idade: 0, vinculo, saude: 90, fim: aleatorio(...e.vida) });
}
function limparNome(n) { return String(n ?? "").replace(/[<>{}]/g, "").replace(/\s+/g, " ").trim().slice(0, 18); }

// Cria o que faltar, inclusive em salas salvas antes desta versão.
function garantir(p) {
  if (!p.humano || p.familia) return p;
  Object.assign(p, { familia: [], proxPessoa: 1, notas: aleatorio(50, 75), desempenho: 50, nivel: 0, clube: null, musica: 0, seguidores: 0, carteira: false, curso: null, diplomas: [], problemas: [], mensalidade: false, vagas: [], evento: null, vistos: {}, ultimo: null, numUltimo: 0, casadoCom: null });
  const a = p.idade, idPai = aleatorio(20, 40);
  pessoa(p, "pai", { genero: "m", nome: p.pai, idade: idPai + a, vinculo: aleatorio(55, 85), renda: aleatorio(1, 5) });
  pessoa(p, "mae", { genero: "f", nome: p.mae, idade: Math.max(18, idPai + aleatorio(-6, 4)) + a, vinculo: aleatorio(60, 90), renda: aleatorio(1, 5) });
  if (a < 30) for (let i = 0; i < aleatorio(1, 3); i++) pessoa(p, "avo", { idade: idPai + aleatorio(22, 32) + a, vinculo: aleatorio(55, 90), renda: aleatorio(1, 4) });
  if (chance(45)) pessoa(p, "irmao", { idade: aleatorio(1, 9) + a });
  if (chance(35)) pet(p, escolher(["cachorro", "cachorro", "gato"]), "", 55).idade = aleatorio(0, 4);
  if (p.decisao) { const m = EVENTOS.find((e) => e.marco && e.de === a); if (m) p.evento = { id: m.id }; else p.decisao = false; }
  p.vagas = sortearVagas(p);
  return p;
}
function apresentar(p) {
  const l = [], irmaos = vivos(p, "irmao"), avos = vivos(p, "avo"), pets = vivos(p, "pet");
  for (const x of irmaos) l.push(`Tenho ${x.genero === "f" ? "uma irmã" : "um irmão"}, ${primeiro(x)}, de ${x.idade} ${x.idade === 1 ? "ano" : "anos"}.`);
  if (avos.length) l.push(`Na maternidade também estavam ${avos.map((x) => `${papel(x).toLowerCase()} ${primeiro(x)}`).join(" e ")}.`);
  for (const x of pets) l.push(`E a casa já tinha dono: ${primeiro(x)}, ${x.genero === "f" ? "a" : "o"} ${papel(x).toLowerCase()} da família.`);
  return l;
}

/* ---------- Efeitos ---------- */
function mudar(p, e = {}, x) {
  if (e.f) p.felicidade = limitar(p.felicidade + e.f);
  if (e.s) p.saude = limitar(p.saude + e.s);
  if (e.i) p.inteligencia = limitar(p.inteligencia + e.i);
  if (e.a) p.aparencia = limitar(p.aparencia + e.a);
  if (e.n) p.notas = limitar(p.notas + e.n);
  if (e.w) p.desempenho = limitar(p.desempenho + e.w);
  if (e.d) p.dinheiro += e.d;
  if (e.v && x) x.vinculo = limitar(x.vinculo + e.v);
}
const todos = (p, tipos, v) => vivos(p, ...tipos).forEach((x) => { x.vinculo = limitar(x.vinculo + v); });
function texto(t, x) {
  if (!x) return t.replace(/\{o\}/g, "o");
  const f = x.genero === "f", poss = x.tipo === "pet" ? "" : (f ? "sua " : "seu ") + papel(x).toLowerCase();
  const m = { nome: primeiro(x), papel: poss, Papel: poss.charAt(0).toUpperCase() + poss.slice(1), ele: f ? "ela" : "ele", dele: f ? "dela" : "dele", o: f ? "a" : "o" };
  return t.replace(/\{(\w+)\}/g, (_, k) => m[k] ?? "");
}
function foto(p) { return { f: p.felicidade, s: p.saude, i: p.inteligencia, a: p.aparencia, d: p.dinheiro, n: p.notas, w: p.desempenho }; }
// Mostra na tela o resultado e o que mudou.
function resultado(p, antes, titulo, msg, x, vAntes) {
  const depois = foto(p), efeitos = [];
  const nomes = { f: "Felicidade", s: "Saúde", i: "Inteligência", a: "Aparência", n: "Notas", w: "Desempenho" };
  for (const k in nomes) {
    if (k === "n" && !(p.idade >= 6 && p.idade < 18)) continue;
    if (k === "w" && !p.salario) continue;
    if (depois[k] !== antes[k]) efeitos.push([nomes[k], depois[k] - antes[k]]);
  }
  if (depois.d !== antes.d) efeitos.push(["Dinheiro", depois.d - antes.d]);
  if (x && x.vinculo !== vAntes) efeitos.push([`Vínculo com ${primeiro(x)}`, x.vinculo - vAntes]);
  p.ultimo = { n: ++p.numUltimo, titulo, texto: msg, efeitos };
}
function novoAmigo(p) {
  if (vivos(p, "amigo").length >= 6) return null;
  return pessoa(p, "amigo", { idade: Math.max(3, p.idade + aleatorio(-2, 2)), vinculo: aleatorio(45, 65) });
}
function chamar(p, id, x) { p.evento = { id, pessoa: x?.id }; p.decisao = true; }
function empregar(p, v) {
  Object.assign(p, { caminho: "trabalho", profissao: v.nome, cargo: v.nome, salario: v.salario, estudando: false, faculdadeInicio: null, desempenho: 50, nivel: 0, atividadeFixa: `trabalhando como ${v.nome.toLowerCase()}` });
  p.atividade = p.atividadeFixa;
}
function semTrabalho(p, nome = "Procurando emprego") { Object.assign(p, { caminho: null, profissao: nome, salario: 0, estudando: false, faculdadeInicio: null, atividadeFixa: null }); }
function matricular(p, curso, mensalidade) {
  Object.assign(p, { caminho: "faculdade", estudando: true, faculdadeInicio: p.idade, curso: curso.id, mensalidade, salario: 0, profissao: `Estudante de ${curso.nome}`, atividadeFixa: "estudando na faculdade", atividade: "estudando na faculdade" });
}
function melhorVaga(p, soArea) {
  const boas = D.EMPREGOS.filter((v) => !D.motivoVaga(p, v) && (!soArea || (v.curso && p.diplomas.includes(v.curso)))).sort((a, b) => b.salario - a.salario);
  return boas.length ? escolher(boas.slice(0, 3)) : null;
}
const ESPECIAIS = {
  mimaMae: (p) => todos(p, ["mae"], 10), mimaPai: (p) => todos(p, ["pai"], 10), mimaAvo: (p) => todos(p, ["avo"], 8),
  paisMais: (p) => todos(p, ["pai", "mae"], 6), paisBravos: (p) => todos(p, ["pai", "mae"], -7),
  familiaMais: (p) => todos(p, D.FAMILIA, 5), familiaMenos: (p) => todos(p, D.FAMILIA, -7), amigosMais: (p) => todos(p, ["amigo"], 8),
  novoAmigo(p, x, msg) { const a = novoAmigo(p); return a ? `${msg} ${primeiro(a)} entrou para as suas amizades.` : msg; },
  novoIrmao(p, x, msg) { const b = pessoa(p, "irmao", { idade: 0, vinculo: 65 }); return `${msg} Nasceu ${primeiro(b)}!`; },
  novoIrmaoRaiva(p, x, msg) { const b = pessoa(p, "irmao", { idade: 0, vinculo: 35 }); return `${msg} Nasceu ${primeiro(b)}.`; },
  ganhaCachorro(p, x, msg) { const c = pet(p, "cachorro", "", 80); return `${msg} O nome ficou ${c.nome}. Dá para trocar em Família.`; },
  ganhaCelular(p) { p.bens.push("Celular novo"); },
  petVolta() {}, musica(p) { p.musica += 12; },
  curso(p) { chamar(p, "curso"); },
  emprego(p) { const v = melhorVaga(p); if (!v) return "Nenhuma vaga serviu desta vez. Tente em Atividades › Trabalho."; empregar(p, v); return `A vaga é sua: ${v.nome}, ganhando ${moeda(v.salario)} por ano!`; },
  empregoArea(p) { const v = melhorVaga(p, true) || melhorVaga(p); if (!v) return "Nenhuma vaga desta vez. Veja as próximas em Atividades › Trabalho."; empregar(p, v); return `O diploma valeu: você agora é ${v.nome} e ganha ${moeda(v.salario)} por ano!`; },
  empresa(p) { semTrabalho(p); Object.assign(p, { caminho: "empresa", profissao: "Empresário", atividadeFixa: "tocando a empresa" }); },
  sair(p) { p.moraFora = true; },
  particular(p) { matricular(p, D.CURSOS.find((c) => c.id === p.curso), true); },
  bolsaPais(p) { matricular(p, D.CURSOS.find((c) => c.id === p.curso), false); todos(p, ["pai", "mae"], 4); },
  namorar(p) {
    const c = p.evento0.candidato, x = pessoa(p, "parceiro", { ...c, casado: false, vinculo: aleatorio(50, 65) });
    p.felicidade = limitar(p.felicidade + 9);
    return `Teve segundo encontro, terceiro, quarto… Você e ${primeiro(x)} estão namorando!`;
  },
  casa(p, x, msg, feed) { x.casado = true; feed(`💒 ${p.nome} se casou com ${primeiro(x)}!`); },
};

/* ---------- Escolhas do ano ---------- */
const doEvento = (p) => (p.evento?.pessoa ? p.familia.find((x) => x.id === p.evento.pessoa) : null);
function serve(p, e, x) {
  return (!e.com || (x.vivo && e.com.includes(x.tipo) && (!e.especies || e.especies.includes(x.especie)) && (!["amigo", "filho"].includes(x.tipo) || x.idade >= 3 || e.id === "filho-febre"))) && (!e.se || e.se(p, D, x));
}
function sortear(p) {
  p.evento = null;
  if (p.presoAte > p.idade) return false;
  const marco = EVENTOS.find((e) => e.marco && p.idade === e.de && (!e.se || e.se(p, D)));
  if (marco) { p.evento = { id: marco.id }; return true; }
  if (chance(12)) return false;
  const lista = [];
  for (const e of EVENTOS) {
    if (e.marco || e.chamada || p.idade < e.de || p.idade > e.ate) continue;
    if (e.id in p.vistos && p.idade - p.vistos[e.id] < 14) continue;
    if (e.emprego && !(p.salario > 0 && p.caminho === "trabalho")) continue;
    if (e.com) { const c = p.familia.filter((x) => serve(p, e, x)); if (c.length) lista.push([e, escolher(c)]); }
    else if (serve(p, e)) lista.push([e, null]);
  }
  if (!lista.length) return false;
  const [e, x] = escolher(lista.flatMap((par) => Array(par[0].peso || 1).fill(par)));
  p.vistos[e.id] = p.idade;
  p.evento = { id: e.id, pessoa: x?.id };
  return true;
}
function opcoesCurso(p) {
  const ordem = D.CURSOS.map((c) => ({ c, pct: chanceCurso(p, c) }));
  return ordem.map(({ c, pct }) => ({ curso: c, rotulo: `${c.nome} (${c.anos} anos)`, nota: `Chance de passar: ${pct}%` }));
}
const chanceCurso = (p, c) => Math.max(5, Math.min(97, Math.round(62 + (p.inteligencia * 0.75 + p.notas * 0.25 - c.int) * 1.7)));
function decisaoAtual(p) {
  const e = p.evento && EVENTOS.find((e) => e.id === p.evento.id);
  if (!e) return null;
  const x = doEvento(p);
  if (e.cursos) return { id: `${p.idade}:${e.id}`, titulo: e.titulo, texto: e.texto, opcoes: opcoesCurso(p).map(({ rotulo, nota }) => ({ rotulo, nota })) };
  return {
    id: `${p.idade}:${e.id}`, titulo: texto(e.titulo, x), texto: p.evento.texto || texto(e.texto, x),
    opcoes: e.opcoes.map(([rotulo, ef]) => ({ rotulo: texto(rotulo, x), nota: ef.custo ? moeda(ef.custo) : "", trava: !!(ef.custo && p.dinheiro < ef.custo) })),
  };
}
function decidir(p, idx, feed) {
  const e = p.evento && EVENTOS.find((e) => e.id === p.evento.id);
  exige(p.decisao && e, "Não há uma escolha pendente.");
  const antes = foto(p), x = doEvento(p), vAntes = x?.vinculo, titulo = texto(e.titulo, x);
  let msg;
  if (e.cursos) {
    const op = Number.isInteger(idx) && opcoesCurso(p)[idx];
    exige(op, "Escolha inválida.");
    p.evento = null; p.decisao = false; p.curso = op.curso.id;
    if (chance(chanceCurso(p, op.curso))) { matricular(p, op.curso, false); p.felicidade = limitar(p.felicidade + 10); msg = `Seu nome está na lista! Você passou em ${op.curso.nome}, na pública.`; }
    else { chamar(p, "particular"); msg = `Você não passou em ${op.curso.nome} desta vez.`; }
  } else {
    const op = Number.isInteger(idx) && e.opcoes[idx];
    exige(op, "Escolha inválida.");
    exige(!op[1].custo || p.dinheiro >= op[1].custo, "Saldo insuficiente.");
    let ef = op[1];
    msg = op[2];
    if (ef.sorte) [ef, msg] = chance(ef.sorte) ? op[2] : op[3];
    msg = texto(msg || "", x);
    p.evento0 = p.evento; p.evento = null; p.decisao = false;
    mudar(p, ef, x);
    if (ef.x) msg = ESPECIAIS[ef.x](p, x, msg, feed) || msg;
    delete p.evento0;
  }
  resultado(p, antes, titulo, msg, x, vAntes);
  p.atividade = R.atividadeAleatoria(p);
  return `${titulo}: ${msg}`;
}

/* ---------- Conversas, carinho e encrenca com cada pessoa ---------- */
const ASSUNTOS = ["o sentido da vida", "se bolacha é biscoito", "futebol", "aquela novela", "sonhos esquisitos", "o preço do tomate", "vida em outros planetas", "histórias de quando eram menores", "o que fariam se ganhassem na loteria", "música boa", "planos para o futuro"];
const PASSEIOS = ["foram ao cinema", "andaram de bicicleta na orla", "fizeram um bolo que não cresceu", "montaram um quebra-cabeça de mil peças", "foram à feira comer pastel", "jogaram baralho até tarde", "viram o pôr do sol na praia", "maratonaram uma série inteira"];
const ELOGIOS = ["o abraço", "a risada", "a paciência", "a coragem", "o jeito de contar histórias", "o cheiro da comida", "o corte de cabelo"];
const PECAS = ["trocou o açúcar pelo sal", "colou uma moeda no chão", "se escondeu no armário e gritou “bu”", "embrulhou o sapato em papel-alumínio", "mudou a hora de todos os relógios", "botou uma barata de plástico na gaveta"];
const BRIGAS = ["quem deixou a luz acesa", "política do condomínio", "o último pedaço de pizza", "uma mensagem visualizada e não respondida", "o volume da televisão", "uma dívida de R$ 12"];
const PRESENTES = ["uma caneca personalizada", "um livro", "um perfume", "uma caixa de bombons", "um cobertor quentinho", "uma camiseta do time", "um porta-retrato com foto de vocês"];
const ACOES = {
  sorrir: () => [{ f: 3, v: 7 }, "Você abriu um sorriso sem dentes. {nome} derreteu."],
  chorar: () => [{ f: -1, v: -3 }, "Você chorou até {nome} descobrir que era só sono."],
  conversar: (p, x, bem) => bem ? [{ f: 3, v: aleatorio(4, 8) }, `Você e {nome} conversaram sobre ${escolher(ASSUNTOS)}.`] : [{ v: -3 }, `Você puxou conversa sobre ${escolher(ASSUNTOS)}. {nome} não estava a fim.`],
  tempo: (p, x, bem) => bem ? [{ f: 5, v: aleatorio(6, 11) }, `Você e {nome} ${escolher(PASSEIOS)}.`] : [{ f: -1, v: 1 }, "Vocês combinaram de sair, mas {nome} passou o tempo todo no celular."],
  abracar: (p, x) => x.vinculo > 20 ? [{ f: 4, v: 5 }, "Foi daqueles abraços demorados. {nome} não queria soltar."] : [{ f: -3, v: -2 }, "{nome} ficou parad{o} como um poste."],
  elogiar: (p, x, bem) => bem ? [{ f: 2, v: aleatorio(4, 8) }, `Você elogiou ${escolher(ELOGIOS)} {dele}. {nome} ficou sem jeito e adorou.`] : [{ v: -2 }, "{nome} achou que era ironia."],
  ajudar: () => [{ f: -1, i: 1, v: 9 }, escolher(["Você lavou a louça sem ninguém pedir. {nome} tirou foto para provar.", "Você varreu a casa inteira. {nome} ficou de boca aberta.", "Você ajudou {nome} no almoço e só queimou o arroz."])],
  conselho: (p, x) => x.vinculo > 30 ? [{ i: 3, f: 2, v: 5 }, escolher(["“Não decida nada com fome”, disse {nome}. Fazia sentido.", "{nome} ouviu tudo e disse: “respira, e faz o próximo passo só”.", "“Quem tem pressa come cru”, disse {nome}, servindo comida crua."])] : [{ f: -2 }, "{nome} respondeu “sei lá” e mudou de assunto."],
  dinheiro(p, x) {
    let pct = x.vinculo - (x.jeito === "exigente" ? 25 : 5) + (x.jeito === "generoso" ? 25 : 0);
    const base = p.idade < 12 ? 20 : p.idade < 18 ? 120 : 700;
    if (!chance(pct)) return [{ v: -5, f: -2 }, escolher(["{nome} abriu a carteira. Saiu uma mosca.", "“Dinheiro não dá em árvore”, disse {nome}.", "{nome} respondeu com uma aula sobre economia."])];
    const g = Math.round(base * aleatorio(1, 4) * (x.renda || 2) / 2);
    return [{ d: g, v: -2, f: 3 }, `{nome} deu ${moeda(g)} e pediu para você gastar com juízo.`];
  },
  festa: (p, x) => chance(x.vinculo - (x.jeito === "exigente" ? 30 : 10)) ? [{ f: 10, v: 2 }, "{nome} deixou, com hora para voltar. Você chegou dois minutos antes."] : [{ f: -5, v: -3 }, "“Pergunta para a sua família se eu nasci ontem”, disse {nome}. Era um não."],
  presentear: (p, x) => [{ f: 4, v: aleatorio(8, 14) }, `Você deu ${escolher(PRESENTES)} para {nome}. ${chance(80) ? "Olhos brilhando." : "Era repetido, mas valeu a intenção."}`],
  jantar: () => [{ f: 6, v: aleatorio(8, 13) }, escolher(["Massa, vela e um garçom que cantava. {nome} amou.", "Vocês dividiram a sobremesa. {nome} comeu mais que a metade.", "O restaurante estava lotado, então virou cachorro-quente na praça. Perfeito."])],
  licao: () => [{ i: 2, v: 8 }, "Você explicou fração usando pizza. {nome} entendeu e ficou com fome."],
  mesada: () => [{ v: 9, f: 2 }, "{nome} ganhou a mesada e gastou tudo em figurinha."],
  bronca: (p, x) => x.jeito === "sensivel" ? [{ v: -10, f: -3 }, "{nome} chorou no quarto. Talvez tenha sido demais."] : [{ v: -4, i: 1 }, "{nome} ouviu até o fim e prometeu melhorar."],
  peca: (p, x) => x.jeito === "brincalhao" || chance(50) ? [{ f: 8, v: 5 }, `Você ${escolher(PECAS)}. {nome} riu até perder o ar.`] : [{ f: 3, v: -8 }, `Você ${escolher(PECAS)}. {nome} não achou graça nenhuma.`],
  discutir: (p) => chance(35 + p.inteligencia / 4) ? [{ f: 2, v: -7 }, `Vocês discutiram sobre ${escolher(BRIGAS)}. Você ganhou, mas {nome} ficou de bico.`] : [{ f: -5, v: -10 }, `Vocês discutiram sobre ${escolher(BRIGAS)}. {nome} tinha razão, e foi o pior.`],
  ofender: (p, x) => [{ f: chance(50) ? 2 : -4, v: aleatorio(-22, -13) }, escolher(["Você chamou {nome} de “pé de chinelo furado”. Doeu.", "Você disse que {nome} tem o carisma de um boleto. Silêncio total.", "Você soltou uma ofensa pesada. {nome} saiu sem responder."])],
  desculpa: (p, x) => chance(45 + x.vinculo / 2 + (x.jeito === "calmo" ? 20 : 0)) ? [{ f: 5, v: 16 }, "Você pediu desculpas de verdade. {nome} aceitou e vocês recomeçaram."] : [{ f: -3, v: 2 }, "{nome} disse que ainda precisa de um tempo."],
  casar(p, x) { if (chance(x.vinculo * 1.1 - 5)) { chamar(p, "casamento", x); return [{ d: -0, v: 5, f: 10 }, "Você se ajoelhou, a aliança quase caiu no bueiro, e {nome} disse SIM!"]; } return [{ f: -14, v: -10 }, "{nome} ficou em silêncio e disse: “acho que ainda não”."]; },
  filho(p, x, bem, feed) {
    if (x.vinculo < 40) return [{ f: -3, v: -2 }, "{nome} acha que ainda não é a hora."];
    const gemeos = chance(4), n = gemeos ? 2 : 1, b = [];
    for (let i = 0; i < n; i++) b.push(pessoa(p, "filho", { idade: 0, vinculo: aleatorio(75, 95) }));
    feed(`👶 A família de ${p.nome} cresceu!`);
    return [{ f: 14, v: 8, s: -2 }, gemeos ? `Surpresa: são dois! ${b.map(primeiro).join(" e ")} chegaram à família.` : `${primeiro(b[0])} chegou à família! Dá para trocar o nome tocando no perfil.`];
  },
  terminar(p, x, bem, feed) {
    if (x.casado) { const parte = Math.max(0, Math.round(p.dinheiro * aleatorio(25, 50) / 100)); p.dinheiro -= parte; feed(`💔 ${p.nome} se divorciou.`); sair(p, x); todos(p, ["filho"], -12); return [{ f: -14 }, `O divórcio saiu. {nome} ficou com ${moeda(parte)} e a cafeteira.`]; }
    sair(p, x); return [{ f: x.vinculo > 60 ? -10 : 2 }, "Vocês terminaram. {nome} devolveu seu moletom."];
  },
  afastar(p, x) { sair(p, x); return [{ f: -3 }, "Você e {nome} pararam de se falar."]; },

  carinho: (p, x) => [{ f: 4, v: 6 }, x.especie === "tartaruga" ? "{nome} esticou o pescoço. É o máximo de emoção que existe." : x.especie === "gato" && chance(30) ? "{nome} aceitou três carinhos. No quarto, mordeu." : "{nome} fechou os olhos e pediu mais."],
  brincar: (p, x) => [{ f: 6, s: 1, v: 8 }, ({ cachorro: "{nome} trouxe a bolinha 47 vezes.", gato: "{nome} venceu a caixa de papelão por nocaute.", hamster: "{nome} bateu o recorde da rodinha.", papagaio: "{nome} imitou sua risada. Assustador.", tartaruga: "Vocês apostaram corrida. Demorou a tarde toda.", cavalo: "Vocês galoparam até o fim do pasto.", coelho: "{nome} deu pulinhos pela sala inteira.", porquinho: "{nome} achou todas as maçãs escondidas." })[x.especie]],
  passear: (p, x) => [{ f: 5, s: 3, v: 7 }, x.especie === "gato" ? "Você colocou coleira no gato. Quem passeou foi você." : "{nome} cumprimentou o bairro inteiro."],
  petisco: () => [{ f: 2, v: 5 }, "{nome} engoliu sem mastigar e olhou como se nunca tivesse comido."],
  banho: (p, x) => [{ v: x.especie === "gato" ? -5 : 2, f: 3 }, x.especie === "gato" ? "Você saiu com mais arranhões que espuma." : "{nome} se chacoalhou e você também tomou banho."],
  treinar(p, x) { if (chance(45 + p.inteligencia / 3)) { x.truques = (x.truques || 0) + 1; return [{ f: 6, v: 6 }, `{nome} aprendeu a ${escolher(["dar a pata", "rolar", "fingir de morto", "abrir a porta", "buscar o chinelo", "girar no lugar"])}!`]; } return [{ f: 1, v: 3 }, "{nome} só aprendeu a pedir petisco."]; },
  veterinario(p, x) { const ruim = x.saude < 60; x.saude = 100; return [{ v: 2, f: 3 }, ruim ? "O veterinário descobriu o problema a tempo. {nome} já está bem melhor." : "Está tudo em ordem. {nome} ganhou um biscoito pela coragem."]; },
  doar(p, x) { sair(p, x); return [{ f: -10 }, "{nome} foi morar com uma família que tem quintal. A casa ficou quieta."]; },
};
function sair(p, x) { p.familia = p.familia.filter((y) => y !== x); }
function comPessoa(p, idPessoa, acaoId, nome, feed) {
  const x = p.familia.find((x) => x.id === idPessoa), a = D.ACOES_PESSOA.find((a) => a.id === acaoId);
  exige(x && a, "Pessoa ou ação inválida.");
  exige(!p.decisao, "Resolva a escolha do ano antes.");
  const m = D.motivoPessoa(p, x, a);
  exige(!m, m);
  if (a.id === "nome") {
    const novo = limparNome(nome);
    exige(novo, "Digite um nome.");
    const velho = primeiro(x); x.nome = novo;
    p.ultimo = { n: ++p.numUltimo, titulo: "🏷️ Nome novo", texto: `${velho} agora se chama ${novo}.`, efeitos: [] };
    return p.ultimo.texto;
  }
  const antes = foto(p), v0 = x.vinculo;
  const usadas = p.feitas.filter((f) => f.startsWith(`p${x.id}:`)).length;
  p.feitas.push(`p${x.id}:${a.id}`);
  if (a.custo && p.dinheiro >= a.custo && !(a.pais && D.temPais(p))) p.dinheiro -= a.custo;
  const bem = chance(55 + x.vinculo * 0.45);
  const [ef, t] = ACOES[a.id](p, x, bem, feed);
  // Repetir muita coisa com a mesma pessoa no ano rende menos.
  mudar(p, usadas >= 3 ? { ...ef, v: ef.v > 0 ? Math.ceil(ef.v / 2) : ef.v, f: ef.f > 0 ? 1 : ef.f } : ef, x);
  const msg = texto(t, x);
  resultado(p, antes, `${a.emoji} ${a.nome}`, msg, x, v0);
  return msg;
}

/* ---------- Atividades ---------- */
const PROBLEMAS = [["uma alergia chata", 3], ["dor nas costas", 4], ["enxaqueca", 4], ["uma gripe forte", 5], ["um dente inflamado", 5], ["pressão alta", 7], ["pneumonia", 10]];
const FEITOS = {
  estudar: (p) => [{ i: aleatorio(2, 6), n: aleatorio(5, 11), f: -2 }, escolher(["Você estudou com vontade. Até a matéria difícil fez sentido.", "Você fez resumos coloridos e, por incrível que pareça, leu todos."])],
  biblioteca: () => [{ i: aleatorio(1, 4), f: 3 }, `Você leu ${escolher(["um mistério e descobriu o culpado na página 30", "um romance e chorou no ônibus", "um livro sobre polvos. Eles têm três corações", "uma aventura espacial de 600 páginas", "um livro de receitas e ficou com fome"])}.`],
  "matar-aula": (p) => { if (chance(55)) return [{ f: 8, n: -7 }, "Você passou a tarde na praça. Ninguém notou."]; todos(p, ["pai", "mae"], -7); return [{ f: -4, n: -9 }, "Você deu de cara com o diretor na padaria."]; },
  colega: (p) => { const a = chance(65) && novoAmigo(p); return a ? [{ f: 6 }, `Você e ${primeiro(a)} descobriram que gostam das mesmas coisas. Nova amizade!`] : [{ f: -1 }, "A conversa morreu no “e aí, beleza?”."]; },
  clube: (p) => { p.clube = escolher(["time de futebol", "teatro", "xadrez", "banda", "jornal da escola", "robótica"]); novoAmigo(p); return [{ f: 7, i: 2, s: p.clube === "time de futebol" ? 4 : 0 }, `Você entrou para: ${p.clube}. E já fez amizade por lá.`]; },
  faculdade: (p) => { chamar(p, "curso"); return [{}, "Inscrição feita. Agora escolha o curso."]; },
  trancar: (p) => { semTrabalho(p); p.mensalidade = false; return [{ f: 3 }, "Você largou o curso. Seus pais respiraram fundo."]; },
  bico: (p) => { const g = p.idade < 18 ? aleatorio(150, 900) : aleatorio(400, 2800); return [{ d: g, f: -1 }, `Você ${escolher(["passeou com oito cachorros de uma vez", "montou móveis e sobraram três parafusos", "entregou panfletos fantasiado de coxinha", "consertou computadores do bairro", "vendeu bolo no pote"])} e ganhou ${moeda(g)}.`]; },
  caprichar: () => [{ w: aleatorio(8, 15), f: -3 }, "Você entregou tudo antes do prazo. A chefia percebeu."],
  aumento: (p) => { if (chance(p.desempenho - 15)) { const s = Math.round(p.salario * aleatorio(6, 14) / 100); p.salario += s; return [{ f: 8, w: -5 }, `Aumento aprovado: mais ${moeda(s)} por ano!`]; } return [{ f: -5, w: -3 }, "“Vamos ver no próximo semestre”, disseram. Você já ouviu isso."]; },
  chefia: (p) => (chance(65) ? [{ w: 7, f: 2 }, "Vocês descobriram que torcem para o mesmo time."] : [{ w: -5, f: -2 }, "Você derramou café na planilha impressa."]),
  demissao: (p) => { const c = p.profissao; semTrabalho(p); return [{ f: 5 }, `Você deixou o emprego de ${c}. Levou a caneca.`]; },
  empreender: (p) => { ESPECIAIS.empresa(p); return [{ f: 6 }, `Você abriu ${escolher(["uma pastelaria", "uma loja de camisetas", "um aplicativo de caronas", "uma barbearia", "um estúdio de jogos", "uma marca de açaí"])}. Agora é fazer crescer!`]; },
  fechar: (p) => { semTrabalho(p); return [{ f: -4 }, "Você fechou as portas e guardou a placa de lembrança."]; },
  aposentar: (p) => { p.salario = Math.round(p.salario / 2); p.caminho = "aposentado"; p.profissao = "Aposentado"; p.atividadeFixa = null; return [{ f: 14 }, `Você se aposentou com ${moeda(p.salario)} por ano. O despertador foi aposentado junto.`]; },
  exercicio: () => [{ s: aleatorio(3, 7), a: aleatorio(1, 4), f: 1 }, escolher(["Você correu todo sábado. Quase todo.", "Você treinou firme o ano inteiro.", "Você trocou o elevador pela escada."])],
  meditar: () => [{ f: aleatorio(4, 8), s: 2 }, "Você aprendeu a respirar antes de responder mensagem."],
  medico: (p) => { if (!p.problemas.length) return [{ s: 3 }, "Exames em dia. Ordem médica: beber mais água."]; const t = p.problemas.join(" e "), curou = chance(88); if (curou) p.problemas = []; return curou ? [{ s: 14, f: 5 }, `Você tratou ${t} e já se sente bem melhor.`] : [{ s: 3, f: -3 }, `O tratamento de ${t} vai levar mais um tempo.`]; },
  salao: () => (chance(72) ? [{ a: aleatorio(3, 8), f: 4 }, "Você saiu do salão se olhando em toda vitrine."] : [{ a: -5, f: -4 }, "Você pediu “só as pontinhas”. Foi de boné por um mês."]),
  terapia: () => [{ f: aleatorio(9, 15), i: 1 }, "Você falou o que guardava há anos. Saiu mais leve."],
  amigos: (p) => { todos(p, ["amigo"], 5); return [{ f: aleatorio(4, 9) }, escolher(["A turma jogou até o síndico reclamar.", "Vocês riram tanto que doeu a barriga.", "Saiu um campeonato de videogame valendo a louça."])]; },
  cinema: () => [{ f: 6 }, escolher(["O filme era ruim. A pipoca, excelente.", "Você chorou no final e culpou o ar-condicionado.", "Alguém atendeu o celular. O cinema inteiro vaiou."])],
  praia: () => (chance(85) ? [{ f: 7, s: 2 }, "Mar calmo, milho quente e areia até na alma."] : [{ f: 2, a: -3 }, "Você esqueceu o protetor e virou um camarão."]),
  viajar: () => [{ f: aleatorio(10, 17), i: 2 }, `Você viajou para ${escolher(["Lisboa e comeu 31 pastéis de nata", "Salvador e aprendeu a dançar", "Tóquio e se perdeu numa estação por três horas", "Gramado e comprou chocolate demais", "Buenos Aires e chorou com um tango", "Fernando de Noronha e nadou com golfinhos", "o Egito e um camelo cuspiu em você"])}.`],
  musica: (p) => { const antes = p.musica; p.musica = Math.min(100, p.musica + aleatorio(7, 13)); if (p.musica >= 70 && chance(35)) { const g = aleatorio(4000, 60000); return [{ f: 10, d: g }, `Sua música tocou no rádio e rendeu ${moeda(g)}!`]; } return [{ f: 5, i: 1 }, antes < 20 ? "Seus dedos doem, mas já sai meia música." : `Você está cada vez melhor. Habilidade: ${p.musica}/100.`]; },
  video(p) { const viral = chance(9 + p.aparencia / 12), n = viral ? aleatorio(8000, 250000) : aleatorio(5, 400); p.seguidores += n; const g = p.idade >= 16 && p.seguidores > 10000 ? Math.round(p.seguidores * aleatorio(3, 9) / 100) : 0; return [{ f: viral ? 12 : 2, d: g }, `${viral ? "VIRALIZOU!" : "O vídeo teve a sua família de audiência."} Mais ${n.toLocaleString("pt-BR")} seguidores${g ? ` e ${moeda(g)} em publicidade` : ""}. Total: ${p.seguidores.toLocaleString("pt-BR")}.`]; },
  doar: () => [{ f: aleatorio(6, 10) }, escolher(["Você ajudou no sopão do bairro.", "Você pintou a creche. E a própria roupa.", "Você ensinou informática para um grupo de avós."])],
  conhecer(p) {
    const genero = escolher(["m", "f"]);
    const c = { genero, nome: escolher(genero === "f" ? R.NOMES_MAE : R.NOMES_PAI), idade: Math.max(18, p.idade + aleatorio(-4, 4)), jeito: escolher(JEITOS), oficio: escolher(["trabalha com plantas", "dá aula de história", "conserta bicicletas", "estuda astronomia", "tem uma padaria", "desenha quadrinhos", "trabalha no porto", "cuida de um canil"]) };
    return candidato(p, c);
  },
  "adotar-filho": (p) => { const x = pessoa(p, "filho", { idade: aleatorio(0, 9), vinculo: aleatorio(55, 80) }); return [{ f: 15 }, `${primeiro(x)}, ${x.idade ? `de ${x.idade} ${x.idade === 1 ? "ano" : "anos"}` : "com poucos dias de vida"}, agora tem um lar. O seu.`]; },
  reuniao: (p) => { const ok = chance(78); todos(p, [...D.FAMILIA, "filho", "parceiro"], ok ? 7 : -4); return ok ? [{ f: 8 }, "Teve pão de alho, pagode e ninguém brigou. Um milagre."] : [{ f: -3 }, "Choveu, a carne queimou e discutiram sobre herança."]; },
  "morar-fora": (p) => { p.moraFora = true; return [{ f: 8 }, "Você saiu de casa. A geladeira tem água e meio limão."]; },
  voltar: (p) => { p.moraFora = false; todos(p, ["pai", "mae"], 4); return [{ f: -3 }, "Seu quarto virou depósito, mas a comida continua ótima."]; },
  carteira: (p) => { if (chance(45 + p.inteligencia / 3)) { p.carteira = true; return [{ f: 8 }, "Passou! A baliza saiu de primeira."]; } return [{ f: -5 }, "Você derrubou três cones e a esperança do examinador."]; },
  loteria: () => (chance(0.6) ? [{ d: aleatorio(300000, 4000000), f: 30 }, "SEUS NÚMEROS SAÍRAM! Você conferiu o bilhete onze vezes."] : chance(12) ? [{ d: aleatorio(100, 900), f: 4 }, "Acertou a quadra! Deu para uma pizza grande."] : [{ f: -1 }, "Nenhum número. Nem perto."]),
  acoes: (p) => { const v = Math.round(p.dinheiro * 0.1), g = Math.round(v * aleatorio(-55, 70) / 100); return [{ d: g, f: g >= 0 ? 4 : -4 }, g >= 0 ? `Sua aplicação de ${moeda(v)} rendeu ${moeda(g)}.` : `Sua aplicação de ${moeda(v)} encolheu ${moeda(-g)}.`]; },
  furtar: (p) => { if (chance(58)) { const g = aleatorio(100, 4000); return [{ d: g, f: 1 }, `Você saiu da loja com ${moeda(g)} em mercadoria e o coração na boca.`]; } p.presoAte = p.idade + 1; todos(p, D.FAMILIA, -10); perderEmprego(p); return [{ f: -15 }, "O segurança viu tudo. Você vai passar um ano na prisão."]; },
  crime: (p) => { semTrabalho(p); Object.assign(p, { caminho: "crime", profissao: "Fora da lei", atividadeFixa: "planejando um golpe" }); todos(p, ["pai", "mae"], -12); return [{ f: 2 }, "Você entrou para o crime. Sua família desconfia do dinheiro."]; },
  "sair-crime": (p) => { semTrabalho(p); todos(p, D.FAMILIA, 9); return [{ f: 9 }, "Você largou essa vida. Dormiu a noite inteira pela primeira vez."]; },
  comportar: (p) => { if (chance(50)) { p.presoAte--; return [{ f: 8 }, p.presoAte <= p.idade ? "Pena reduzida: você está em liberdade!" : "Sua pena caiu um ano."]; } return [{ f: 1 }, "Você varreu o pátio inteiro. O diretor não viu."]; },
  fugir: (p) => { if (chance(18)) { p.presoAte = p.idade; return [{ f: 18 }, "Você saiu pela lavanderia, dentro de um cesto de lençóis!"]; } p.presoAte += 2; return [{ f: -10, s: -5 }, "O túnel deu na sala do diretor. Mais dois anos."]; },
};
function perderEmprego(p) { if (p.caminho === "trabalho") semTrabalho(p, "Sem emprego"); }
const TEMP = { calmo: "tem muita calma", brincalhao: "ri de tudo", exigente: "sabe bem o que quer", generoso: "divide até o último biscoito", sensivel: "chora em comercial de margarina" };
function candidato(p, c) {
  const { oficio, ...dados } = c;
  chamar(p, "encontro");
  p.evento.candidato = dados;
  p.evento.texto = `${c.nome}, ${c.idade} anos, ${oficio} e ${TEMP[c.jeito]}. O papo fluiu até o café fechar.`;
  return [{ f: 3 }, `Você conheceu ${c.nome} em um encontro às cegas.`];
}
function atividade(p, id, feed) {
  const a = D.ATIVIDADES.find((a) => a.id === id);
  exige(a && FEITOS[id], "Atividade indisponível.");
  exige(!p.decisao, "Resolva a escolha do ano antes.");
  const m = D.motivoAtividade(p, a);
  exige(!m, m);
  const antes = foto(p);
  p.feitas.push(id);
  if (a.custo && p.dinheiro >= a.custo && !(a.pais && D.temPais(p))) p.dinheiro -= a.custo;
  const [ef, msg] = FEITOS[id](p);
  mudar(p, ef);
  resultado(p, antes, `${a.emoji} ${a.nome}`, msg);
  if (id === "crime" || id === "empreender") feed(`${p.nome} está ${p.atividadeFixa}.`);
  p.atividade = R.atividadeAleatoria(p);
  return msg;
}
function sortearVagas(p) {
  const pode = D.EMPREGOS.filter((v) => !v.curso || p.diplomas.includes(v.curso)), fora = D.EMPREGOS.filter((v) => !pode.includes(v));
  const sorte = (l, n) => [...l].sort(() => Math.random() - 0.5).slice(0, n);
  const area = pode.filter((v) => v.curso);
  return [...new Set([...area, ...sorte(pode, 6), ...sorte(fora, 2)])].map((v) => v.id);
}
function vaga(p, id, feed) {
  const v = p.vagas.includes(id) && D.EMPREGOS.find((v) => v.id === id);
  exige(v, "Essa vaga já foi preenchida.");
  exige(!p.decisao, "Resolva a escolha do ano antes.");
  exige(!(p.caminho === "trabalho" && p.cargo === v.nome), "Você já trabalha nisso.");
  const m = D.motivoVaga(p, v);
  exige(!m, m);
  const antes = foto(p);
  p.feitas.push("vaga:" + id);
  let msg;
  if (chance(55 + (p.inteligencia - v.int) * 0.5 + p.aparencia * 0.1)) { empregar(p, v); mudar(p, { f: 8 }); msg = `A vaga é sua! Você agora é ${v.nome} e ganha ${moeda(v.salario)} por ano.`; feed(`💼 ${p.nome} agora trabalha como ${v.nome}.`); }
  else { mudar(p, { f: -4 }); msg = `A entrevista para ${v.nome} foi bem, mas escolheram o sobrinho do dono.`; }
  resultado(p, antes, "💼 Entrevista", msg);
  return msg;
}
function adotarPet(p, especie, nome) {
  const e = D.ESPECIES.find((e) => e.id === especie), a = D.ATIVIDADES.find((a) => a.id === "adotar-pet");
  exige(e, "Bicho inválido.");
  exige(!p.decisao, "Resolva a escolha do ano antes.");
  const m = D.motivoAtividade(p, a);
  exige(!m, m);
  exige(p.idade >= (e.min || 0), `Só com ${e.min}+ anos.`);
  exige(vivos(p, "pet").length < 5, "A casa já está cheia de bichos.");
  const antes = foto(p);
  let msg;
  if (D.temPais(p)) {
    p.feitas.push(a.id);
    const resp = vivos(p, "pai", "mae").sort((x, y) => y.vinculo - x.vinculo)[0];
    if (!chance(resp.vinculo * 0.8 - (e.preco > 500 ? 25 : 0))) { mudar(p, { f: -5 }); msg = `${primeiro(resp)} disse: “e quem vai limpar a sujeira?” Ficou para o ano que vem.`; resultado(p, antes, "🐾 Pedido negado", msg); return msg; }
  } else { exige(p.dinheiro >= e.preco, "Saldo insuficiente."); p.dinheiro -= e.preco; p.feitas.push(a.id); }
  const x = pet(p, especie, nome, aleatorio(60, 80));
  mudar(p, { f: 12 });
  msg = `${x.nome} chegou em casa e já escolheu o melhor lugar do sofá!`;
  resultado(p, antes, `${e.emoji} Bem-vind${x.genero === "f" ? "a" : "o"}, ${x.nome}!`, msg);
  return msg;
}
function vender(p, nome) {
  const i = D.LOJA.find((i) => i.nome === nome);
  exige(i && p.bens.includes(nome), "Você não tem esse bem.");
  const antes = foto(p), v = Math.round(i.preco * aleatorio(55, 85) / 100);
  p.bens = p.bens.filter((b) => b !== nome); p.dinheiro += v; mudar(p, { f: -Math.ceil(i.felicidade / 3) });
  const msg = `${i.emoji} Você vendeu ${i.nome} por ${moeda(v)}.`;
  resultado(p, antes, "🤝 Venda fechada", msg);
  return msg;
}

/* ---------- Virada do ano ---------- */
function ano(p, linhas) {
  garantir(p);
  const a = p.idade;
  p.vagas = sortearVagas(p);
  let perda = null;
  for (const x of [...p.familia]) {
    if (!x.vivo) continue;
    x.idade++;
    const eu = texto("{Papel}", x);
    if (x.tipo === "pet") {
      x.vinculo = limitar(x.vinculo - aleatorio(1, 4)); x.saude = limitar(x.saude - aleatorio(3, 12));
      if (a >= 18) p.dinheiro -= x.especie === "cavalo" ? 9000 : 900;
      if (x.idade >= x.fim || x.saude <= 0) { x.vivo = false; x.morreu = a; p.felicidade = limitar(p.felicidade - Math.round(x.vinculo / 7)); linhas.push(`🌈 ${x.nome} partiu, aos ${x.idade} anos. Que companhia boa foi essa.`); }
      else if (x.saude < 40) linhas.push(`🩺 ${x.nome} anda desanimad${x.genero === "f" ? "a" : "o"}. Talvez precise de um veterinário.`);
      continue;
    }
    x.vinculo = limitar(x.vinculo - (["pai", "mae", "filho"].includes(x.tipo) ? aleatorio(0, 2) : aleatorio(1, 4)));
    const risco = x.idade < 40 ? 0 : x.idade < 50 ? 0.05 : x.idade < 65 ? 0.6 : x.idade < 75 ? 2.5 : x.idade < 85 ? 8 : 20;
    if (chance(risco)) {
      x.vivo = false; x.morreu = a;
      p.felicidade = limitar(p.felicidade - Math.round(x.vinculo / 6));
      linhas.push(`🕯️ ${eu}, ${primeiro(x)}, faleceu aos ${x.idade} anos.`);
      if (["pai", "mae", "avo"].includes(x.tipo) && a >= 18 && x.vinculo > 35) { const h = aleatorio(2, 30) * 1000 * (x.renda || 2); p.dinheiro += h; linhas.push(`📜 ${primeiro(x)} deixou ${moeda(h)} para você.`); }
      if (!perda || x.vinculo > perda.vinculo) perda = x;
      continue;
    }
    if (x.tipo === "parceiro" && x.vinculo < 18 && chance(55)) {
      if (x.casado) { const parte = Math.max(0, Math.round(p.dinheiro * 0.3)); p.dinheiro -= parte; linhas.push(`💔 ${primeiro(x)} pediu o divórcio e ficou com ${moeda(parte)}.`); }
      else linhas.push(`💔 ${primeiro(x)} terminou com você.`);
      sair(p, x); p.felicidade = limitar(p.felicidade - 12);
    } else if (x.tipo === "amigo" && x.vinculo < 12) { sair(p, x); linhas.push(`Você e ${primeiro(x)} foram se afastando.`); }
    else if (x.tipo === "filho") {
      if (x.idade < 18) p.dinheiro -= a >= 18 ? 5000 : 0;
      if (x.idade === 1) linhas.push(`👣 ${primeiro(x)} deu os primeiros passos.`);
      if (x.idade === 6) linhas.push(`🎒 ${primeiro(x)} entrou na escola.`);
      if (x.idade === 18) linhas.push(`🎂 ${primeiro(x)} fez 18 anos. Passou voando.`);
      if (x.idade > 24 && chance(5)) { x.netos = (x.netos || 0) + 1; p.felicidade = limitar(p.felicidade + 8); linhas.push(`👶 ${primeiro(x)} teve um bebê. Você tem netos!`); }
    }
  }
  // Guarda só as lembranças mais recentes.
  const memoria = p.familia.filter((x) => !x.vivo);
  if (memoria.length > 20) { const fora = new Set(memoria.slice(0, memoria.length - 20)); p.familia = p.familia.filter((x) => !fora.has(x)); }

  if (a === 6) p.notas = limitar(40 + p.inteligencia / 3);
  if (a > 6 && a < 18) { p.notas = limitar(p.notas + aleatorio(-8, 4) + (p.inteligencia - 50) / 15); linhas.push(`🎒 Boletim do ano: ${(p.notas / 10).toFixed(1).replace(".", ",")}.`); }
  if (a === 18 && p.clube) p.clube = null;
  if (p.estudando && p.mensalidade) { p.dinheiro -= 9000; linhas.push("🎓 Você pagou R$ 9.000 de mensalidade."); }
  if (a >= 18 && p.salario > 0 && p.presoAte <= a) { const c = Math.round(p.salario * 0.4); p.dinheiro -= c; linhas.push(`🧾 Mercado, contas e impostos levaram ${moeda(c)}.`); }
  if (p.presoAte > a && p.caminho === "trabalho") { perderEmprego(p); linhas.push("📦 Você perdeu o emprego por estar na prisão."); }
  if (p.caminho === "trabalho" && p.salario > 0) {
    p.desempenho = limitar(p.desempenho + aleatorio(-7, 5));
    if (p.desempenho < 14 && chance(60)) { linhas.push(`📦 Você perdeu o cargo de ${p.profissao}.`); perderEmprego(p); p.felicidade = limitar(p.felicidade - 10); }
    else if (p.desempenho > 74 && (p.nivel || 0) < 4 && chance(38)) {
      p.nivel = (p.nivel || 0) + 1; p.salario = Math.round(p.salario * 1.22); p.desempenho = 58;
      p.profissao = `${p.cargo || p.profissao} ${["pleno", "sênior", "líder", "chefe"][p.nivel - 1]}`;
      linhas.push(`🎖️ Promoção! Você agora é ${p.profissao} e ganha ${moeda(p.salario)} por ano.`);
    }
  }
  // Metade dos problemas passa sozinha; os outros pedem médico.
  p.problemas = p.problemas.filter(() => !chance(45));
  for (const pr of p.problemas) p.saude = limitar(p.saude - (PROBLEMAS.find((x) => x[0] === pr)?.[1] || 4));
  if (p.problemas.length < 2 && chance(a < 40 ? 6 : a < 60 ? 11 : 18)) { const [n, d] = escolher(PROBLEMAS.filter(([n]) => !p.problemas.includes(n))); p.problemas.push(n); p.saude = limitar(p.saude - d); linhas.push(`🤒 Você está com ${n}. Um médico pode ajudar.`); }
  return perda;
}
// Depois das contas do ano: despedida, formatura ou uma escolha sorteada.
function escolhaDoAno(p, perda, formou) {
  if (formou) { chamar(p, "formatura"); return true; }
  if (perda && perda.vinculo >= 30 && p.idade >= 4) { chamar(p, "luto", perda); return true; }
  return sortear(p);
}
function formar(p, linhas) {
  const c = D.CURSOS.find((c) => c.id === p.curso);
  if (!c || !p.estudando || p.idade < (p.faculdadeInicio ?? 18) + c.anos) return false;
  p.diplomas.push(c.id); semTrabalho(p, `Formação em ${c.nome}`); p.mensalidade = false; p.vagas = sortearVagas(p);
  p.inteligencia = limitar(p.inteligencia + 8); linhas.push(`🎓 Você se formou em ${c.nome}!`);
  return true;
}

/* ---------- Fim da história ---------- */
function fim(p) {
  const v = vivos(p), filhos = p.familia.filter((x) => x.tipo === "filho").length, media = v.length ? v.reduce((s, x) => s + x.vinculo, 0) / v.length : 0;
  const [emoji, titulo] =
    p.idade < 30 ? ["🌠", "Estrela cadente"] : p.caminho === "crime" ? ["🥷", "Lenda do submundo"] : p.dinheiro >= 5000000 ? ["👑", "Magnata"]
    : filhos >= 4 ? ["🌳", "Raiz de família"] : vivos(p, "pet").length >= 3 ? ["🐾", "Melhor amigo dos bichos"] : p.seguidores > 300000 ? ["📸", "Fama eterna"] : p.musica >= 80 ? ["🎸", "Alma musical"]
    : p.diplomas.length >= 2 ? ["🎓", "Mente brilhante"] : p.idade >= 95 ? ["🐢", "Quase eterno"] : media >= 65 ? ["💛", "Coração de ouro"] : p.dinheiro < -10000 ? ["🕳️", "No vermelho"] : ["🌻", "Vida bem vivida"];
  p.fim = { emoji, titulo, linhas: [`Viveu ${p.idade} anos`, `Deixou ${moeda(p.dinheiro)}`, filhos ? `${filhos} ${filhos === 1 ? "filho" : "filhos"}` : "Sem filhos", `${v.length} ${v.length === 1 ? "pessoa ou bicho sente" : "pessoas e bichos sentem"} sua falta`] };
}
module.exports = { garantir, apresentar, pessoa, primeiro, foto, resultado, sortear, decisaoAtual, decidir, comPessoa, atividade, vaga, adotarPet, vender, ano, escolhaDoAno, formar, fim, EVENTOS, D };
