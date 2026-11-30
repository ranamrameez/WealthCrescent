FROM node:24-bookworm-slim

WORKDIR /app
ENV NODE_ENV=production
COPY package.json server.mjs ./
COPY src/ ./src/

USER node
EXPOSE 8080
CMD ["node", "server.mjs"]
