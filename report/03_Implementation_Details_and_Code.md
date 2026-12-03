# Implementation Details, Source Code Walkthrough, and Technical Reference

> **Project**: Anti-Counterfeit Product Identification System Using Blockchain (**AuthentiScan / Identeefi**)  
> **Repository Root**: `anti-counterfeit-product-identification-system-using-blockchain`  
> **Document Scope**: Part 3 of 3 — Exhaustive code-level implementation guide covering every smart contract, Hardhat script/test, PostgreSQL schema/seed script, Express.js REST endpoint, React page/component/hook, Web3 wallet/chain configuration, Pinata IPFS & QR integration, local execution guide, and verified code audit findings.

---

## Table of Contents

1. [Repository Layout & Sub-Project Structure](#1-repository-layout--sub-project-structure)
2. [Smart Contract Implementation (`identeefi-smartcontract-solidty`)](#2-smart-contract-implementation-identeefi-smartcontract-solidty)
3. [Hardhat Configuration, Deployment, Simulation & Tests](#3-hardhat-configuration-deployment-simulation--tests)
4. [PostgreSQL Database Schema & Seed Implementation (`identeefi-postgres-database`)](#4-postgresql-database-schema--seed-implementation-identeefi-postgres-database)
5. [Backend Node.js / Express REST API (`identeefi-backend-node`)](#5-backend-nodejs--express-rest-api-identeefi-backend-node)
6. [Frontend Core Bootstrap, Routing & Auth (`identeefi-frontend-react`)](#6-frontend-core-bootstrap-routing--auth-identeefi-frontend-react)
7. [Admin & Stakeholder Portal Implementation](#7-admin--stakeholder-portal-implementation)
8. [Manufacturer Product Registration, IPFS & QR Implementation (`AddProduct.jsx`)](#8-manufacturer-product-registration-ipfs--qr-implementation-addproductjsx)
9. [QR Scanning & Public Consumer Verification (`ScannerPage.jsx`, `Product.jsx`)](#9-qr-scanning--public-consumer-verification-scannerpagejsx-productjsx)
10. [Supply-Chain Custody Update Implementation (`UpdateProduct.jsx`, `UpdateProductDetails.jsx`)](#10-supply-chain-custody-update-implementation-updateproductjsx-updateproductdetailsjsx)
11. [Web3 Wallet, Network Constants & Auxiliary Template Modules](#11-web3-wallet-network-constants--auxiliary-template-modules)
12. [Complete REST API Endpoint & Smart Contract ABI Reference](#12-complete-rest-api-endpoint--smart-contract-abi-reference)
13. [Step-by-Step Local Environment Setup & Runbook](#13-step-by-step-local-environment-setup--runbook)
14. [Codebase Audit: Observed Discrepancies, Bugs & Remediation Code](#14-codebase-audit-observed-discrepancies-bugs--remediation-code)

---

## 1. Repository Layout & Sub-Project Structure

The repository root `anti-counterfeit-product-identification-system-using-blockchain/` is partitioned into four self-contained sub-projects plus root documentation (`README.md` and `user-manual.pdf`):

```text
anti-counterfeit-product-identification-system-using-blockchain/
├── README.md
├── user-manual.pdf
├── identeefi-smartcontract-solidty/
│   ├── contracts/
│   │   └── Identeefi.sol                  # Deployed EVM provenance contract (Solidity ^0.8.17)
│   ├── scripts/
│   │   ├── deploy.js                      # Hardhat deployment script
│   │   └── run.js                         # Local Hardhat execution smoke script
│   ├── test/
│   │   └── test.js                        # EIP-712 + ecsign + CounterField/GnosisSafe test
│   ├── typechain/
│   │   ├── Identeefi.d.ts                 # Auto-generated TypeScript contract bindings
│   │   ├── index.ts
│   │   └── factories/Identeefi__factory.ts
│   ├── hardhat.config.ts                  # Multi-chain RPCs (Vanar, Sepolia, BSC, Polygon, etc.)
│   ├── package.json
│   └── tsconfig.json
├── identeefi-postgres-database/
│   ├── create_table.txt                   # DDL for public.auth, public.profile, public.product
│   ├── export.js                          # Node.js seed & verification script
│   ├── auth.csv                           # Seed credentials (admin, supp, manu, retailer)
│   ├── profile.csv                        # Seed company profiles
│   ├── product.csv                        # Sample Chanel product serial records
│   └── package.json
├── identeefi-backend-node/
│   ├── postgres.js                        # Express REST API (:5000) + pg + bcrypt + multer
│   ├── .env                               # PORT=5000, PG_* defaults
│   ├── package.json
│   └── public/uploads/
│       ├── product/                       # Uploaded product images
│       └── profile/                       # Uploaded company profile avatars
└── identeefi-frontend-react/
    ├── package.json
    ├── .env                               # NODE_PATH=./src, TSC/ESLINT flags
    ├── craco.config.js / webpack.config.js
    └── src/
        ├── App.js / index.js
        ├── api/axios.js                   # Base URL: http://localhost:5000
        ├── context/AuthProvider.js        # React Context auth state
        ├── hooks/                         # useAuth, Redux hooks, useAxios, legacy staking hooks
        ├── constants/                     # chains.ts, networks.ts, networkconfig.ts, application.ts
        ├── connection/index.ts            # @web3-react connectors (MetaMask, WalletConnect)
        ├── redux/                         # configureStore.ts, walletSlice, themeSlice, botSlice
        ├── utils/
        │   ├── Identeefi.json             # Active Hardhat artifact (ABI + bytecode)
        │   ├── CounterField.json          # Alternate EIP-712 + Ownable contract artifact
        │   └── index.ts                   # Formatters, chainChangeRequest, addChainToMetamask
        └── components/
            ├── Layout.js, RequireAuth.js, QrScanner.js, Button.js, LinkButton.js
            ├── home/                      # Home.jsx, Hero.jsx, Navbar.jsx, Login.jsx, Guide.jsx, etc.
            ├── wagmi/                     # config.ts, account.tsx, wallet-options.tsx, index.jsx
            ├── WalletButtons/index.jsx
            └── pages/                     # Admin, Manufacturer, Supplier, Retailer, AddProduct,
                                           # ScannerPage, Product, AuthenticProduct, FakeProduct,
                                           # UpdateProduct, UpdateProductDetails, AddAccount,
                                           # ManageAccount, Profile, WalletConnect, NetworkCheck
```

---

## 2. Smart Contract Implementation (`identeefi-smartcontract-solidty`)

### 2.1 `contracts/Identeefi.sol` (Lines 1–115)

`Identeefi.sol` compiles under `pragma solidity ^0.8.17;` and imports `hardhat/console.sol` for local diagnostic logging.

#### Custom Errors & State Variables
```solidity
error ProductHasSameRegisterAndExpiry();
error ProductIsExpired();

contract Identeefi {
    address public owner; //admin

    struct Product {
        string name;
        string serialNumber;
        string description;
        string brand;
        string image;
        mapping(uint => ProductHistory) history;
        uint historySize;
    }

    mapping(string => Product) products;
    mapping(uint => ProductHistory) history;

    struct ProductHistory {
        uint id;
        string actor;
        string location;
        uint256 initialize_timestamp;
        uint256 expire_timestamp;
        bool isSold;
    }
```

Key implementation details:
- **`products` mapping**: Keyed by `serialNumber` (`string`), allowing $O(1)$ Keccak-256 slot lookup without iterating over a global array of all products.
- **1-based nested `history` mapping**: Inside each `Product`, `historySize` starts at `0`, and `addProductHistory` executes `p.historySize++` before indexing `p.history[p.historySize]`, storing checkpoints at keys `1, 2, ..., historySize`.
- **Unused top-level `history` mapping**: Line 21 declares `mapping(uint => ProductHistory) history;` at contract scope, which occupies storage slot `2` but is not written by contract functions (checkpoints live inside `products[_serialNumber].history`).

#### Events
- `ProductRegistered(string serialNumber, string name, string brand, string description, string image, string actor, string location, uint256 expire_timestamp)`
- `ProductHistoryAdded(string serialNumber, uint id, string actor, string location, uint256 initialize_timestamp, uint256 expire_timestamp, bool isSold)`

#### `registerProduct(...)` (Lines 54–81)
```solidity
function registerProduct(
    string memory _name,
    string memory _brand,
    string memory _serialNumber,
    string memory _description,
    string memory _image,
    string memory _actor,
    string memory _location,
    uint256 _expire_timestamp
) public {
    if (block.timestamp >= (block.timestamp + _expire_timestamp)) {
        revert ProductHasSameRegisterAndExpiry();
    }
    Product storage p = products[_serialNumber];

    p.name = _name;
    p.brand = _brand;
    p.serialNumber = _serialNumber;
    p.description = _description;
    p.image = _image;
    p.historySize = 0;

    addProductHistory(_serialNumber, _actor, _location, block.timestamp, _expire_timestamp, false);
    emit ProductRegistered(
        _serialNumber,
        _name,
        _brand,
        _description,
        _image,
        _actor,
        _location,
        _expire_timestamp
    );
}
```
Execution trace:
1. Validates `_expire_timestamp > 0` via checked addition `(block.timestamp + _expire_timestamp)` (reverts with `ProductHasSameRegisterAndExpiry()` if `_expire_timestamp == 0`).
2. Obtains a `storage` pointer `p` to `products[_serialNumber]` and populates product metadata.
3. Initializes `p.historySize = 0` and immediately invokes `addProductHistory(...)` with `initialize_timestamp = block.timestamp` and `_isSold = false`.
4. Emits `ProductRegistered` (after `addProductHistory` emits `ProductHistoryAdded`).

#### `addProductHistory(...)` (Lines 83–101)
```solidity
function addProductHistory(
    string memory _serialNumber,
    string memory _actor,
    string memory _location,
    uint256 _initialize_timestamp,
    uint256 _expire_timestamp,
    bool _isSold
) public {
    Product storage p = products[_serialNumber];
    p.historySize++;
    p.history[p.historySize] = ProductHistory(
        p.historySize,
        _actor,
        _location,
        _initialize_timestamp,
        _expire_timestamp,
        _isSold
    );

    emit ProductHistoryAdded(
        _serialNumber,
        p.historySize,
        _actor,
        _location,
        _initialize_timestamp,
        _expire_timestamp,
        _isSold
    );

    console.log("i1: %s", p.historySize);
    console.log("Product History added: %s", p.history[p.historySize].actor);
    console.log("Product : %s", p.name);
}
```

#### `getProduct(string memory _serialNumber)` (Lines 103–112)
```solidity
function getProduct(string memory _serialNumber)
    public
    view
    returns (string memory, string memory, string memory, string memory, string memory, ProductHistory[] memory)
{
    ProductHistory[] memory pHistory = new ProductHistory[](products[_serialNumber].historySize);
    for (uint i = 0; i < products[_serialNumber].historySize; i++) {
        pHistory[i] = products[_serialNumber].history[i + 1];
        if (pHistory[i].expire_timestamp > 0 && block.timestamp > pHistory[i].expire_timestamp) {
            revert ProductIsExpired();
        }
    }
    return (
        products[_serialNumber].serialNumber,
        products[_serialNumber].name,
        products[_serialNumber].brand,
        products[_serialNumber].description,
        products[_serialNumber].image,
        pHistory
    );
}
```
Notice that `getProduct` allocates an in-memory `ProductHistory[]` array of length `historySize`, copies 1-based mapping entries `history[i + 1]` into 0-based memory indices `pHistory[i]`, enforces expiration on every entry, and returns a 6-element tuple.

---

## 3. Hardhat Configuration, Deployment, Simulation & Tests

### 3.1 `hardhat.config.ts`

`hardhat.config.ts` loads `.env` (`PRIVATE_KEY`, `INFURA_API_KEY`—note both throw at startup if absent) and configures 11 EVM networks plus 7 Solidity compiler versions (`0.8.20`, `0.8.7`, `0.8.17`, `0.7.5`, `0.4.19`, `0.6.6`, `0.4.17`) with optimizer enabled (`runs: 1`):

- **Vanar Vanguard (`vanar`)**: `chainId: 78600`, `url: "https://rpc-vanguard.vanarchain.com"`
- **Sepolia (`sepolia`)**: `chainId: 11155111`, `url: "https://sepolia.infura.io/v3/"`
- **BSC Testnet (`bsctestnet`)**: `chainId: 97`, `url: "https://data-seed-prebsc-1-s1.binance.org:8545/"`
- **Polygon Mumbai (`mumbai`)**: `chainId: 80001`, `url: "https://polygon-mumbai-bor-rpc.publicnode.com"`
- **Hardhat Local (`hardhat`)**: `chainId: 31337` (default network)
- **TypeChain target**: `outDir: "typechain"`, `target: "ethers-v5"` (producing `typechain/Identeefi.d.ts` and `typechain/factories/Identeefi__factory.ts`).

### 3.2 `scripts/deploy.js` & `scripts/run.js`

- **`scripts/deploy.js`**: Fetches `[deployer, accountOne]` via `hre.ethers.getSigners()`, prints deployer balance, deploys `"Identeefi"`, waits for `await productContract.deployed()`, and logs `Identeefi address: <address>`.
- **`scripts/run.js`**: Local lifecycle demonstration:
  1. Computes `now = Math.floor(new Date().getTime() / 1000)` and `expireTime = Math.floor(now + 86400)` (+24 hours).
  2. Calls `registerProduct("name", "brand", "001", "description", "image", "Manu Group", "loc", expireTime)`.
  3. Calls `addProductHistory("001", "Manu Group", "loc", now, expireTime, false)`.
  4. Calls `getProduct("001")` and logs the tuple.

### 3.3 `test/test.js` & `CounterField.json`

`test/test.js` tests a companion contract (`CounterField`, whose ABI and bytecode are saved in `identeefi-frontend-react/src/utils/CounterField.json`) alongside `GnosisSafe`:
1. Deploys `GnosisSafe` and `CounterField`; verifies `expect(await identeefi.owner()).to.be.equal(owner.address)`.
2. Constructs an EIP-712 digest using `DomainSeparator = keccak256(defaultAbiCoder.encode(["string", "address"], ["0x01", identeefi.address]))`, `message = keccak256(defaultAbiCoder.encode(["string"], [serialNumber]))`, and `finalHash = keccak256(solidityPack(["bytes1", "bytes1", "bytes32", "bytes32"], ["0x19", "0x01", DomainSeparator, message]))`.
3. Signs `finalHash` off-chain using `ethereumjs-util`'s `ecsign(Buffer.from(finalHash.slice(2), "hex"), Buffer.from(owner.privateKey.slice(2), "hex"))`, packs `0x${r}${s}${v}`, and submits `registerProduct(..., signature)` from `accountOne`.
4. Asserts `productSerialNumber === "SN123"` and `productHistory.length === 1`.

*(Note: `CounterField.sol` and `GnosisSafe.sol` are not present in `contracts/` in this workspace snapshot, though `CounterField.json` remains in `identeefi-frontend-react/src/utils/`.)*

---

## 4. PostgreSQL Database Schema & Seed Implementation (`identeefi-postgres-database`)

### 4.1 Schema Definition (`create_table.txt`)

```sql
create table public.auth
(
    username varchar(50) not null,
    password varchar(50) not null,
    id       serial,
    role     varchar(50) not null,
    primary key (id, username)
);
create unique index username_id on public.auth (username);

create table public.profile
(
    name        varchar(50),
    description varchar(500),
    username    varchar(50) not null,
    website     varchar,
    location    varchar(50),
    image       varchar(50),
    role        varchar(50),
    id          serial primary key
);

create table public.product
(
    name         varchar(50),
    serialnumber varchar(50) default nextval('product_productid_seq'::regclass) not null primary key,
    brand        varchar(50)
);
```

### 4.2 Seed Data & `export.js`

- **`auth.csv`**: 4 default accounts: `admin/admin/admin`, `supp/supp/supplier`, `manu/manu/manufacturer`, `retailer/retailer/retailer`.
- **`profile.csv`**: 3 organizational profiles (`Manu Group` [`manu`], `CK Supplier` [`supp`], `RE retailer` [`retailer`]).
- **`product.csv`**: 6 sample entries including Chanel handbags (`c12345`, `c123`, `c32145`, `c54321`, `456`).
- **`export.js`**: Connects to `localhost:5432` (`postgres/postgres/postgres`), inserts the 4 accounts (note `supplierhoon` vs `supp`), 3 profiles, and 5 sample products, and prints verification queries. (An alternative CSV stream parser using `csv-parser` is included as commented code in lines 15–47.)

---

## 5. Backend Node.js / Express REST API (`identeefi-backend-node`)

All backend logic resides in `identeefi-backend-node/postgres.js` (237 lines, running on port `5000`).

### 5.1 Database Client & Middleware Initialization
```javascript
const app = express();
app.use(bodyParser.json());
app.use(cors());
const port = 5000;

const client = new Client({
    host: process.env.PG_HOST || "localhost",
    user: process.env.PG_USER || "postgres",
    port: process.env.PG_PORT ? parseInt(process.env.PG_PORT) : 5432,
    password: process.env.PG_PASSWORD || "postgres",
    database: process.env.PG_DATABASE || "postgres"
});
```
Connection failure is caught gracefully (`client.connect().catch(...)`) so the Express HTTP server still starts and serves static endpoints even if PostgreSQL is offline.

### 5.2 Multer File Storage Engines
Two `multer.diskStorage` instances save uploaded files using their original client filenames (`file.originalname`):
- `storageProduct` $\rightarrow$ `public/uploads/product`
- `storageProfile` $\rightarrow$ `public/uploads/profile`

### 5.3 Endpoint Implementation Details
- **`POST /auth/:username/:password`** (lines 104–132): Queries `auth` by `username`, returns `404` if no rows exist, and returns `200` with `data.rows` on match (see Section 14 for the commented-out line 111 bug).
- **`POST /addaccount`** (lines 134–140): Hashes `req.body.password` via `await bcrypt.hash(password, 10)` and calls parameterized `createAccount(username, hashedPassword, role)`.
- **`POST /changepsw`** (lines 142–146): Updates `auth.password` for `username`.
- **`GET /profileAll`** & **`GET /profile/:username`** (lines 150–163): Returns all profiles (for Admin `DataGrid`) or single profile array (for `Profile.jsx`, `AddProduct.jsx`, `UpdateProductDetails.jsx`).
- **`POST /addprofile`** (lines 165–171): Inserts `(username, name, description, website, location, image, role)` into `profile`.
- **`POST /upload/profile`** & **`POST /upload/product`** (lines 175–205): Accepts single multipart field `'image'`. (Note: does not send a success JSON response on clean upload completion.)
- **`GET /file/profile/:fileName`** & **`GET /file/product/:fileName`** (lines 207–220): Streams image files via `res.sendFile(filePath)`.
- **`GET /product/serialNumber`** & **`POST /addproduct`** (lines 223–233): Returns all registered `serialnumber` values for frontend duplicate checking, and inserts `(serialNumber, name, brand)` into `product`.

---

## 6. Frontend Core Bootstrap, Routing & Auth (`identeefi-frontend-react`)

### 6.1 Entry Point (`src/index.js`) & Axios (`src/api/axios.js`)
`src/index.js` wraps `<App />` inside:
1. `<Provider store={store}>` (Redux Toolkit store from `src/redux/configureStore.ts`)
2. `<AuthProvider>` (`src/context/AuthProvider.js` holding `{ auth, setAuth }`)
3. `<BrowserRouter>` (`react-router-dom`)

(`WagmiProvider`, `QueryClientProvider`, and `NetworkCheck` are commented out at the root level in `index.js` and `App.js`, with `WalletConnect.jsx` creating its own local `<WagmiProvider>` + `<QueryClientProvider>`.)

`src/api/axios.js` configures the default Axios instance with `baseURL: 'http://localhost:5000'`.

### 6.2 Role-Based Route Protection (`src/components/RequireAuth.js` & `src/App.js`)
```javascript
const RequireAuth = ({ allowedRoles }) => {
    const { auth } = useAuth();
    const location = useLocation();
    return (
        allowedRoles.includes(auth?.role)
            ? <Outlet />
            : <Navigate to="/login" state={{ from: location }} replace />
    );
};
```
`src/App.js` groups routes into:
- **Public**: `/`, `/login`, `/scanner`, `/product`, `/authentic-product`, `/fake-product`, `/walletbuttons`, `/wallettest`
- **Admin (`["admin"]`)**: `/admin`, `/add-account`, `/manage-account`
- **Supply Chain Shared (`["manufacturer", "supplier", "retailer"]`)**: `/profile`, `/update-product`, `/update-product-details`
- **Role Dashboards**: `/manufacturer` + `/add-product` (`["manufacturer"]`), `/supplier` (`["supplier"]`), `/retailer` (`["retailer"]`).

---

## 7. Admin & Stakeholder Portal Implementation

### 7.1 `Login.jsx`
- Submits `POST /auth/${user}/${pwd}` using the Axios instance from `src/api/axios.js`.
- Extracts `const role = res?.data[0].role;`, calls `setAuth({ user, pwd, role })`, and redirects via `navigate(\`/${role}\`, { replace: true })`.

### 7.2 `Admin.jsx`, `AddAccount.jsx` & `ManageAccount.jsx`
- **`Admin.jsx`**: Provides navigation buttons to `/add-account` and `/manage-account`.
- **`AddAccount.jsx`**: Validates password confirmation (`pwd === pwd2` UI check), provides role `Autocomplete` (`["manufacturer", "supplier", "retailer"]`), previews avatar image via `URL.createObjectURL`, and sequentially posts to `http://localhost:5000/addaccount`, `http://localhost:5000/addprofile`, and `http://localhost:5000/upload/profile`.
- **`ManageAccount.jsx`**: Fetches `GET http://localhost:5000/profileAll` and displays 7 columns (`name`, `description`, `username`, `website`, `location`, `role`, `image`) inside `@mui/x-data-grid`'s `<DataGrid>` (`pageSize={5}`).

### 7.3 `Manufacturer.jsx`, `Supplier.jsx`, `Retailer.jsx` & `Profile.jsx`
- **Wallet Gatekeeping**: All three role dashboards track `connected` state synced to `sessionStorage.getItem('walletConnected')` and clear `sessionStorage` on `beforeunload` or **Logout**. **Check Profile** and **Add Product / Update Product** buttons remain `disabled={!connected}` until MetaMask (`eth_requestAccounts`) or Web3Modal completes connection.
- **`Manufacturer.jsx`** initializes `createWeb3Modal` + `defaultWagmiConfig` with `vanarChain` (`0x13308`), `mainnet`, `arbitrum`, `polygon`, `sepolia`, and `bscTestnet` (`enableEmail: true`, `enableAnalytics: true`, `enableOnramp: true`).
- **`Profile.jsx`**: Fetches `GET http://localhost:5000/profile/${auth.user}` and displays the organization's avatar (`http://localhost:5000/file/profile/${imageName}`), name, description, role, website, and location.

---

## 8. Manufacturer Product Registration, IPFS & QR Implementation (`AddProduct.jsx`)

`identeefi-frontend-react/src/components/pages/AddProduct.jsx` (581 lines) orchestrates the most complex pipeline in the codebase:

1. **Contract Target**:
   ```javascript
   const CONTRACT_ADDRESS = '0x0C778A1762BEb8878947E56966E56EC8F476ebAc';
   const contractABI = abi.abi; // imported from ../../utils/Identeefi.json
   const explorerBaseUrl = 'https://explorer-vanguard.vanarchain.com/tx/';
   ```
2. **Mount Initialization (`useEffect`)**:
   - `findMetaMaskAccount()` queries `window.ethereum.request({ method: "eth_accounts" })`.
   - `getUsername()` calls `GET http://localhost:5000/profile/${auth.user}` to populate `manuName`.
   - `getCurrentTimeLocation()` sets `manuDate = dayjs().unix()` and reads `navigator.geolocation.getCurrentPosition(...)` into `(manuLatitude, manuLongtitude)`.
3. **Reverse Geocoding (`useEffect` on `[manuLatitude, manuLongtitude]`)**:
   - Configures `Geocode.setApiKey(...)` and calls `Geocode.fromLatLng(manuLatitude, manuLongtitude)`.
   - Sanitizes commas in the resulting street address: `setManuLocation(address.replace(/,/g, ';'))`.
4. **Serial Uniqueness Pre-Check (`checkUnique()`)**:
   - Fetches `GET http://localhost:5000/product/serialNumber`, extracts `product.serialnumber`, checks if `serialNumber` already exists, and sets `isUnique`. *(Note: Because React `setState` is asynchronous, checking `isUnique` on line 366 immediately after `await checkUnique()` reads the previous render's `isUnique` value, which defaults to `true` on the first submission!)*
5. **Pinata IPFS Uploads (`uploadImageToIPFS` & `uploadMetadataToIPFS`)**:
   - Posts image binary and a `metadata.json` `Blob` to `https://api.pinata.cloud/pinning/pinFileToIPFS`, returning `https://aquamarine-accessible-takin-121.mypinata.cloud/ipfs/${IpfsHash}`.
6. **Smart Contract Transaction (`registerProduct`)**:
   ```javascript
   const provider = new ethers.providers.Web3Provider(ethereum);
   const signer = provider.getSigner();
   const productContract = new ethers.Contract(CONTRACT_ADDRESS, contractABI, signer);

   const registerTxn = await productContract.registerProduct(
       name,
       brand,
       serialNumber,
       description.replace(/,/g, ';'),
       image.file.name,
       manuName,
       manuLocation,
       manuDate.toString()
   );
   const receipt = await registerTxn.wait();
   setLoading(receipt.transactionHash);
   ```
   When `loading.length === 66` (`0x` + 64 hex chars), the UI renders a clickable `<Link>` to `https://explorer-vanguard.vanarchain.com/tx/<txHash>`.
7. **QR Code Generation & PNG Download**:
   - `generateQRCode(serialNumber)` sets `qrData = CONTRACT_ADDRESS + ',' + serialNumber`.
   - `<QRCode value={qrData} id="QRCode" />` renders an HTML `<canvas>`.
   - `downloadQR()` exports `canvas.toDataURL("image/png")` as `${serialNumber}.png`.

---

## 9. QR Scanning & Public Consumer Verification (`ScannerPage.jsx`, `Product.jsx`)

### 9.1 `QrScanner.js` & `ScannerPage.jsx`
- `QrScanner.js` wraps `QrReader` from `react-qr-reader`, updating local `data` on `result?.text` and forwarding it via `props.passData(data)`.
- `ScannerPage.jsx` splits `qrData` on `","` and evaluates `arr[0]` against `CONTRACT_ADDRESS` (`0x0C778A1762BEb8878947E56966E56EC8F476ebAc`):
  - **Mismatch** $\rightarrow$ `navigate('/fake-product')` (`FakeProduct.jsx`).
  - **Match + `auth.role` is `"supplier"` or `"retailer"`** $\rightarrow$ `navigate('/update-product', { state: { qrData } })`.
  - **Match + Consumer/Other** $\rightarrow$ `navigate('/authentic-product', { state: { qrData } })`.

### 9.2 `AuthenticProduct.jsx` & `Product.jsx`
- **`AuthenticProduct.jsx`**: Displays *"Congrats! Your Product is Authentic"*, prompts the consumer to click **Connect Wallet** (`eth_requestAccounts`), and automatically navigates to `/product` with `{ state: { qrData } }` once `currentAccount` is non-empty.
- **`Product.jsx`**:
  1. Splits `qrData` into `[contractAddress, serialNumber]`.
  2. Verifies `contractAddress === CONTRACT_ADDRESS` and calls `await productContract.getProduct(data[1].toString())`.
  3. Parses the flattened tuple string (`setData(product.toString())`):
     - `arr[1]` $\rightarrow$ `name`, `arr[2]` $\rightarrow$ `brand`, `arr[3].replace(/;/g, ",")` $\rightarrow$ `description`, `arr[4]` $\rightarrow$ `getImage(arr[4])` (`http://localhost:5000/file/product/${imageName}`).
     - Loops `i = 5; i < arr.length; i += 5`! *(Note: `Identeefi.sol` `ProductHistory` actually has **6** fields—`id, actor, location, initialize_timestamp, expire_timestamp, isSold`—whereas `CounterField.json` has **5** fields—`id, actor, location, timestamp, isSold`. See Section 14 for exact field alignment analysis!)*
  4. Renders each checkpoint inside `@mui/lab`'s `<Timeline>` with formatted `dayjs(item.timestamp * 1000)` timestamps, `Location`, `Actor`, and final `IsSold` status.

---

## 10. Supply-Chain Custody Update Implementation (`UpdateProduct.jsx`, `UpdateProductDetails.jsx`)

- **`UpdateProduct.jsx`** mirrors `Product.jsx` to inspect the scanned item's existing on-chain details and timeline, adding an **Update Product** button that navigates to `/update-product-details` with `{ state: { qrData } }`.
- **`UpdateProductDetails.jsx`**:
  1. Reads `serialNumber` from `qrData.split(",")[1]`.
  2. Fetches operator `currName` from `GET http://localhost:5000/profile/${auth.user}`.
  3. Captures live `currDate = dayjs().unix()` and GPS coordinates `(currLatitude, currLongtitude)` $\rightarrow$ reverse-geocoded `currLocation` (`;` delimited).
  4. Conditionally renders `<Autocomplete options={["true", "false"]}>` for **Is Sold?** only when `auth.role !== 'supplier'` (so suppliers cannot mark a product sold; only retailers can).
  5. Submits `productContract.addProductHistory(serialNumber, currName, currLocation, currDate.toString(), isSold)` via MetaMask signer (`ethers.js`). *(Note the 5-argument call vs. 6-argument `Identeefi.sol` signature detailed in Section 14.)*

---

## 11. Web3 Wallet, Network Constants & Auxiliary Template Modules

The frontend repository includes both the active `ethers.js` + `WalletConnect.jsx` implementation and scaffolding from a broader multi-chain DeFi/staking template:

| File | Purpose & Active Status |
| :--- | :--- |
| `src/components/pages/WalletConnect.jsx` | **Active**: Configures `defaultWagmiConfig` + `createWeb3Modal` (`projectId: '7236c984a38479e85f91b945bd9076a8'`) with `vanarChain` (`0x13308`), `mainnet`, `arbitrum`, `polygon`, `sepolia`, `bscTestnet`, and renders `<w3m-button />`. |
| `src/constants/chains.ts` | Defines `SupportedChainId` (`GOERLI=5`, `MANTLE_TESTNET=5001`, `VANAR_TESTNET=78600`, `SEPOLIA=11155111`, `BSC=97`, `HARDHAT_NETWORK=31337`) and `chainConfig` objects for `wallet_addEthereumChain`. |
| `src/constants/networks.ts` & `networkconfig.ts` | Exports `RPC_URLS` map and `vanarChain` chain definition (`VG`, `0x13308`). |
| `src/utils/index.ts` | Implements `shortenAddress`, number formatters, `chainChangeRequest` (`wallet_switchEthereumChain`), and `addChainToMetamask` (`wallet_addEthereumChain`). |
| `src/pages/NetworkCheck.jsx` & `ChangeNetwork.jsx` | Network switcher guard components (`NetworkCheck` imported in `App.js` / `index.js`, currently commented out). |
| `src/connection/index.ts`, `src/redux/slices/walletSlice/`, `src/hooks/useContract/*` | **Template / Legacy Modules**: `@web3-react` MetaMask/WalletConnect connectors and commented-out staking hooks (`useStakingManager`, `useStakingDatabase`, `useRewardManager`, `useGetTotalStake`, `useGetUserReward`, `useGetUserStakeAmount`). |
| `src/components/wagmi/*` & `src/components/WalletButtons/index.jsx` | Experimental Wagmi v2 / Web3Modal test routes (`/walletbuttons`, `/wallettest`). |

---

## 12. Complete REST API Endpoint & Smart Contract ABI Reference

### 12.1 Backend REST Endpoints (`http://localhost:5000`)

| Method & Path | Request Parameters / Body | Database / FS Action | Response |
| :--- | :--- | :--- | :--- |
| `GET /authAll` | None | `SELECT * FROM auth` | JSON array of auth rows |
| `POST /auth/:username/:password` | URL params `username`, `password` | `SELECT * FROM auth WHERE username = ...` | `200` user rows / `401` / `404` / `500` |
| `POST /addaccount` | JSON `{ username, password, role }` | `bcrypt.hash(password, 10)` + `INSERT INTO auth` | `'Data inserted'` |
| `POST /changepsw` | JSON `{ username, password }` | `UPDATE auth SET password = $1 WHERE username = $2` | `'Data updated'` |
| `GET /profileAll` | None | `SELECT * FROM profile` | JSON array of profiles |
| `GET /profile/:username` | URL param `username` | `SELECT * FROM profile WHERE username = ...` | JSON array matching username |
| `POST /addprofile` | JSON `{ username, name, description, website, location, image, role }` | `INSERT INTO profile ...` | `'Data inserted'` |
| `POST /upload/profile` | Multipart form-data field `image` | Saves to `public/uploads/profile/<originalname>` | Error msg on missing/multer err |
| `POST /upload/product` | Multipart form-data field `image` | Saves to `public/uploads/product/<originalname>` | Error msg on missing/multer err |
| `GET /file/profile/:fileName` | URL param `fileName` | `res.sendFile(...)` from `public/uploads/profile` | Image binary |
| `GET /file/product/:fileName` | URL param `fileName` | `res.sendFile(...)` from `public/uploads/product` | Image binary |
| `GET /product/serialNumber` | None | `SELECT serialNumber FROM product` | JSON array of `{ serialnumber }` |
| `POST /addproduct` | JSON `{ serialNumber, name, brand }` | `INSERT INTO product ...` | `'Data inserted'` |

### 12.2 Smart Contract ABI (`Identeefi.sol` / `Identeefi.json`)

| Function / Error / Event | Signature | Mutability |
| :--- | :--- | :--- |
| `registerProduct` | `(string,string,string,string,string,string,string,uint256)` | `nonpayable` |
| `addProductHistory` | `(string,string,string,uint256,uint256,bool)` | `nonpayable` |
| `getProduct` | `(string)` $\rightarrow$ `(string,string,string,string,string,ProductHistory[])` | `view` |
| `owner` | `()` $\rightarrow$ `address` | `view` |
| `ProductRegistered` | `event(string,string,string,string,string,string,string,uint256)` | Event |
| `ProductHistoryAdded` | `event(string,uint256,string,string,uint256,uint256,bool)` | Event |
| `ProductHasSameRegisterAndExpiry` | `error ProductHasSameRegisterAndExpiry()` | Custom Error |
| `ProductIsExpired` | `error ProductIsExpired()` | Custom Error |

---

## 13. Step-by-Step Local Environment Setup & Runbook

### 13.1 Prerequisites
- Node.js (v16–v18 recommended for `react-scripts` 5.0.1 & Hardhat 2.2.0 compatibility)
- PostgreSQL running locally on port `5432`
- MetaMask browser extension configured with **Vanar Vanguard Testnet** (`RPC: https://rpc-vanguard.vanarchain.com`, `Chain ID: 78600`, `Symbol: VG`) or **Sepolia** / local Hardhat node

### 13.2 Step 1: Initialize PostgreSQL Database
```sql
-- Execute DDL from identeefi-postgres-database/create_table.txt
-- Widen auth.password if using real 60-char bcrypt hashes:
ALTER TABLE public.auth ALTER COLUMN password TYPE varchar(100);
```
Seed the tables using `identeefi-postgres-database/export.js` or by importing `auth.csv`, `profile.csv`, and `product.csv`:
```bash
cd identeefi-postgres-database
npm install
node export.js
```

### 13.3 Step 2: Start Backend Express Server
```bash
cd identeefi-backend-node
npm install
# Ensure .env matches your PostgreSQL credentials (PG_HOST, PG_PORT, PG_USER, PG_PASSWORD, PG_DATABASE)
node postgres.js
# Listening on http://localhost:5000
```

### 13.4 Step 3: Compile, Test & Deploy Smart Contract (Optional if using existing deployment)
```bash
cd identeefi-smartcontract-solidty
npm install
# Populate .env with PRIVATE_KEY and INFURA_API_KEY
npx hardhat compile
npx hardhat run scripts/run.js
# To deploy to Vanar Vanguard:
npx hardhat run scripts/deploy.js --network vanar
```

### 13.5 Step 4: Start React Frontend
```bash
cd identeefi-frontend-react
npm install
npm start
# Opens http://localhost:3000
```

---

## 14. Codebase Audit: Observed Discrepancies, Bugs & Remediation Code

During full inspection of every source file, several concrete discrepancies between components were observed. Documenting them clearly ensures developers can diagnose and fix them cleanly:

| # | Location | Observed Issue in Code | Recommended Fix |
| :--- | :--- | :--- | :--- |
| **1** | `UpdateProductDetails.jsx` L167 vs `Identeefi.sol` L83 | `UpdateProductDetails.jsx` calls `addProductHistory(serialNumber, currName, currLocation, currDate.toString(), isSold)` with **5 args** (matching `CounterField.json`), but `Identeefi.json` expects **6 args** (`_serialNumber, _actor, _location, _initialize_timestamp, _expire_timestamp, _isSold`). | Pass 6 arguments matching `Identeefi.sol`: `addProductHistory(serialNumber, currName, currLocation, currDate.toString(), "0", isSold)` (since `expire_timestamp == 0` skips expiry revert in `getProduct`). |
| **2** | `Product.jsx` L167 & `UpdateProduct.jsx` L177 | Both parse `product.toString().split(",")` with stride `i += 5` (matching `CounterField`'s 5-field `ProductHistory`), whereas `Identeefi.sol`'s `ProductHistory` struct has **6** fields (`id, actor, location, initialize_timestamp, expire_timestamp, isSold`). Also `arr[start+4] === "true" ? setIsSold(true) : false` sets state during loop and stores `undefined` when true. | Destructure the ethers.js tuple directly instead of `.toString().split(",")`: `const [serial, pName, pBrand, pDesc, pImg, pHist] = product;` and map each `ProductHistory` object cleanly (`item.actor`, `item.location`, `item.initialize_timestamp.toNumber()`, `item.isSold`). |
| **3** | `AddProduct.jsx` L278 vs `Identeefi.sol` L56 & L107 | `AddProduct.jsx` passes `manuDate.toString()` (current Unix timestamp) as `_expire_timestamp`. Once the next block mines (`block.timestamp > manuDate`), `getProduct()` triggers `revert ProductIsExpired()`. | Pass a future expiration timestamp (e.g., `dayjs().add(365, 'day').unix()`) or duration if `Identeefi.sol` is updated to compute `block.timestamp + _expire_timestamp` consistently. |
| **4** | `AddProduct.jsx` L329–371 | `checkUnique()` calls `setIsUnique(...)` and `handleSubmit()` checks `if (isUnique)` immediately on the next line before React re-renders, so the stale initial `isUnique === true` is evaluated. | Have `checkUnique()` return a boolean directly (`return duplicates.length === 0;`) and branch on `const unique = await checkUnique(); if (unique) { ... }`. |
| **5** | `AddProduct.jsx` L199–200 vs L218–219 | `uploadImageToIPFS` has empty `pinata_api_key: ''`, `pinata_secret_api_key: ''`, whereas `uploadMetadataToIPFS` defines `API_KEY` and `API_SECRET` inline. | Move Pinata credentials to backend `.env` proxy endpoints so both image and metadata pinning succeed without exposing secrets in client bundles. |
| **6** | `postgres.js` L111–115 & L107, L159 | Line 111 `// const hashedPassword = data.rows[0].password;` is commented out; line 112 hashes the incoming password and compares it to itself. Lines 107 & 159 interpolate `${username}` into SQL strings. `create_table.txt` L4 limits `password` to `varchar(50)` while bcrypt hashes are 60 chars. | Widen `auth.password` to `varchar(100)`, use parameterized `$1` queries in `SELECT`, and compare `await bcrypt.compare(password, data.rows[0].password)`. |
| **7** | `postgres.js` L179–204 | `/upload/profile` and `/upload/product` callbacks do not call `res.status(200).json({ success: 1 })` on success, leaving the HTTP upload request pending. | Add `return res.status(200).json({ success: 1, file: req.file.filename });` in the `else` branch of `upload(...)`. |
| **8** | `App.js` L52–61 | `/update-product` and `/update-product-details` are declared twice under `RequireAuth` (`["manufacturer", "supplier", "retailer"]` and `["supplier", "retailer"]`). | Consolidate into a single route group matching the intended roles. |

### Example Clean Tuple-Destructuring Remediation for `Product.jsx`
```javascript
// Recommended replacement for setData(product.toString()) in Product.jsx & UpdateProduct.jsx:
const [retSerial, retName, retBrand, retDesc, retImage, rawHistory] = product;
setName(retName);
setBrand(retBrand);
setDescription(retDesc.replace(/;/g, ","));
getImage(retImage);

const parsedHistory = rawHistory.map((entry) => ({
    id: entry.id.toString(),
    actor: entry.actor,
    location: entry.location.replace(/;/g, ","),
    timestamp: entry.initialize_timestamp.toNumber(),
    expireTimestamp: entry.expire_timestamp.toNumber(),
    isSold: entry.isSold,
}));

setIsSold(parsedHistory.some((h) => h.isSold));
setHistory(parsedHistory);
```
This remediation eliminates comma-splitting fragility, aligns cleanly with `Identeefi.sol`'s 6-field `ProductHistory` struct, and preserves backward compatibility with existing semicolon-escaped on-chain strings.

---

## 15. Annotated Code Reference of Core Project Modules

This section documents the exact code patterns implemented across deployment scripts, EIP-712 tests, QR scanning, Web3Modal chain config, MetaMask RPC switching, and database seeding.

### 15.1 Hardhat Deployment & Smoke Scripts (`scripts/deploy.js` & `scripts/run.js`)

`scripts/deploy.js` deploys `Identeefi` using the configured Hardhat signer:
```javascript
const main = async () => {
  const [deployer, accountOne] = await hre.ethers.getSigners();
  const accountBalance = await deployer.getBalance();

  console.log("Deploying contracts with account: ", deployer.address);
  console.log("Account balance: ", accountBalance.toString());

  const productContractFactory = await hre.ethers.getContractFactory("Identeefi");
  const productContract = await productContractFactory.deploy();
  await productContract.deployed();

  console.log("Identeefi address: ", productContract.address);
};
```

`scripts/run.js` executes an end-to-end local Hardhat lifecycle using a 24-hour (`86400` seconds) expiry offset:
```javascript
const now = Math.floor(new Date().getTime() / 1000);
const expireTime = Math.floor(now + 86400);
const productTxn = await productContract.registerProduct(
  "name", "brand", "001", "description", "image", "Manu Group", "loc", expireTime
);
await productTxn.wait();

const historyTxn = await productContract.addProductHistory(
  "001", "Manu Group", "loc", now, expireTime, false
);
await historyTxn.wait();

const prod = await productContract.getProduct("001");
```

### 15.2 EIP-712 + `ecsign` Smart Contract Test (`test/test.js`)

In `identeefi-smartcontract-solidty/test/test.js` (lines 48–106), the test suite demonstrates off-chain ECDSA signature authorization using `ethereumjs-util` (`ecsign`) against `CounterField`:
```javascript
const DomainSeparator = keccak256(
  ethers.utils.defaultAbiCoder.encode(["string", "address"], ["0x01", identeefi.address])
);
var message = keccak256(
  defaultAbiCoder.encode(["string"], [serialNumber])
);
var finalHash = ethers.utils.keccak256(
  solidityPack(["bytes1", "bytes1", "bytes32", "bytes32"], ["0x19", "0x01", DomainSeparator, message])
);
let vrs = ecsign(
  Buffer.from(finalHash.slice(2), "hex"),
  Buffer.from(owner.privateKey.slice(2), "hex")
);
signature = `0x${vrs.r.toString('hex')}${vrs.s.toString("hex")}${vrs.v.toString(16)}`;

await identeefi.connect(accountOne).registerProduct(
  name, brand, serialNumber, description, image, actor, location, timestamp, signature
);
```

### 15.3 QR Camera Capture & Role-Aware Dispatch (`QrScanner.js` & `ScannerPage.jsx`)

`QrScanner.js` captures camera frames continuously via `react-qr-reader` and propagates decoded strings upward via `props.passData`:
```javascript
const QrScanner = (props) => {
  const [data, setData] = useState('');

  useEffect(() => {
    props.passData(data);
  }, [data]);

  return (
    <QrReader
      onResult={(result, error) => {
        if (result) {
          setData(result?.text);
        }
      }}
      style={{ width: '100%' }}
    />
  );
};
```

`ScannerPage.jsx` validates the smart-contract address prefix and branches based on `auth.role`:
```javascript
const CONTRACT_ADDRESS = '0x0C778A1762BEb8878947E56966E56EC8F476ebAc';

useEffect(() => {
    const arr = qrData.split(",");
    const contractAddress = arr[0];

    if (contractAddress) {
        if (contractAddress == CONTRACT_ADDRESS) {
            if (auth.role === "supplier" || auth.role === "retailer") {
                navigate('/update-product', { state: { qrData } });
            } else {
                navigate('/authentic-product', { state: { qrData } });
            }
        } else {
            navigate('/fake-product');
        }
    }
}, [qrData]);
```

### 15.4 Web3Modal + Vanar Vanguard Chain Setup (`WalletConnect.jsx`)

`WalletConnect.jsx` defines the custom `vanarChain` (`0x13308` = `78600`) alongside major EVM networks and exposes the `<w3m-button />` web component:
```javascript
const vanarChain = {
  id: 0x13308,
  name: 'Vanguard',
  nativeCurrency: { name: 'Vanar', symbol: 'VG', decimals: 18 },
  rpcUrls: {
    default: { http: ['https://rpc-vanguard.vanarchain.com'] },
  },
  blockExplorers: {
    default: { name: 'Vanguard Explorer', url: 'https://explorer-vanguard.vanarchain.com' },
  },
};

export const chains = [mainnet, arbitrum, polygon, sepolia, vanarChain, bscTestnet];
export const config = defaultWagmiConfig({
  chains,
  projectId,
  metadata,
  enableEmail: true,
});
```

### 15.5 Programmatic MetaMask Chain Switching (`src/utils/index.ts`)

`src/utils/index.ts` (lines 106–164) implements automatic EIP-3326 (`wallet_switchEthereumChain`) with EIP-3085 (`wallet_addEthereumChain`) fallback using `chainConfig` from `src/constants/chains.ts`:
```typescript
export const chainChangeRequest: ChainChangeRequestType = async (chainId, cb) => {
  (window as any).ethereum
    .request({ method: 'eth_requestAccounts' })
    .then(function () {
      (window as any).ethereum
        .request({
          method: 'wallet_switchEthereumChain',
          params: [{ chainId }],
        })
        .then(() => cb())
        .catch(() => addChainToMetamask(chainConfig[chainId], cb));
    })
    .catch(() => addChainToMetamask(chainConfig[chainId], cb));
};
```

### 15.6 PostgreSQL Seeding Datasets (`auth.csv`, `profile.csv`, `product.csv`)

The CSV seed files in `identeefi-postgres-database/` establish the baseline test ecosystem:

- **`auth.csv`**:
  - `admin,admin,1,admin`
  - `supp,supp,3,supplier`
  - `manu,manu,54,manufacturer`
  - `retailer,retailer,56,retailer`
- **`profile.csv`**:
  - `Manu Group` (`username: manu`, `Kuala Lumpur, Malaysia`, `www.manu.com.my`, `role: manufacturer`)
  - `CK Supplier` (`username: supp`, `Bangsar South, Malaysia`, `www.cksupp.com.my`, `role: supplier`)
  - `RE retailer` (`username: retailer`, `Kuala Lumpur, Malaysia`, `www.reretailer.com.my`, `role: retailer`)
- **`product.csv`**:
  - `Classic Handbag,c12345,Chanel`
  - `Flap Bag,c123,Chanel`
  - `Mini Flap Bag,c32145,Chanel`
  - `Mini Flap Bag,c54321,Chanel`
  - `Classic,456,Chanel`
