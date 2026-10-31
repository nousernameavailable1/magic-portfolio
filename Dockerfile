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

ARG DEPLOYMENT_COMMIT_SHA
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV DEPLOYMENT_COMMIT_SHA=$DEPLOYMENT_COMMIT_SHA

COPY --from=builder /app/public ./public
COPY --from=builder /app/src ./src
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

# Next writes image/ISR caches at runtime; source and public assets stay read-only
# to the application user. The official Node image supplies UID/GID 1000.
RUN mkdir -p .next/cache && chown -R node:node .next
USER node

EXPOSE 3000

CMD ["node", "server.js"]
