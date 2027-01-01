FROM node:24-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
USER node
EXPOSE 4000
# Node 24 menjalankan TypeScript langsung, jadi tidak perlu langkah build.
CMD ["node", "src/index.ts"]
