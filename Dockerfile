FROM node:25-alpine@sha256:bdf2cca6fe3dabd014ea60163eca3f0f7015fbd5c7ee1b0e9ccb4ced6eb02ef4 AS deps

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci


FROM node:25-alpine@sha256:bdf2cca6fe3dabd014ea60163eca3f0f7015fbd5c7ee1b0e9ccb4ced6eb02ef4 AS builder

WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

ARG DEPLOYMENT_COMMIT_SHA
RUN npm run build


FROM node:25-alpine@sha256:bdf2cca6fe3dabd014ea60163eca3f0f7015fbd5c7ee1b0e9ccb4ced6eb02ef4 AS runner

WORKDIR /app

ARG DEPLOYMENT_COMMIT_SHA
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV DEPLOYMENT_COMMIT_SHA=$DEPLOYMENT_COMMIT_SHA

COPY --from=builder /app/public ./public
COPY --from=builder /app/migrations ./migrations
COPY --from=builder /app/scripts/migrate.mjs /app/scripts/schema.mjs /app/scripts/bootstrap-db.mjs /app/scripts/readiness.mjs ./scripts/
COPY --from=builder /app/src/app/blog/posts ./src/app/blog/posts
COPY --from=builder /app/src/app/projects/projects ./src/app/projects/projects
COPY --from=builder /app/src/resources/fonts ./src/resources/fonts
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

# Next writes image/ISR caches at runtime; source and public assets stay read-only
# to the application user. The official Node image supplies UID/GID 1000.
RUN mkdir -p .next/cache && chown -R node:node .next
USER node

EXPOSE 3000

CMD ["node", "server.js"]
