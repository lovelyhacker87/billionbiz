# Render Free Web Service Dockerfile — BillionBiz API + Embedded BullMQ Worker
# Builds @billionbiz/api (which embeds @billionbiz/worker when ENABLE_EMBEDDED_WORKER=true)
FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@10.34.10 --activate
WORKDIR /app

FROM base AS pruner
ARG APP_NAME=api
COPY . .
RUN npx turbo prune @billionbiz/${APP_NAME} --docker

FROM base AS builder
ARG APP_NAME=api
COPY --from=pruner /app/out/json/ .
RUN pnpm install --frozen-lockfile
COPY --from=pruner /app/out/full/ .
RUN pnpm turbo run build --filter=@billionbiz/${APP_NAME}...

FROM node:22-alpine AS runner
ARG APP_NAME=api
ENV NODE_ENV=production
WORKDIR /app
RUN addgroup -S billionbiz && adduser -S billionbiz -G billionbiz
COPY --from=builder --chown=billionbiz:billionbiz /app /app
USER billionbiz
ENV APP_ENTRY=apps/${APP_NAME}/dist/index.js
EXPOSE 8080 10000
CMD ["sh", "-c", "node ${APP_ENTRY}"]
