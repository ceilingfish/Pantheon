FROM node:26-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS pnpm
# Keep in step with "packageManager" in package.json.
RUN npm install --global pnpm@10.30.3
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

FROM pnpm AS production-deps
RUN pnpm install --frozen-lockfile --prod

FROM pnpm AS build
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

# Serves the app, and also runs `node scripts/migrate.mts` before each deploy.
FROM base AS runner
ENV NODE_ENV=production
COPY --from=production-deps /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/.next ./.next
COPY public ./public
COPY package.json next.config.ts ./
COPY drizzle ./drizzle
COPY scripts/migrate.mts ./scripts/
USER node
EXPOSE 3000
CMD ["node", "node_modules/next/dist/bin/next", "start"]
