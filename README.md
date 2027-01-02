# Sala de jogos

Trinta jogos para jogar sozinho ou com os amigos, cada um na sua casa:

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

De sobrevivência:

- Última Vigília: mundo aberto em 3D no estado de São Paulo, tomado por zumbis. Sozinho ou com até 8 pessoas: quem cria o grupo manda o link ou o código, e os aparelhos se ligam direto um no outro. O mundo roda no aparelho de quem criou e fica salvo nele. Quando a internet de alguém não deixa ligar direto, o site repassa as mensagens dessa pessoa. Os arquivos ficam na pasta `vigilia`, que precisa ir junto com `sala_de_jogos.py`.

**Sozinho:** escolha um jogo e comece, sem sala nem código. O jogo pausa quando você sai e continua de onde parou.

**Com amigos:** crie a sala, mande o link e escolham o jogo juntos.

**No mesmo lugar:** abra o Desenho e Mímica na página inicial, monte de 2 a 4 times e passem o celular de mão em mão.

As cenas de filmes da Dublagem são trechos de Tears of Steel, Big Buck Bunny e Sintel, da [Blender Foundation](https://studio.blender.org/films/) (CC BY 3.0), sem o som original. Elas ficam na pasta `cenas`, que também precisa ir junto com `sala_de_jogos.py`. As vozes gravadas e os vídeos das pessoas ficam só na memória do site enquanto a partida existe.

Projeto de fã, sem ligação com as marcas citadas. Os corpos e as roupas do Última Vigília vêm do [MakeHuman](http://www.makehumancommunity.org) (CC0), e o 3D usa [Three.js](https://threejs.org).

## Colocar no ar

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/cauenp/sala-de-jogos)

## Rodar no computador

```
python sala_de_jogos.py
```

## A vitrine

A página inicial, a ficha de cada jogo, o perfil e as páginas da sala ficam na pasta `vitrine/`, que precisa ir junto com `sala_de_jogos.py`. Não há nada para compilar: quem monta e entrega é `vitrine.py`, quando o site liga.

| Onde | O que é |
| --- | --- |
| `vitrine/index.html`, `sala.html`, `amigo.html` | as três páginas: o site, a sala de quem criou e a de quem entrou pelo link |
| `vitrine/css/` | `base` (cores e letras), `pecas` (botões, cartões), `paginas` e `sala` |
| `vitrine/js/` | um arquivo por assunto; `app.js` cuida das rotas e `jogador.js` entra nas páginas dos jogos (tempo jogado, conquistas e tela cheia) |
| `vitrine/jogos/NOME.json` | a ficha de cada jogo: textos, categorias, número de pessoas, cor, data e apelidos para a busca |
| `vitrine/arte/` e `vitrine/capas/` | o desenho original de cada capa (SVG) e as versões que o site usa (WebP) |
| `vitrine/telas/` | fotos de partidas reais |

**Para mostrar um jogo novo:** crie a ficha em `vitrine/jogos/`, o desenho em `vitrine/arte/` e as fotos em `vitrine/telas/`, e rode `node vitrine/ferramentas/capas.js NOME` para gerar as capas. Os jogos do banner principal estão em `DESTAQUES`, no começo de `vitrine.py`.

### Perfil, conquistas e ranking

Não precisa de cadastro. Nome, favoritos, histórico, notas e conquistas ficam no navegador de cada pessoa, e dá para levar tudo a outro aparelho por um arquivo, na página do perfil, ou entrando com o Google.

O ranking dos mais jogados e a média das notas vêm de `comunidade.py`, que soma o que cada aparelho jogou de verdade. Ele guarda só um número sorteado por aparelho, as vezes jogadas e as notas, sem nome nenhum. A fileira só aparece quando pelo menos 5 jogos tiverem gente jogando.

No plano gratuito do Render o disco é apagado a cada reinício. O ranking recomeça e volta a se completar conforme as pessoas abrem o site de novo. Para ele ficar guardado de vez, use um disco permanente e aponte a variável `DADOS_VITRINE` para um arquivo nele, como `/var/data/vitrine.db`.

### Entrar com o Google

É opcional, e o botão só aparece quando as chaves estão configuradas. `contas.py` conversa com o Google e com o Supabase, que guarda os perfis; `vitrine/js/nuvem.js` leva e traz, e `vitrine/js/juncao.js` junta o que foi jogado em cada aparelho sem contar duas vezes. O site não guarda e-mail nem nome do Google, só um código calculado a partir da conta. Ela também é necessária para ter amigos e entrar no placar total.

1. **Supabase** (supabase.com): crie um projeto. Em **SQL Editor**, cole o conteúdo de `contas.sql` e aperte **Run**. Em **Project Settings → API Keys**, crie ou copie a **Secret key** (`sb_secret_...`). O endereço do projeto (`https://....supabase.co`) aparece no botão **Connect**.
2. **Google** (console.cloud.google.com/auth): crie um projeto e preencha **Branding** com o nome do site, o endereço e a página `/privacidade`. Em **Audience**, escolha **External** e aperte **Publish app**. Em **Clients**, crie um do tipo **Web application** com este endereço em **Authorized redirect URIs**: `https://ENDERECO-DO-SITE/conta/volta`.
3. **Render**: em **Environment**, preencha `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `SUPABASE_URL` e `SUPABASE_SECRET_KEY`. `SEGREDO` já precisa existir. Se o site tiver outro endereço além do `onrender.com`, ponha o principal em `SITE_URL`.

No plano gratuito, o Supabase pausa o banco depois de uma semana com pouco uso. Os jogos continuam e ninguém perde o que está no aparelho; para as contas voltarem, abra o painel e aperte **Resume**.

### Amigos, convites e placar total

Ficam na aba **Amigos** (`/#/amigos`; o endereço antigo `/#/turma` abre a mesma tela), junto com criar sala, voltar para a sala e entrar com código, que continuam sem exigir conta. A lista de amigos, os convites e o placar total precisam da conta Google e só aparecem quando as chaves estão configuradas.

- **Adicionar:** cada conta tem um código de 8 letras e um link (`/#/amigos?amigo=CODIGO`). Quem abre o link confirma o pedido, e a outra pessoa aceita ou recusa.
- **Chamar:** manda um convite para a sala, na aba Amigos ou na tela de quem criou a sala. Quem está com o site aberto vê o aviso em até uns 20 segundos, com "Entrar" e "Agora não". Com o site fechado não chega nada, e a tela oferece o link para mandar por mensagem.
- **Placar total:** só a pessoa e os amigos dela, por partidas vencidas. Quem conta é o servidor, em sala com 2 ou mais pessoas de verdade, a partir do dia em que o placar entrou no ar.

| Onde | O que faz |
| --- | --- |
| `amigos.py` | pedidos, listas, convites e a soma das vitórias, na mesma tabela `contas` do Supabase (linhas `social:` e `codigo:`), sem SQL novo |
| `noite.py` | o placar de hoje, o campeonato, a roleta e as reações de cada sala; não precisa de conta |
| `vitrine/js/amigos.js` | a tela Amigos, a lista da sala e o aviso de convite |
| `vitrine/js/convites.js` | pergunta ao site a cada 20 segundos se chegou convite, só com a aba à vista |
| `vitrine/js/cracha.js` | guarda o crachá de 12 horas que liga as vitórias à conta |

Os convites e quem está com o site aberto ficam só na memória do servidor: um reinício do Render esquece os convites que ainda não chegaram, e os amigos e o placar continuam no banco.

## Testes

```
python3 -m unittest discover testes
```

## Instalar como aplicativo

O site é um PWA: no Chrome e no Edge aparece o botão de instalar na barra de endereço e na vitrine. Os arquivos ficam em `app/` e quem entrega é `aplicativo.py`. O `sw.js` não guarda nada dos jogos, só o aviso de falta de internet.

## Mapa de Santos no Conquista

O Conquista tem dois mapas: o mundo e Santos, com 47 bairros em 6 regiões. Os contornos vêm do OpenStreetMap (© colaboradores do OpenStreetMap, licença ODbL) e as regiões seguem o decreto municipal 9.653/2022, com a Orla/Intermediária dividida em duas. Pompéia, Caneleira, parte dos morros e a divisão da Área Continental são aproximadas, porque não têm contorno publicado lá.

## Jogos de servidor próprio dentro da sala da turma

Donos da Bola, Vida em Sociedade e Top 100 aparecem na sala e podem ser votados. Quem criou a sala abre a página do jogo, e `app/turma.js` conta para a sala qual é o código da partida; os amigos vão para lá sozinhos. Na página inicial, o campo de código aceita o da sala (5 letras), o de uma partida desses três jogos (6 letras) ou o link inteiro.

## Quem Sou Eu?

Tem dois jeitos de jogar, escolhidos por quem cria a sala: **cada um na sua casa**, por turnos, com perguntas e respostas na tela, e **todos no mesmo lugar**, com o celular virado para os colegas. Quem fecha o jogo perde a vez, mas não o lugar. O personagem de cada um não sai do servidor para o próprio aparelho antes de ser descoberto.

Fica na pasta `sou`: `jogo.py` tem as regras, `temas.txt` os personagens, `estilo.css` e `tela.js` a tela. Para criar um tema, acrescente uma linha em `temas.txt` no formato `chave|Nome do tema|Personagem:dica;Personagem:dica`.
