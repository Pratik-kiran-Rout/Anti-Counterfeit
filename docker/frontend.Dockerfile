# Stage 1: Build optimized React production bundle
FROM node:18-alpine AS builder

WORKDIR /app

RUN apk add --no-cache python3 make g++ git

COPY identeefi-frontend-react/package*.json ./
RUN npm ci --legacy-peer-deps || npm install --legacy-peer-deps

COPY identeefi-frontend-react/ ./

ARG REACT_APP_API_URL=/api
ARG REACT_APP_CONTRACT_ADDRESS=0x5FbDB2315678afecb367f032d93F642f64180aa3
ARG REACT_APP_QR_COST=5
ARG REACT_APP_ONCHAIN=true
ARG REACT_APP_ADMIN_KEY=demo-admin-key
ARG REACT_APP_EXPLORER_TX_URL=
ENV REACT_APP_API_URL=${REACT_APP_API_URL}
ENV REACT_APP_CONTRACT_ADDRESS=${REACT_APP_CONTRACT_ADDRESS}
ENV REACT_APP_QR_COST=${REACT_APP_QR_COST}
ENV REACT_APP_ONCHAIN=${REACT_APP_ONCHAIN}
ENV REACT_APP_ADMIN_KEY=${REACT_APP_ADMIN_KEY}
ENV REACT_APP_EXPLORER_TX_URL=${REACT_APP_EXPLORER_TX_URL}
ENV TSC_COMPILE_ON_ERROR=true
ENV ESLINT_NO_DEV_ERRORS=true
ENV GENERATE_SOURCEMAP=false
ENV NODE_OPTIONS=--max-old-space-size=4096

RUN npm run build

# Stage 2: Serve static SPA and proxy /api requests via Nginx
FROM nginx:1.25-alpine

COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/build /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=15s --timeout=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1/ >/dev/null || exit 1

CMD ["nginx", "-g", "daemon off;"]
