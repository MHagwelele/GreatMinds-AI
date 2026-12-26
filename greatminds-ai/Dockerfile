FROM node:24-bookworm-slim@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0
COPY server/runtime/package*.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund && npm cache clean --force
COPY server/*.mts server/rollout-preview.json ./server/
COPY src/types/ ./src/types/
USER node
CMD ["node", "server/index.mts"]
