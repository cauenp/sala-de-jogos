# Donos da Bola: o que está pronto e o que falta

Referência: atualização com os itens 45 a 66. O prompt anterior (itens 1 a 44) ainda não foi recebido, então nada dele foi conferido.

## Pronto
- Carreira multiplayer com até 12 técnicos no mesmo mundo, convite por link, três modos de escolha de clube e a recomendação do item 58.
- Uma data só para todos, que para no próximo jogo de qualquer técnico. Quem não joga naquele dia não precisa confirmar.
- Partidas minuto a minuto, com intervalo, até 5 trocas, formação, postura, estilo, foco do ataque, marcação, cartões, lesões, cansaço, prorrogação e pênaltis cobrança a cobrança.
- Partida ao vivo com campo 2D, velocidade, posse e finalizações, notas e craque do jogo. O placar não aparece atrás antes da hora.
- Batedores de pênalti, falta e escanteio, capitão, assistente que troca cansados e botão que monta o time contra o próximo adversário.
- Negociação de salário e tempo de contrato com o jogador, e pré-contrato no segundo semestre.
- Patrocinador do ano (três ofertas, marcas inventadas), meta da diretoria, torcida, clássicos, mês típico, ídolos do clube, evolução do jogador e rankings do ano.
- Brasil: Séries A, B, C e D, acessos, Copa do Brasil, Supercopa e estaduais dos 26 estados e do DF.
- Inglaterra, Espanha, Itália, Alemanha, França e Portugal com duas divisões, copa e supercopa. Argentina, Arábia Saudita e MLS com conferências e playoffs.
- Champions e Europa League com fase de liga de 36 clubes, Libertadores, Sul-Americana, Recopa, Supercopa da UEFA, AFC, CONCACAF e CAF. Copa Intercontinental todo ano e Copa do Mundo de Clubes com 32 a cada quatro anos.
- Mercado mundial: busca, compra, contraproposta, empréstimo, jogador livre, rescisão, renovação, troca e propostas entre amigos.
- Finanças, ingresso, obras, confiança da diretoria, demissão e convites de outros clubes.
- Base, evolução, aposentadoria, prêmios do ano, histórico e olheiros por região.
- Salvamento automático no servidor e cópia cifrada no aparelho, que recupera a carreira se a hospedagem apagar os arquivos. Save em arquivo.
- Relatório de cobertura e editor de jogadores com registro das mudanças (opção da sala).

- Lista do Beto (29/12/2026): aba Base com treino por garoto, peneira, sub-20 e subida para o profissional; empréstimo nos dois sentidos, com tempo, divisão de salário, opção de compra e volta antecipada; interesse do jogador de 0 a 100 com motivos (nível, liga, país, vaga, rivalidade, idade); banco, bicho, amistoso, coletiva e conversa com o jogador; reações entre amigos, palpites, gritos, pausa e som durante a partida, sem efeito no resultado.
- `ajustar_base.py` corrige idade, posição e nível de base2.json sem mudar a ordem. Carreiras em andamento recebem só a idade nova.

## Parcial
- Dados: idade real de cerca de 80% dos jogadores (100% na Premier League e na LaLiga); o resto é estimado e marcado. O nível sai do valor de mercado real e da idade, por conta própria do jogo. Notas do eFootball e do FIFA não foram copiadas, como pede a regra do projeto.
- Série D: 96 clubes, 72 deles da edição de 2027. Os outros 24 de 2027 ainda não têm elenco suficiente e dão lugar a clubes de 2026. Alguns elencos são curtos (Joinville tem 12).
- Duas bases: `base.json` atende as carreiras criadas até 28/12/2026 e `base2.json` as novas. Não apagar nem reordenar nenhuma das duas.
- O campo 2D é ilustração: o resultado sai do motor, não do desenho.
- México, Colômbia, Chile, Uruguai, Equador, Peru, Paraguai, Bolívia, Venezuela, Holanda e Japão: ligas com os clubes que a base tem.
- Estaduais: só com os clubes da base, em formato simplificado.
- Regulamentos: Série B sobe os 4 primeiros direto; Série C troca 4 clubes por ano; Argentina sem rebaixamento.
- Calendário: todas as ligas jogam de janeiro a dezembro, para ninguém ficar esperando. O calendário europeu real (agosto a maio) não foi feito.
- MLS sem teto salarial, jogadores designados e draft. Câmbio fixo.

## Pendente
- Seleções, convocações e Copa do Mundo (item 62).
- Conference League, Copa do Nordeste, Copa Verde, copas da liga, Paulista A2 a A4 e fases preliminares das copas continentais.
- Demais países e divisões da UEFA, CONCACAF, AFC, CAF e OFC.
- Limite de estrangeiros, permissão de trabalho, compensação por formação, cláusulas de recompra e percentual de venda futura.
- Painel de importação e atualização automática de elencos (item 56). Hoje a base é refeita com `montar_base.py`.
- Editor de clubes, competições e regulamentos (item 65).
- Mapa de olheiros, amistosos, cláusula de saída e VAR.
