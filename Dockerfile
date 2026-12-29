# Production Dockerfile for Railway / Render (Node 22 + Prisma + SQLite)
FROM node:22-bookworm-slim

WORKDIR /app

# OpenSSL is required by Prisma query engine
RUN apt-get update -y && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*

# Install dependencies cleanly
COPY package.json package-lock.json ./
COPY prisma ./prisma/
RUN npm ci

# Copy application source (excludes mobile/ via .dockerignore)
COPY . .

# Generate Prisma client & build Next.js production bundle
RUN npx prisma generate && npm run build

# Persistent directory for SQLite database (mount a volume here in Railway/Render)
RUN mkdir -p /data

ENV NODE_ENV=production
ENV PORT=3000
ENV DATABASE_URL="file:/data/prod.db"

EXPOSE 3000

CMD ["node", "scripts/start-prod.mjs"]
