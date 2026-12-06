# Interface web (T18) : construction statique par Vite, servie par nginx (dossier, section 1.7).
# Avant la construction : python -m src.exporter_interface (donnees du tableau de bord).

# 1. Dependances d'abord : couche en cache tant que package-lock.json ne change pas
FROM node:22-alpine AS construction
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# 2. Code ensuite, puis construction statique
COPY . .
RUN npm run build

# 3. Image finale legere : nginx + fichiers statiques
FROM nginx:1.27-alpine
ENV API_URL=http://prix-api:8000
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=construction /app/dist /usr/share/nginx/html
EXPOSE 80
