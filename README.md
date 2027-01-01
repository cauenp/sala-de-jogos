# Sala de jogos

Vinte e nove jogos. Vinte e sete para jogar sozinho ou com os amigos, cada um na sua casa:

- Quiz do MCU
- Última Carta, com oito modos
- Dublagem (pronta, mas ainda escondida no site; para mostrar, tire `dubla` de `GUARDADOS` no começo de `sala_de_jogos.py`): a cena passa sem som, quem criou a sala separa quem fala em cada pedaço, cada um grava a sua voz e a turma assiste a tudo junto no fim. Tem filmes de verdade, cenas animadas e um banco com os vídeos da própria pessoa, que fica só no aparelho dela.
- Desenho e Mímica (presencial: a turma no mesmo lugar, com um celular só)
- Leilão Marvel, Leilão Multiverso, Leilão Pokémon e Leilão NBA
- Carreira NBA e Carreira Futebol
- Técnico Maluco
- Torneio de Anime
- Último Sobrevivente
- Magnata
- Quem da Turma? (só com amigos)

Cartas e tabuleiro:

- Bar do Blefe: em 3D e primeira pessoa, até 8 pessoas. Cartas viradas, mentira, gestos com a mão e um alçapão. Todo mundo vê para onde cada um está olhando. Os arquivos ficam na pasta `bar`, que precisa ir junto com `sala_de_jogos.py`.
- Truco Paulista: 2, 4 ou 6 pessoas, com vira, manilha, sinais para o parceiro e mão de onze.
- Pôquer: Texas com fichas de brincadeira, até 8 pessoas. Sem dinheiro de verdade.
- Dominó: em dupla ou cada um por si, até 4 pessoas.
- Rei do Aluguel: compre o litoral de São Paulo, construa e cobre aluguel, até 8 pessoas.
- Conquista: territórios, dados e objetivos secretos, até 6 pessoas.
- O Casarão: descubra quem levou a esmeralda, com o quê e onde, até 6 pessoas.
- Fim do Mês: contas, negócios e salário em um calendário, até 8 pessoas.
- Ludo: clássico ou com poderes, até 4 pessoas.
- Batalha Naval: até 6 frotas, com radar, bomba e torpedo.
- Que Cara É Essa?: perguntas de sim ou não, até 8 pessoas.

E, na aba **Jogos de sobrevivência**:

- Última Vigília: mundo aberto em 3D no estado de São Paulo, tomado por zumbis. Sozinho ou com até 8 pessoas: quem cria o grupo manda o link ou o código, e os aparelhos se ligam direto um no outro. O mundo roda no aparelho de quem criou e fica salvo nele. Quando a internet de alguém não deixa ligar direto, o site repassa as mensagens dessa pessoa. Os arquivos ficam na pasta `vigilia`, que precisa ir junto com `sala_de_jogos.py`.

**Sozinho:** toque em uma máquina e comece, sem sala nem código. O jogo pausa quando você sai e continua de onde parou.

**Com amigos:** crie a sala, mande o link e escolham a máquina juntos.

**No mesmo lugar:** abra o Desenho e Mímica na página inicial, monte de 2 a 4 times e passem o celular de mão em mão.

As cenas de filmes da Dublagem são trechos de Tears of Steel, Big Buck Bunny e Sintel, da [Blender Foundation](https://studio.blender.org/films/) (CC BY 3.0), sem o som original. Elas ficam na pasta `cenas`, que também precisa ir junto com `sala_de_jogos.py`. As vozes gravadas e os vídeos das pessoas ficam só na memória do site enquanto a partida existe.

Projeto de fã, sem ligação com as marcas citadas. Os corpos e as roupas do Última Vigília vêm do [MakeHuman](http://www.makehumancommunity.org) (CC0), e o 3D usa [Three.js](https://threejs.org).

## Colocar no ar

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/cauenp/sala-de-jogos)

## Rodar no computador

```
python sala_de_jogos.py
```

## Instalar como aplicativo

O site é um PWA: no Chrome e no Edge aparece o botão de instalar na barra de endereço e na vitrine. Os arquivos ficam em `app/` e quem entrega é `aplicativo.py`. O `sw.js` não guarda nada dos jogos, só o aviso de falta de internet.

## Mapa de Santos no Conquista

O Conquista tem dois mapas: o mundo e Santos, com 47 bairros em 6 regiões. Os contornos vêm do OpenStreetMap (© colaboradores do OpenStreetMap, licença ODbL) e as regiões seguem o decreto municipal 9.653/2022, com a Orla/Intermediária dividida em duas. Pompéia, Caneleira, parte dos morros e a divisão da Área Continental são aproximadas, porque não têm contorno publicado lá.

## Jogos de servidor próprio dentro da sala da turma

Donos da Bola, Vida em Sociedade e Top 100 aparecem na sala e podem ser votados. Quem criou a sala abre a página do jogo, e `app/turma.js` conta para a sala qual é o código da partida; os amigos vão para lá sozinhos. Na página inicial, o campo de código aceita o da sala (5 letras), o de uma partida desses três jogos (6 letras) ou o link inteiro.

## Quem Sou Eu? (presencial)

Fica na pasta `sou`: `jogo.py` tem as regras, `temas.txt` os personagens, `estilo.css` e `tela.js` a tela. Para criar um tema, acrescente uma linha em `temas.txt` no formato `chave|Nome do tema|Personagem:dica;Personagem:dica`.
