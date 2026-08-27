FROM node:22-alpine AS dependencies
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile --prod

FROM node:22-alpine
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
WORKDIR /app
RUN addgroup -S litepublic && adduser -S litepublic -G litepublic
COPY --from=dependencies /app/node_modules ./node_modules
COPY --chown=litepublic:litepublic package.json ./
COPY --chown=litepublic:litepublic src ./src
COPY --chown=litepublic:litepublic public ./public
USER litepublic
EXPOSE 3000
CMD ["node", "src/server.js"]

