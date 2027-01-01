// As conquistas. Cada uma sai do perfil guardado no aparelho: nada aqui depende de sorte nem de número inventado.
// `feito` diz quanto a pessoa já fez, e a medalha sai quando chega em `meta`.
import catalogo from "./catalogo.js";

const soma = (o, f) => Object.values(o).reduce((s, x) => s + f(x), 0);
const jogados = (p) => Object.keys(p.jogos);
const da = (categoria) => catalogo.jogos.filter((j) => j.categorias.includes(categoria)).map((j) => j.id);
const todosDe = (categoria) => { const ids = da(categoria); return { meta: ids.length, feito: (p) => ids.filter((id) => p.jogos[id]).length }; };
/** A maior sequência de dias que a pessoa já teve, para a medalha não depender do dia em que ela olha. */
function maiorSequencia(dias) {
  let melhor = 0, n = 0, antes = null;
  for (const d of dias) { const t = Date.parse(d + "T12:00:00Z"); n = antes !== null && t - antes === 864e5 ? n + 1 : 1; melhor = Math.max(melhor, n); antes = t; }
  return melhor;
}
const horas = (p) => Math.floor(soma(p.jogos, (j) => j.segundos) / 3600);

export const METAIS = { bronze: "Bronze", prata: "Prata", ouro: "Ouro" };
export const CONQUISTAS = [
  { id: "primeira-ficha", metal: "bronze", simbolo: "ficha", nome: "Primeira ficha", como: "Jogue qualquer jogo.", meta: 1, feito: (p) => jogados(p).length },
  { id: "curioso", metal: "bronze", simbolo: "dado", nome: "Curioso", como: "Jogue 5 jogos diferentes.", meta: 5, feito: (p) => jogados(p).length },
  { id: "rato-de-fliperama", metal: "prata", simbolo: "controle", nome: "Rato de fliperama", como: "Jogue 15 jogos diferentes.", meta: 15, feito: (p) => jogados(p).length },
  { id: "zerou-a-sala", metal: "ouro", simbolo: "coroa", nome: "Zerou a sala", como: "Jogue todos os jogos do site.", meta: catalogo.jogos.length, feito: (p) => catalogo.jogos.filter((j) => p.jogos[j.id]).length },
  { id: "da-turma", metal: "bronze", simbolo: "raposa", nome: "Da turma", como: "Jogue uma vez em uma sala com amigos.", meta: 1, feito: (p) => soma(p.jogos, (j) => j.turma) },
  { id: "anfitriao", metal: "prata", simbolo: "raio", nome: "A casa é sua", como: "Jogue 10 vezes em salas com amigos.", meta: 10, feito: (p) => soma(p.jogos, (j) => j.turma) },
  { id: "carteado", metal: "prata", simbolo: "espada", nome: "Mão cheia", como: "Jogue todos os jogos de cartas.", ...todosDe("cartas") },
  { id: "tabuleiro", metal: "prata", simbolo: "dado", nome: "Dono do tabuleiro", como: "Jogue todos os jogos de tabuleiro.", ...todosDe("tabuleiro") },
  { id: "leiloeiro", metal: "prata", simbolo: "foguete", nome: "Dou-lhe três", como: "Jogue todos os leilões.", ...todosDe("leilao") },
  { id: "craque", metal: "prata", simbolo: "bola", nome: "Vestiário completo", como: "Jogue todos os jogos de esportes.", ...todosDe("esportes") },
  { id: "sobrevivente", metal: "prata", simbolo: "caveira", nome: "Ainda de pé", como: "Jogue todos os jogos de sobrevivência.", ...todosDe("sobrevivencia") },
  { id: "fiel", metal: "bronze", simbolo: "estrela", nome: "Jogo do coração", como: "Abra o mesmo jogo 10 vezes.", meta: 10, feito: (p) => Math.max(0, ...Object.values(p.jogos).map((j) => j.vezes)) },
  { id: "tres-dias", metal: "bronze", simbolo: "raio", nome: "Três dias seguidos", como: "Jogue 3 dias sem pular nenhum.", meta: 3, feito: (p) => maiorSequencia(p.dias) },
  { id: "semana", metal: "ouro", simbolo: "raio", nome: "Semana cheia", como: "Jogue 7 dias sem pular nenhum.", meta: 7, feito: (p) => maiorSequencia(p.dias) },
  { id: "uma-hora", metal: "bronze", simbolo: "fantasma", nome: "Só mais uma", como: "Some 1 hora de jogo.", meta: 1, feito: horas },
  { id: "dez-horas", metal: "ouro", simbolo: "fantasma", nome: "Mora aqui", como: "Some 10 horas de jogo.", meta: 10, feito: horas },
  { id: "colecao", metal: "bronze", simbolo: "estrela", nome: "Prateleira própria", como: "Guarde 5 jogos nos favoritos.", meta: 5, feito: (p) => Object.keys(p.favoritos).length },
  { id: "critico", metal: "prata", simbolo: "estrela", nome: "Crítico da casa", como: "Dê nota a 5 jogos.", meta: 5, feito: (p) => Object.keys(p.notas).length },
];
