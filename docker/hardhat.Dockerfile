FROM node:18-alpine

WORKDIR /app

COPY identeefi-smartcontract-solidty/package*.json ./
RUN npm ci --legacy-peer-deps || npm install --legacy-peer-deps

COPY identeefi-smartcontract-solidty/ ./

# Dummy defaults so hardhat.config.ts loads cleanly for local-only Hardhat node
ENV PRIVATE_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
ENV INFURA_API_KEY=local-hardhat-placeholder

RUN npx hardhat compile

EXPOSE 8545

CMD ["sh", "-c", "npx hardhat node --hostname 0.0.0.0 & sleep 4 && npx hardhat run scripts/deploy.js --network localhost && wait"]
