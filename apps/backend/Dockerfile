FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
COPY apps/backend/package.json apps/backend/
COPY apps/storefront/package.json apps/storefront/
COPY apps/mobile/package.json apps/mobile/
RUN npm ci --workspace @dtc/backend --workspace @dtc/storefront --include-workspace-root --no-audit --no-fund
COPY eslint.config.ts ./
COPY apps/backend/ apps/backend/
RUN mkdir -p apps/backend/node_modules && npm run build --workspace @dtc/backend

FROM node:24-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PATH=/app/node_modules/.bin:$PATH
ENV PEAKGEAR_CATALOG_PATH=/app/catalog.json
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/apps/backend/node_modules ./apps/backend/node_modules
COPY --from=build /app/apps/backend/.medusa/server ./apps/backend/.medusa/server
COPY apps/storefront/src/mocks/catalog.json ./catalog.json
WORKDIR /app/apps/backend/.medusa/server
EXPOSE 9000
CMD ["sh", "-c", "medusa db:migrate && exec medusa start -H 0.0.0.0"]
