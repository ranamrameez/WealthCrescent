FROM node:24-bookworm-slim AS valuation-build

WORKDIR /build
COPY webapp/package.json webapp/package-lock.json ./webapp/
RUN npm --prefix webapp ci
COPY webapp/scripts/ ./webapp/scripts/
COPY webapp/src/ ./webapp/src/
COPY functions/psxQuoteInputs.mjs functions/psxDataModel.mjs ./functions/
COPY backend/src/ ./backend/src/
RUN npm --prefix webapp run build:account-summary

FROM node:24-bookworm-slim

WORKDIR /app
ENV NODE_ENV=production
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev
COPY backend/server.mjs ./
COPY backend/src/ ./src/
COPY --from=valuation-build /build/backend/dist/account-summary-valuation.mjs ./dist/

USER node
EXPOSE 8080
CMD ["node", "server.mjs"]
