FROM node:22-slim

# Chromium headless : l'API lit le bloc « Statistiques » des pages release
# Discogs (moyenne / fourchette des ventes finalisées), rendu dans le HTML
# mais protégé par Cloudflare — seul un vrai navigateur obtient la page.
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
       chromium \
       fonts-liberation \
       ca-certificates \
    && rm -rf /var/lib/apt/lists/*

ENV CHROME_PATH=/usr/bin/chromium \
    PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1

WORKDIR /api

COPY package*.json ./

RUN npm install

COPY . .

RUN npx prisma generate

EXPOSE 33000

CMD ["npm", "start"]
