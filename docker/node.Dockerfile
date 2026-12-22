# Imagem de um conector MCP em Node, exposto em HTTP (Streamable HTTP, sem estado),
# pela entrada HTTP nativa do núcleo (MCP_TRANSPORTE=http). OAuth: veja DOCKER.md.
#
#   docker build -f docker/node.Dockerfile .

# O build roda na arquitetura da máquina que compila (o resultado é JavaScript puro),
# o que evita emulação lenta ao gerar a imagem arm64.
FROM --platform=$BUILDPLATFORM node:26-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.json ./
RUN npm ci --ignore-scripts
COPY src src
RUN ./node_modules/.bin/tsc -p tsconfig.json \
  && npm prune --omit=dev

FROM node:26-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33
ENV NODE_ENV=production
ENV MCP_TRANSPORTE=http MCP_HTTP_PORTA=8080
WORKDIR /app
# O conector roda só com node: tira npm, npx, corepack e yarn da imagem base (o tar, glob e minimatch
# do npm embutido traziam CVEs) e aplica as correções do Alpine.
# Bumpe ALPINE_UPGRADE_REV para invalidar o cache desta camada quando sair patch no Alpine.
ARG ALPINE_UPGRADE_REV=2026-12-20
RUN echo "Alpine upgrade rev: ${ALPINE_UPGRADE_REV}" \
  && apk upgrade --no-cache \
  && apk list --installed busybox ssl_client \
  && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack /opt/yarn-* \
    /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /usr/local/bin/yarn /usr/local/bin/yarnpkg
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist dist
LABEL org.opencontainers.image.source="https://github.com/danielsdian/mcp-scaza" \
      org.opencontainers.image.licenses="AGPL-3.0-only"
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s \
  CMD wget -qO- http://127.0.0.1:8080/healthz >/dev/null || exit 1
CMD ["node", "/app/dist/index.js"]
