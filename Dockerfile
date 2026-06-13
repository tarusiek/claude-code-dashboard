# Claude Code Dashboard — self-host image.
# Build:  docker build -t claude-code-dashboard .
# Run:    docker run -p 3000:3000 \
#           -v "$HOME/.claude:/claude:ro" -e CLAUDE_DASHBOARD_HOME=/claude \
#           -v claude-dashboard-data:/app/.data \
#           claude-code-dashboard
# Then open http://localhost:3000

FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
RUN addgroup -S app && adduser -S app -G app
# standalone server + static assets
COPY --from=builder /app/public ./public
COPY --from=builder --chown=app:app /app/.next/standalone ./
COPY --from=builder --chown=app:app /app/.next/static ./.next/static
# dashboard-owned writable data dir
RUN mkdir -p /app/.data && chown app:app /app/.data
USER app
EXPOSE 3000
CMD ["node", "server.js"]
