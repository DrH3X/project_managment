# Dockerfile — API back-end (sprint 4)
FROM node:20-alpine

WORKDIR /app

# Installation des dépendances.
COPY package*.json ./
RUN npm ci --omit=dev

# Code applicatif.
COPY . .

# Port d'écoute (variable PORT, défaut 4000).
ENV PORT=4000
EXPOSE 4000

# Démarrage.
CMD ["node", "src/server.js"]
