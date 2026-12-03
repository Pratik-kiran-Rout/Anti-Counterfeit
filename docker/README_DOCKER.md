# Running AuthentiScan / IdenteeFi Everywhere with Docker

This folder contains everything needed to run the full **PostgreSQL + Node.js/Express Backend + React/Nginx Frontend** stack in Docker on **Windows, macOS, or Linux** (locally or on any cloud VM).

---

## 1. Prerequisites

1. **Docker & Docker Compose**
   - Install **Docker Desktop** (Windows/macOS) or **Docker Engine + Docker Compose plugin** (Linux).
   - Verify Docker is running:
     ```bash
     docker --version
     docker compose version
     ```
2. **Git** (to clone the repository).
3. **Browser + Web3 Wallet** (for blockchain transactions — see **Section 5** for **Brave** setup).

---

## 2. Quick Start Commands (Clone & Run Everywhere)

Run these exact commands on any machine after installing Docker:

```bash
# 1. Clone the repository
git clone <YOUR_REPO_URL>
cd anti-counterfeit-product-identification-system-using-blockchain

# 2. (Optional) Customize ports/credentials if defaults conflict
cp docker/.env.example docker/.env

# 3. Build and start all containers (PostgreSQL + Backend + Frontend)
docker compose -f docker/docker-compose.yml up -d --build

# 4. Check container health and status
docker compose -f docker/docker-compose.yml ps
```

Once all three services show `healthy` / `running`:
- **Website (Frontend SPA)**: `http://localhost:3000`
- **Backend API**: `http://localhost:5000` (and proxied via `http://localhost:3000/api/`)
- **Backend Health Check**: `http://localhost:5000/health` (or `http://localhost:3000/api/health`)
- **PostgreSQL**: `localhost:5432` (database `postgres`, user `postgres`, password `postgres`)

---

## 3. Useful Docker Management Commands

```bash
# View live logs from all services
docker compose -f docker/docker-compose.yml logs -f

# View logs for a single service (postgres | backend | frontend)
docker compose -f docker/docker-compose.yml logs -f backend

# Stop containers (preserves database & uploaded images in Docker volumes)
docker compose -f docker/docker-compose.yml down

# Stop containers AND wipe database + upload volumes (fresh reset)
docker compose -f docker/docker-compose.yml down -v

# Rebuild after pulling code changes
docker compose -f docker/docker-compose.yml up -d --build --force-recreate
```

---

## 4. Default Login Accounts (Pre-Seeded Automatically)

`docker/postgres/init.sql` automatically initializes the PostgreSQL tables (`auth`, `profile`, `product`) and seeds the following accounts with `bcrypt` password hashes:

| Role | Username | Password | Organization Name |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin` | `admin` | System Administrator |
| **Manufacturer** | `manu` | `manu` | Manu Group |
| **Supplier** | `supp` | `supp` | CK Supplier |
| **Retailer** | `retailer` | `retailer` | RE retailer |

---

## 5. What You Need to Connect in Brave Browser (or Chrome)

Because the React frontend interacts with an EVM smart contract (`Identeefi.sol` at `0x0C778A1762BEb8878947E56966E56EC8F476ebAc`) directly from the browser (`window.ethereum` + `ethers.js` + Web3Modal), configure the following in **Brave**:

### A. Install & Set Up Wallet Extension in Brave
1. Install **MetaMask** in Brave (recommended — the app checks `window.ethereum` and labels prompts *"Make sure you have Metamask!"*) **OR** enable **Brave Wallet**:
   - If using **MetaMask** inside Brave: go to `brave://settings/web3` $\rightarrow$ set **Default Ethereum wallet** to **`Extensions (no fallback)`** (or **`MetaMask`**) so Brave's built-in wallet does not intercept `window.ethereum` ahead of MetaMask.
   - If using **Brave Wallet** directly: set **Default Ethereum wallet** to **`Brave Wallet (prefer extensions)`** or **`Brave Wallet`**.
2. Create or import an account in your wallet.

### B. Add & Switch to the Blockchain Network in Brave/MetaMask

> **Important Live Check Note**: During environment testing, `https://rpc-vanguard.vanarchain.com` failed DNS resolution. You can either use **Vanar Vanguard** (if reachable from your network), deploy to **Ethereum Sepolia**, or run the **built-in local Hardhat node** in Docker (`--profile local-chain`) with zero faucet tokens required!

#### Option 1: Built-in Local Hardhat Blockchain (Recommended for Instant Offline/Local Testing)
1. Start Docker with the `local-chain` profile and local contract address (`0x5FbDB2315678afecb367f032d93F642f64180aa3` is deployed automatically by `hardhat.Dockerfile`):
   ```bash
   REACT_APP_CONTRACT_ADDRESS=0x5FbDB2315678afecb367f032d93F642f64180aa3 docker compose -f docker/docker-compose.yml --profile local-chain up -d --build
   ```
   *(PowerShell: `$env:REACT_APP_CONTRACT_ADDRESS="0x5FbDB2315678afecb367f032d93F642f64180aa3"; docker compose -f docker/docker-compose.yml --profile local-chain up -d --build`)*
2. In MetaMask / Brave Wallet, add a custom network:
   - **Network Name**: `Hardhat Local`
   - **RPC URL**: `http://127.0.0.1:8545`
   - **Chain ID**: `31337`
   - **Currency Symbol**: `ETH`
3. Import Hardhat test account #0 private key (`0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80`, pre-funded with 10,000 test ETH — **local testing only, never send real funds**).

#### Option 2: Vanar Vanguard Testnet (Default `CONTRACT_ADDRESS`)
| Field | Value |
| :--- | :--- |
| **Network Name** | `Vanguard` (Vanar Vanguard Testnet) |
| **New RPC URL** | `https://rpc-vanguard.vanarchain.com` |
| **Chain ID** | `78600` (Hex: `0x13308`) |
| **Currency Symbol** | `VG` |
| **Block Explorer URL** | `https://explorer-vanguard.vanarchain.com` |

#### Option 3: Ethereum Sepolia Testnet
Deploy `Identeefi.sol` via `identeefi-smartcontract-solidty/scripts/deploy.js --network sepolia`, set `REACT_APP_CONTRACT_ADDRESS=<deployed_address>` in `docker/.env`, rebuild (`docker compose -f docker/docker-compose.yml up -d --build`), and switch MetaMask to **Sepolia** (`Chain ID: 11155111`).

### C. Browser Permissions Needed in Brave
1. **Brave Shields**: If wallet popups, local `http://localhost:3000/api/*` requests, or Pinata/Geocode requests are blocked, click the **Brave Shields (Lion) icon** in the address bar and allow scripts / disable strict fingerprint blocking for `localhost`.
2. **Camera Permission**: Required when opening **`/scanner`** (`ScannerPage.jsx`) to scan QR codes via `react-qr-reader`.
3. **Location Permission (GPS)**: Required on **`/add-product`** and **`/update-product-details`** so `navigator.geolocation` can capture latitude/longitude for reverse-geocoding.

---

## 6. How Porting Across Any Host Works

- **Same-Origin `/api` Reverse Proxy**: In Docker (`docker/frontend.Dockerfile`), the React app is built with `REACT_APP_API_URL=/api`. Nginx (`docker/nginx.conf`) serves the React bundle on port `80` (mapped to `3000` on host) and forwards `/api/*` directly to `http://backend:5000/*` over the internal `identeefi-net` Docker bridge network.
- That means you can run `docker compose -f docker/docker-compose.yml up -d --build` on localhost **or** on any remote cloud VM (`http://<SERVER_IP>:3000`) without editing `localhost:5000` in frontend code.
- **Note for Remote HTTP Deployment**: Modern browsers (including Brave) restrict camera (`getUserMedia`) and GPS (`navigator.geolocation`) on non-`localhost` origins unless served over **HTTPS**. On `http://localhost:3000`, both camera and GPS work directly; on a remote domain/IP, place an HTTPS reverse proxy (e.g., Caddy, Traefik, or Cloud Load Balancer) in front of port `3000`.
