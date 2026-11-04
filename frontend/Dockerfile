# ---- Stage 1: Build ----
FROM node:20-alpine AS builder

WORKDIR /app

# Copiaza package files si instaleaza dependentele
COPY package.json package-lock.json* ./
RUN npm install

# Copiaza restul codului si face build-ul de productie
COPY . .
RUN npm run build

# ---- Stage 2: Serve cu Nginx ----
FROM nginx:alpine

# Sterge configuratia default nginx
RUN rm /etc/nginx/conf.d/default.conf

# Copiaza configuratia nginx customizata
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copiaza fisierele buildate din stage 1
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
