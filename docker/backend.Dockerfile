FROM node:18-alpine

WORKDIR /app

COPY identeefi-backend-node/package*.json ./
RUN npm ci --omit=dev || npm install --omit=dev

COPY identeefi-backend-node/ ./

RUN mkdir -p /app/public/uploads/product /app/public/uploads/profile

EXPOSE 5000

HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "require('http').get('http://localhost:5000/health', r => process.exit(r.statusCode === 200 ? 0 : 1)).on('error', () => process.exit(1))"

CMD ["node", "postgres.js"]
