# Novos jogos da Sala de Jogos

## Acessos
- `/top100`: Top 100 Arena, com rankings de basquete, futebol e conhecimentos gerais. Solo ou grupos de até 8 pessoas.
- `/vida-em-sociedade/`: simulador de vida em sociedade com salas por convite, decisões por idade, atividades, bens, relacionamentos, ranking e interações fictícias. Cada pessoa tem família, bichos, amizades, amor, filhos, estudo e carreira. As escolhas do ano ficam em `eventos-vida.js` (o começo do arquivo explica como criar novas), as listas em `dados-vida.js` e os efeitos em `vida.js`.
- `/donos-da-bola/`: simulador de clubes com 604 times e quase 21 mil jogadores reais, solo ou em grupos de até 12 técnicos. O que está pronto e o que falta fica em `donos/PROGRESSO.md`.

## Executar localmente
Instale Python 3.10+ e Node.js 20+ (preferencialmente 22 LTS ou mais recente).
Mantenha os arquivos deste repositório juntos. Nenhuma dependência npm adicional é necessária.

Linux/macOS: `PORT=8000 python3 sala_de_jogos.py`

Windows PowerShell: `$env:PORT="8000"; python sala_de_jogos.py`

Abra http://localhost:8000. O processo Python serve a vitrine e o Top 100, e inicia o servidor Node do Vida em Sociedade sob demanda. O proxy mantém todos os jogos no mesmo domínio. Os arquivos de interface são servidos de forma explícita; os tokens de sessão e o código do servidor não são expostos pela API.

## Hospedagem
O projeto usa o serviço Python existente no Render. Ele precisa ter o executável `node` disponível. Mantém a configuração e as rotas dos jogos anteriores.
A sociedade salva seus dados em arquivos JSON com gravação atômica, no diretório `data/` ou no caminho indicado por `DATA_DIR`. Para durabilidade após uma recriação do serviço, é necessário armazenamento persistente, que não está incluído no plano gratuito atual. A partida do Top 100 permanece na memória do processo enquanto estiver ativa.

## Validação
Testes locais de API verificaram autenticação, entrada de clientes independentes, sincronização, 200+ participantes, transferência e persistência após reinício com o mesmo diretório de dados. Testes do Top 100 verificaram 2 jogadores, acertos compartilhados, duplicatas, vidas e dicas privadas. A capacidade efetiva de produção depende da instância e da rede; não há garantia de jogadores simultâneos ilimitados.
