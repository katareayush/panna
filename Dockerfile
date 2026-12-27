FROM node:24-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:24-bookworm-slim AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN NEON_AUTH_BASE_URL=https://build.invalid NEON_AUTH_COOKIE_SECRET=build-only-placeholder-secret-000000000000 npm run build

FROM node:24-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
RUN groupadd --system panna && useradd --system --gid panna panna
COPY --from=builder --chown=panna:panna /app/.next/standalone ./
COPY --from=builder --chown=panna:panna /app/.next/static ./.next/static
COPY --from=builder --chown=panna:panna /app/public ./public
COPY --from=builder --chown=panna:panna /app/scripts/deliver-reminders.mjs ./scripts/deliver-reminders.mjs
COPY --from=builder --chown=panna:panna /app/scripts/check-reminders.mjs ./scripts/check-reminders.mjs
USER panna
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s CMD node -e 'fetch("http://127.0.0.1:3000/api/health").then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))'
CMD ["node", "server.js"]
