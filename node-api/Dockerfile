FROM node:20-alpine

WORKDIR /app

RUN addgroup -S appgroup && adduser -S appuser -G appgroup

COPY package.json .
RUN npm install --omit=dev

COPY --chown=appuser:appgroup src ./src

USER appuser

EXPOSE 4000

CMD ["node", "src/index.js"]
