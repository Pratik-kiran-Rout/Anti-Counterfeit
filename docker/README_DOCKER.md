# Running AuthentiScan / IdenteeFi Everywhere with Docker

Needs only **Docker Desktop** (Windows/macOS) or **Docker Engine + Docker Compose plugin** (Linux). No local Node.js, PostgreSQL, or Hardhat installation is required.

---

## Option A: Run from Source (Anyone with the Repo)

```bash
git clone <your-repo-url>
cd Anti-Counterfeit
docker compose -f docker/docker-compose.yml --profile local-chain up -d --build
```

`docker/.env` is already included with working local-chain defaults (only copy/edit `docker/.env.example` if you change secrets for a real deployment). Open `http://localhost:3000`.

| Service | Container | Port |
| :--- | :--- | :--- |
| Frontend (React + Nginx) | `identeefi-frontend` | `3000` |
| Backend (Node / Express) | `identeefi-backend` | `5000` (proxied at `http://localhost:3000/api/`) |
| PostgreSQL 15 | `identeefi-postgres` | `5432` |
| Hardhat Local Chain | `identeefi-hardhat` | `8545` |

### Default Login Accounts (`http://localhost:3000/login`)

`docker/postgres/init.sql` automatically initializes all 8 tables (`auth`, `profile`, `product`, `credit_ledger`, `product_qr`, `custody_events`, `orders`, `receipt_use`) and seeds:

| Role | Username | Password | Organization Name |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin` | `admin` | System Administrator |
| **Manufacturer** | `manu` | `manu` | Manu Group |
| **Supplier** | `supp` | `supp` | CK Supplier |
| **Retailer** | `retailer` | `retailer` | RE retailer |

*(Public consumer routes `/`, `/scanner`, and `/passport` require no login.)*

---

## MetaMask Setup (One Time)

1. In **Brave**, go to `brave://settings/web3` and set **Default Ethereum wallet** to **`Extensions (no fallback)`** (or **`MetaMask`**) so Brave Wallet does not intercept `window.ethereum`.
2. Add the **Hardhat Local** network in MetaMask:
   - **Network Name**: `Hardhat Local`
   - **RPC URL**: `http://127.0.0.1:8545`
   - **Chain ID**: `31337`
   - **Currency Symbol**: `ETH`
3. **Import Hardhat test account #0** (already holds 10,000 test ETH—no funding command needed):
   - Private key: `0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80`
   - **Warning:** Never send real money to this address; it is a well-known public test key.
   - *(Or if using your own wallet address on local Hardhat, fund it with test ETH via:)*
   ```bash
   curl -X POST http://localhost:8545 -H "Content-Type: application/json" \
     -d '{"jsonrpc":"2.0","method":"hardhat_setBalance","params":["0xYOUR_ADDRESS","0x56BC75E2D63100000"],"id":1}'
   ```

*(Alternative public networks: deploy `Identeefi.sol` to **Sepolia** or **Vanar Vanguard**, set matching `CONTRACT_ADDRESS`, `REACT_APP_CONTRACT_ADDRESS`, and `REACT_APP_EXPLORER_TX_URL` in `docker/.env`, and rebuild `backend` + `frontend`.)*

---

## Option B: Pre-Built Docker Hub Images (No Source, No Build)

> **Security Note**: `REACT_APP_ADMIN_KEY` is baked into the frontend JS bundle at build time, so push to a **private** Docker Hub repository (or use a non-sensitive demo key). Backend `QR_PEPPER` and `ADMIN_KEY` are never baked—set them in `.env` at runtime.

### Publisher (Once)

Check your exact local image names first with `docker images` (the prefix depends on your Compose project/folder name—when invoked from `docker/docker-compose.yml`, the local names are `docker-backend`, `docker-frontend`, and `docker-hardhat`, unless overridden with `-p`):

```bash
docker login
docker compose -f docker/docker-compose.yml --profile local-chain build
docker build -f docker/postgres.Dockerfile -t YOURUSER/identeefi-db:1.0 .

docker tag docker-backend:latest  YOURUSER/identeefi-backend:1.0
docker tag docker-frontend:latest YOURUSER/identeefi-frontend:1.0
docker tag docker-hardhat:latest  YOURUSER/identeefi-hardhat:1.0

docker push YOURUSER/identeefi-db:1.0
docker push YOURUSER/identeefi-backend:1.0
docker push YOURUSER/identeefi-frontend:1.0
docker push YOURUSER/identeefi-hardhat:1.0
```

Share `docker/docker-compose.hub.yml` and `docker/.env.example` (no source files or `init.sql` needed—`init.sql` is baked into `identeefi-db:1.0`).

### User (Anywhere)

```bash
cp .env.example .env    # set HUB_USER=YOURUSER, QR_PEPPER, ADMIN_KEY
docker compose -f docker-compose.hub.yml --profile local-chain pull
docker compose -f docker-compose.hub.yml --profile local-chain up -d
```

Note: `REACT_APP_*` values are baked into the frontend image at build time. If you change them, rebuild and re-push `identeefi-frontend`.

---

## Health Check (`verify.sh`)

Run from the repository root in **Git Bash** (Windows) or **WSL / Linux / macOS**:

```bash
bash verify.sh
```

*(On Windows PowerShell: `& "C:\Program Files\Git\bin\bash.exe" verify.sh`)*

---

## Useful Commands

```bash
# Check container status
docker compose -f docker/docker-compose.yml --profile local-chain ps

# Follow backend logs
docker logs -f identeefi-backend

# Restart ONLY backend or frontend (never restarts hardhat or postgres)
docker compose -f docker/docker-compose.yml --profile local-chain up -d --no-deps --build backend
docker compose -f docker/docker-compose.yml --profile local-chain up -d --no-deps --build frontend

# Backup PostgreSQL
docker exec identeefi-postgres pg_dump -U postgres postgres > backup.sql
```

- **Avoid `docker compose ... down -v`**: it wipes the PostgreSQL volume (users, ledger, products) and uploaded product images.
- **If `identeefi-hardhat` restarts**: the local chain resets—clear MetaMask activity tab (`Settings -> Advanced -> Clear activity tab data`) and re-register test products.

---

## Scanner & Browser Notes

- **`/scanner` (`html5-qrcode`)**: Supports both live webcam scanning (allow camera permission via the address bar lock icon) and **Or upload QR image** (upload the downloaded QR PNG directly—fastest for local demos).
- **Camera / GPS on Remote Origins**: Browsers block camera (`getUserMedia`) and GPS (`navigator.geolocation`) on non-`localhost` HTTP origins. On `http://localhost:3000` both work directly; for remote servers, terminate HTTPS in front of port `3000`.
