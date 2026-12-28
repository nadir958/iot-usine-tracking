FROM node:20-alpine AS builder

WORKDIR /app
COPY package.json .
RUN npm install

COPY index.html vite.config.js postcss.config.js tailwind.config.js ./
COPY src ./src
ARG VITE_DEMO_MODE=false
ENV VITE_DEMO_MODE=$VITE_DEMO_MODE
RUN npm run build

FROM nginx:1.27-alpine
RUN apk add --no-cache apache2-utils
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY docker-entrypoint.d/40-basic-auth.sh /docker-entrypoint.d/40-basic-auth.sh
RUN sed -i 's/\r$//' /docker-entrypoint.d/40-basic-auth.sh && chmod +x /docker-entrypoint.d/40-basic-auth.sh
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
