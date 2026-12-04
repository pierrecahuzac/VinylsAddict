FROM node:22-alpine

WORKDIR /app

COPY package*.json ./

RUN npm install

COPY . .

# En mode dev, Vite lit les variables depuis l'environnement du conteneur
# (les build args seuls sont ignorés). Défaut : proxy /api du serveur Vite.
ARG VITE_BACKEND_URL_DEV=/api
ENV VITE_BACKEND_URL_DEV=$VITE_BACKEND_URL_DEV

EXPOSE 55173

CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "55173"]
