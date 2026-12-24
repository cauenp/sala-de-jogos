# Última Vigília com amigos

O servidor do jogo online. Ele fica no Fly.io, em São Paulo, para ter pouco atraso.

- `fly.toml` diz a região, o tamanho da máquina e que ela desliga quando ninguém está jogando.
- Use **uma máquina só**: cada grupo fica guardado na memória de uma máquina, e com duas os amigos podem não se achar.
- Quem fica 20 minutos parado sai do grupo, para o servidor poder desligar.
- Os arquivos de `publico` já vêm montados.

Para rodar no computador: `npm install` e `npm start`, e abra http://localhost:3000.
