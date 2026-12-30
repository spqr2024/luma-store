FROM node:24.24.0-bookworm-slim
WORKDIR /store
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm install --global pnpm@11.25.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build
USER node
CMD ["sh","-ec","node scripts/seed.mjs && exec node server.mjs"]
