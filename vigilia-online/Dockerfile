FROM node:22-alpine
WORKDIR /jogo
COPY package*.json ./
RUN npm install --omit=dev --ignore-scripts
COPY servidor.js ./
COPY comum ./comum
COPY publico ./publico
ENV PORT=8080
EXPOSE 8080
USER node
CMD ["node", "--max-old-space-size=320", "servidor.js"]
