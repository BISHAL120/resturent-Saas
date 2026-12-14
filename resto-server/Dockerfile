# syntax=docker/dockerfile:1.7
#
# Production image for the RestoOS Express API.
# Node version matches the ">=22" engine in package.json.
#
# Build the API:
#   docker build -t resto-server .
#
# The job worker uses this same image with a different command:
#   docker run resto-server node dist/worker.js
# (docker-compose.prod.yml overrides `command` instead of building a second
# image, so the two services always run identical code.)

FROM node:22-alpine AS base
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
# Prisma detects the engine target from the openssl CLI; without it the
# generated client can pick the wrong musl build.
RUN apk add --no-cache openssl
# Pin the pnpm version to package.json "packageManager".
RUN corepack enable && corepack prepare pnpm@10.34.10 --activate
WORKDIR /app

# ── Dependencies ───────────────────────────────────────────────────────────
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY prisma ./prisma
COPY prisma.config.ts ./
# Dev dependencies are required to build and to run `prisma migrate deploy`.
RUN pnpm install --frozen-lockfile --ignore-workspace --ignore-scripts

# ── Build ──────────────────────────────────────────────────────────────────
FROM deps AS build
# prisma.config.ts resolves DATABASE_URL eagerly, even for `generate` (which
# never connects). A throwaway value keeps the build self-contained; the
# runtime stage gets the real URL from the container environment.
ENV DATABASE_URL=postgresql://build:build@localhost:5432/build
COPY tsconfig.json ./
COPY src ./src
RUN pnpm prisma generate && pnpm build

# ── Runtime (API) ──────────────────────────────────────────────────────────
FROM node:22-alpine AS runtime
ENV NODE_ENV=production
ENV PORT=4000
# libssl for Prisma's linux-musl-openssl-3.0.x query engine.
RUN apk add --no-cache openssl
WORKDIR /app

# Keep dev dependencies so the one-shot migrate service can run the Prisma CLI
# from this same image. `pnpm prune --prod` would remove prisma.
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/pnpm-workspace.yaml ./pnpm-workspace.yaml
COPY --from=build /app/prisma.config.ts ./prisma.config.ts
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/prisma ./prisma

RUN chown -R node:node /app
USER node
EXPOSE 4000

# Readiness: /api/health verifies the database and reports the jobs mode.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||4000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "dist/server.js"]
