# Stage 1: Build optimized React production bundle
FROM node:18-alpine AS builder

WORKDIR /app

RUN apk add --no-cache python3 make g++ git

COPY identeefi-frontend-react/package*.json ./
RUN npm ci --legacy-peer-deps || npm install --legacy-peer-deps

COPY identeefi-frontend-react/ ./

ARG REACT_APP_API_URL=/api
ARG REACT_APP_CONTRACT_ADDRESS=0x0C778A1762BEb8878947E56966E56EC8F476ebAc
ENV REACT_APP_API_URL=${REACT_APP_API_URL}
ENV REACT_APP_CONTRACT_ADDRESS=${REACT_APP_CONTRACT_ADDRESS}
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
