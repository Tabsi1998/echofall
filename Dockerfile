# ECHOFALL: Spielserver und Spiel in einem Abbild. Bauen und starten: ./install.sh
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY build.mjs ./
COPY src ./src
COPY public ./public
RUN npm run build

FROM node:24-alpine
ENV NODE_ENV=production PORT=3100
WORKDIR /app
COPY --from=build /app/dist ./dist
USER node
EXPOSE 3100
HEALTHCHECK --interval=30s --timeout=4s --start-period=10s --retries=3 CMD wget -qO /dev/null "http://127.0.0.1:${PORT}/healthz" || exit 1
CMD ["sh", "-c", "exec node dist/server.cjs 0.0.0.0 \"$PORT\""]
