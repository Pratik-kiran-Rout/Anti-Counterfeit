# Architecture, Supply-Chain Pipeline, Project Idea, and Business Value

> **Project**: Anti-Counterfeit Product Identification System Using Blockchain (**AuthentiScan / Identeefi**)  
> **Repository Root**: `anti-counterfeit-product-identification-system-using-blockchain`  
> **Document Scope**: Part 1 of 3 — System Architecture, End-to-End Operational Pipelines, Problem Statement, Comparative Analysis of Prior Solutions, Cross-Industry Business Applicability, and Core Innovations.

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Overall Project Idea & Vision](#2-overall-project-idea--vision)
3. [The Global Counterfeiting Problem & Supply-Chain Gaps](#3-the-global-counterfeiting-problem--supply-chain-gaps)
4. [Previous & Existing Anti-Counterfeit Solutions (Critical Comparison)](#4-previous--existing-anti-counterfeit-solutions-critical-comparison)
5. [Proposed Solution: Hybrid On-Chain / Off-Chain Verification](#5-proposed-solution-hybrid-on-chain--off-chain-verification)
6. [High-Level System Architecture](#6-high-level-system-architecture)
7. [Component-by-Component Architectural Breakdown](#7-component-by-component-architectural-breakdown)
8. [Role-Based Access Control & Stakeholder Model](#8-role-based-access-control--stakeholder-model)
9. [End-to-End Operational Pipelines](#9-end-to-end-operational-pipelines)
10. [Data Flow & State Synchronization Model](#10-data-flow--state-synchronization-model)
11. [Network & Multi-Chain Topology](#11-network--multi-chain-topology)
12. [Why This Project Stands Out](#12-why-this-project-stands-out)
13. [Why This Method Is Applicable Across All Businesses](#13-why-this-method-is-applicable-across-all-businesses)
14. [Key Innovations & Architectural Contributions](#14-key-innovations--architectural-contributions)
15. [Architectural Limitations Observed & Future Evolution Path](#15-architectural-limitations-observed--future-evolution-path)

---

## 1. Executive Summary

The **Anti-Counterfeit Product Identification System Using Blockchain** (branded in the user interface as **AuthentiScan** and in the smart contract/repository as **Identeefi**) is a decentralized supply-chain provenance and product authentication platform. It solves a fundamental trust asymmetry in modern commerce: manufacturers produce authentic physical goods, yet once those goods leave factory gates and traverse distributors, wholesalers, freight forwarders, and retailers, end consumers have no tamper-proof, universally accessible way to verify whether an item in their hands is genuine or counterfeit.

Rather than relying on an opaque, single-company database or easily duplicated static labels, the system binds each physical item's unique **serial number** and **smart contract address** (`<CONTRACT_ADDRESS>,<serialNumber>`) into a **QR code**, anchors the product's immutable origin and checkpoint history onto an **EVM-compatible blockchain** (`Identeefi.sol` deployed on the **Vanar Vanguard** testnet at `0x0C778A1762BEb8878947E56966E56EC8F476ebAc`, with Hardhat configuration supporting Sepolia, Polygon, BSC, and local Hardhat networks), pins media and metadata to **IPFS via Pinata**, and pairs this decentralized ledger with an **off-chain PostgreSQL + Node.js/Express identity and indexing service** and a **React 18 single-page web application**.

This document presents the full architectural blueprint, multi-tier pipeline design, stakeholder workflows, comparative evaluation against legacy anti-counterfeiting technologies, cross-industry adaptability, and architectural innovations grounded directly in the implemented repository.

---

## 2. Overall Project Idea & Vision

### 2.1 Core Concept

Every genuine physical product manufactured within the AuthentiScan/Identeefi ecosystem receives a **cryptographically verifiable digital twin** on an EVM blockchain at the exact moment of manufacture. That digital twin is not a static certificate—it is an **append-only provenance ledger** (`Product` containing an ordered sequence of `ProductHistory` structs) that records:

1. **Identity attributes** at origin: `serialNumber`, `name`, `brand`, `description`, and `image` reference (stored both locally in the backend upload directory and pinned to IPFS via Pinata along with a JSON metadata object).
2. **Custody checkpoints** across the supply chain: every authorized participant—first the **Manufacturer**, then one or more **Suppliers**, and finally the **Retailer**—appends a new custody record containing:
   - `id` (sequential 1-based checkpoint index),
   - `actor` (organization display name resolved from the PostgreSQL `profile` table),
   - `location` (physical address reverse-geocoded from live browser GPS latitude/longitude via Google Maps Geocoding API),
   - `initialize_timestamp` (Unix epoch timestamp when custody was recorded),
   - `expire_timestamp` (expiration boundary timestamp stored on-chain),
   - `isSold` (boolean flag indicating whether the item has been marked as sold at retail).

### 2.2 Guiding Design Philosophy

The platform is built around four practical design pillars:

| Pillar | Architectural Realization in Codebase | Purpose |
| :--- | :--- | :--- |
| **Overt Accessibility** | Standard QR codes generated via `qrcode.react` and scanned via webcam/smartphone camera using `react-qr-reader` (`QrScanner.js`, `ScannerPage.jsx`). | Zero proprietary hardware required; any consumer with a browser and camera can verify products. |
| **Immutable Provenance** | Solidity contract `Identeefi.sol` stores product records and emits `ProductRegistered` and `ProductHistoryAdded` events on-chain. | Prevents retroactive tampering, backdating, or silent deletion of supply-chain custody records. |
| **Hybrid Storage Split** | On-chain EVM state stores compact product metadata + custody timeline; PostgreSQL stores user credentials (`auth`), company profiles (`profile`), and serial-number uniqueness registry (`product`); Pinata IPFS stores images and metadata JSON. | Avoids prohibitive blockchain gas fees for high-resolution images, user account management, and rapid uniqueness pre-checks. |
| **Zero-Login Consumer Verification** | Public routes (`/`, `/scanner`, `/authentic-product`, `/fake-product`, `/product`) require no backend account login. | Removes friction for everyday consumers while preserving role-gated write portals (`/manufacturer`, `/supplier`, `/retailer`, `/admin`) for supply-chain operators. |

---

## 3. The Global Counterfeiting Problem & Supply-Chain Gaps

Counterfeiting is no longer confined to street-market luxury knockoffs. Modern illicit manufacturing networks replicate packaging, barcodes, batch numbers, and even holographic stickers with high visual fidelity, infiltrating legitimate e-commerce marketplaces, gray-market distribution channels, and brick-and-mortar retail shelves.

### 3.1 Core Structural Problems Addressed by This Project

1. **Label & Barcode Cloning**
   - Conventional 1D barcodes (UPC/EAN) and static 2D QR codes containing only a URL or SKU are trivial to photocopy or mass-reprint across thousands of fake units.
   - Without an authoritative, state-aware ledger tracking serial uniqueness and custody transitions, a cloned barcode looks identical to an authentic one.

2. **Information Silos Across Multi-Tier Supply Chains**
   - Manufacturers maintain an internal ERP, logistics providers maintain separate WMS/TMS databases, and retailers maintain independent POS inventories.
   - Because these databases do not share a common verifiable state machine, counterfeit goods can be injected at intermediate distribution hops ("grey-market diversion" or "cargo substitution") without detection.

3. **Centralized Database Trust & Tampering Risk**
   - When a brand hosts a proprietary "verify serial number" web portal backed only by a private SQL database, consumers must blindly trust that the vendor or a compromised insider has not altered records, deleted defect/expiration histories, or suffered a database breach.
   - Furthermore, centralized verification portals become single points of failure (downtime, domain hijacking, or corporate discontinuation).

4. **Lack of Custody & Point-of-Sale Lifecycle Tracking**
   - Even if a serial number is genuine, consumers and auditors need to know *where* the product traveled, *who* handled it, *when* each handoff occurred, and whether the item has *already been marked sold* (`isSold == true`) or has *passed its validity window* (`expire_timestamp`).

5. **High Cost & Hardware Barriers of Specialized Anti-Counterfeit Tags**
   - Cryptographic NFC chips, RFID inlays, microscopic DNA taggants, and custom security inks add per-unit BOM (Bill of Materials) cost and require specialized readers or mobile NFC hardware—making them economically unviable for mid-market apparel, cosmetics, electronics accessories, or packaged consumer goods.

---

## 4. Previous & Existing Anti-Counterfeit Solutions (Critical Comparison)

Before evaluating why the AuthentiScan/Identeefi architecture stands out, it is important to examine existing anti-counterfeit paradigms and their structural trade-offs.

### 4.1 Holograms, Watermarks, and Security Inks (Physical Overt/Covert Tags)
- **How they work**: Optical diffraction patterns, UV-reactive inks, or micro-printed fibers embedded in packaging.
- **Weaknesses**:
  - Visual inspection is subjective; ordinary consumers cannot distinguish a sophisticated fake hologram from a genuine one.
  - Provides **zero supply-chain provenance** (cannot show manufacturer, supplier, retailer, timestamps, or GPS locations).
  - Once counterfeiters reverse-engineer the visual pattern, every fake batch passes visual inspection.

### 4.2 Traditional Barcodes & Serial Number Lookup Portals (Centralized Web2)
- **How they work**: A serial number printed on the box is typed into a brand's centralized website, which queries a private SQL/NoSQL database.
- **Weaknesses**:
  - **Single point of trust & failure**: If the central database is compromised or offline, verification fails or lies.
  - **No multi-party write auditability**: Upstream suppliers and downstream retailers rarely have independent cryptographic signatures tied to each handoff.
  - **Static duplication**: A valid serial number scraped from one real product can be printed onto 10,000 counterfeit boxes and still return "valid" on a naive lookup portal.

### 4.3 RFID / NFC Hardware Tags
- **How they work**: Embedded microchips communicate wirelessly via radio frequency or near-field communication, sometimes using challenge-response cryptography.
- **Weaknesses**:
  - **Unit cost**: Hardware tags cost significantly more per item than printed QR labels, making them impractical for low-to-medium margin SKUs.
  - **Hardware dependency**: Requires NFC-enabled smartphones held at close range or dedicated industrial RFID portals at warehouses.
  - **Physical fragility**: Metal packaging, liquids, or damaged antennas interfere with RF coupling.

### 4.4 Purely On-Chain Blockchain Systems (No Off-Chain Indexing or Media Pinning)
- **How they work**: Attempts to store every asset, user profile, product photo, and search index directly inside smart contract storage.
- **Weaknesses**:
  - **Prohibitive gas costs**: Storing binary images or large organization descriptions directly in EVM storage costs orders of magnitude more gas than storing references/hashes.
  - **Poor UX & slow queries**: Blockchains are optimized for state transitions, not relational user authentication, role administration, or instant uniqueness checks across thousands of serial numbers.

### 4.5 Comparative Matrix

| Evaluation Dimension | Holograms / Security Ink | Centralized Web2 Serial Portal | RFID / NFC Chips | Pure On-Chain (No Hybrid Tier) | **AuthentiScan / Identeefi (Hybrid Blockchain + IPFS + PostgreSQL)** |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Tamper-Proof Provenance** | None | Low (admin/DB mutable) | Medium (if paired with secure backend) | High | **High** (EVM smart contract state & events) |
| **Per-Unit Tag Cost** | Low–Medium | Very Low (printed) | High (silicon inlay) | Low (printed QR) | **Very Low** (standard printed QR code) |
| **Consumer Hardware Needed** | None / UV light | Browser / typing | NFC phone / RF reader | Camera / Wallet | **Any camera + Web3 browser** |
| **Full Custody Timeline** | No | Rarely | Partial (warehouse-only) | Yes | **Yes** (Manufacturer → Supplier → Retailer) |
| **Live Geolocation Capture** | No | Manual entry | Portal-fixed | Manual | **Automated browser GPS + Google Reverse Geocode** |
| **Decentralized Media Pinning** | No | No (central CDN) | No | Impractical (gas) | **Yes** (IPFS via Pinata + backend local cache) |
| **Operational Cost Efficiency** | High | High | Low for low-margin SKUs | Very Low (expensive writes) | **Balanced** (hybrid off-chain DB + L1/EVM testnet low-fee writes) |

---

## 5. Proposed Solution: Hybrid On-Chain / Off-Chain Verification

AuthentiScan / Identeefi solves the tension between **trustlessness** and **usability/cost** through a **Three-Tier Hybrid Architecture**:

1. **Trust & Provenance Tier (Ethereum / Vanar EVM Smart Contract — `Identeefi.sol`)**:
   - Serves as the immutable source of truth for product registration, supply-chain custody history, and product lifecycle validity (`isSold`, `expire_timestamp`).
   - Every state mutation (`registerProduct`, `addProductHistory`) requires a wallet-signed EVM transaction via MetaMask / WalletConnect (`ethers.js` `Web3Provider` + `Signer`), creating a verifiable public transaction hash (`receipt.transactionHash`) inspectable on the block explorer.

2. **Decentralized Content Tier (IPFS via Pinata)**:
   - Product images and structured JSON metadata (`name`, `brand`, `serialNumber`, `description`, `image`, `manuName`, `manuLocation`, `manuDate`) are pinned to IPFS via Pinata's `pinFileToIPFS` REST API (`AddProduct.jsx`), yielding immutable content-addressed URLs (`https://aquamarine-accessible-takin-121.mypinata.cloud/ipfs/<IpfsHash>`).

3. **Operational Identity & Indexing Tier (Node.js/Express + PostgreSQL)**:
   - Manages role-based operator accounts (`auth` table with `admin`, `manufacturer`, `supplier`, `retailer` roles), rich organizational profiles (`profile` table), local image uploads/serving (`multer` + `public/uploads/`), and fast serial-number duplicate screening (`product` table) prior to initiating costly on-chain transactions.

---

## 6. High-Level System Architecture

The following Mermaid diagram illustrates the complete system architecture and communication boundaries across all four sub-projects in the repository.

```mermaid
flowchart TB
    subgraph Actors["Supply Chain & Public Actors"]
        ADMIN["Admin Operator"]
        MANU["Manufacturer"]
        SUPP["Supplier / Distributor"]
        RET["Retailer"]
        CONS["End Consumer (Unauthenticated)"]
    end

    subgraph Frontend["Frontend SPA — identeefi-frontend-react (React 18 + MUI + ethers.js)"]
        ROUTER["React Router + RequireAuth RBAC Guard"]
        AUTH_CTX["AuthContext (In-Memory Role & Credentials)"]
        QR_GEN["QR Generator (qrcode.react: CONTRACT_ADDRESS,serialNumber)"]
        QR_SCAN["QR Camera Scanner (react-qr-reader)"]
        GEO["Browser Geolocation + react-geocode (Google Maps API)"]
        WALLET["Wallet Layer (window.ethereum / ethers.js v5 / Web3Modal + Wagmi)"]
    end

    subgraph Backend["Off-Chain API — identeefi-backend-node (Express.js :5000)"]
        API_AUTH["Auth Routes (/auth/:u/:p, /addaccount, /authAll, /changepsw)"]
        API_PROF["Profile Routes (/profileAll, /profile/:u, /addprofile)"]
        API_PROD["Product Index Routes (/product/serialNumber, /addproduct)"]
        API_FILE["Multer File Storage (/upload/product, /upload/profile, /file/*)"]
    end

    subgraph DB["Relational Database — identeefi-postgres-database (PostgreSQL :5432)"]
        TBL_AUTH[("auth table")]
        TBL_PROF[("profile table")]
        TBL_PROD[("product table")]
    end

    subgraph Decentralized["Decentralized Storage & EVM Blockchain"]
        PINATA["IPFS Pinata Gateway (pinFileToIPFS -> CID)"]
        EVM["EVM Smart Contract: Identeefi.sol (Vanar Vanguard / Sepolia / Hardhat)"]
    end

    ADMIN --> ROUTER
    MANU --> ROUTER
    SUPP --> ROUTER
    RET --> ROUTER
    CONS --> QR_SCAN

    ROUTER --> AUTH_CTX
    ROUTER --> QR_GEN
    ROUTER --> QR_SCAN
    ROUTER --> GEO
    ROUTER --> WALLET

    ROUTER <-->|"HTTP / Axios (localhost:5000)"| API_AUTH
    ROUTER <-->|"HTTP / Axios"| API_PROF
    ROUTER <-->|"HTTP / Axios"| API_PROD
    ROUTER <-->|"Multipart / Static Files"| API_FILE

    API_AUTH <--> TBL_AUTH
    API_PROF <--> TBL_PROF
    API_PROD <--> TBL_PROD

    ROUTER -->|"Pin Image & Metadata JSON"| PINATA
    WALLET <-->|"JSON-RPC + Signed TX / eth_call"| EVM
```

---

## 7. Component-by-Component Architectural Breakdown

### 7.1 Frontend Presentation & Web3 Client (`identeefi-frontend-react`)
- **Framework**: React `18.2.0` bootstrapped with `react-scripts` `5.0.1` (`craco` `^7.1.0` configured in `package.json`).
- **UI & Visualization Libraries**:
  - Material UI v5 (`@mui/material`, `@mui/icons-material`, `@mui/lab` `Timeline`, `@mui/x-data-grid` for Admin account grid, `@mui/x-date-pickers`).
  - `styled-components` and `@emotion/react`/`@emotion/styled`.
  - `dayjs` for Unix epoch formatting (`MM/DD/YYYY`, `HH:mm a`, `MMMM D, YYYY h:mm A`).
- **QR Code Subsystem**:
  - **Generation**: `qrcode.react` renders `<QRCode id="QRCode" value={qrData} />` in `AddProduct.jsx`, where `qrData = CONTRACT_ADDRESS + ',' + serialNumber`. Canvas export (`canvas.toDataURL("image/png")`) allows immediate download as `${serialNumber}.png`.
  - **Scanning**: `react-qr-reader` (`QrScanner.js`) captures webcam frames inside `ScannerPage.jsx`, extracts `result?.text`, splits by comma into `[contractAddress, serialNumber]`, and performs first-stage validation against `CONTRACT_ADDRESS`.
- **Blockchain & Wallet Connectivity**:
  - Primary active interaction in `AddProduct.jsx`, `Product.jsx`, `UpdateProduct.jsx`, `UpdateProductDetails.jsx`, and `AuthenticProduct.jsx` uses **direct EIP-1193 provider injection (`window.ethereum`)** wrapped by **`ethers` v5.7.2** (`new ethers.providers.Web3Provider(ethereum)` and `provider.getSigner()`).
  - Multi-wallet / Web3Modal connectivity is integrated via `@web3modal/wagmi` (`^4.1.11`), `wagmi` (`^2.8.6`), `viem` (`^2.10.3`), and `@tanstack/react-query` (`^5.35.5`) inside `WalletConnect.jsx` and `Manufacturer.jsx` (`<w3m-button />`), configured with `vanarChain` (`0x13308` = `78600`), `mainnet`, `arbitrum`, `polygon`, `sepolia`, and `bscTestnet`.
  - Legacy/auxiliary template modules (`src/connection/index.ts` using `@web3-react/core`, `src/hooks/useContract/*`, `src/redux/slices/walletSlice`) remain in the codebase alongside the active `ethers.js` + `WalletConnect.jsx` implementation.

### 7.2 Backend REST API (`identeefi-backend-node`)
- **Runtime & Framework**: Node.js with Express `^4.18.2`, `cors` `^2.8.5`, `body-parser` `^1.20.1`, `pg` `^8.9.0`, `bcrypt` `^5.1.1`, and `multer` `^1.4.5-lts.1` listening on port `5000` (`postgres.js`).
- **Responsibilities**:
  1. **User Authentication & Account Creation**: `/auth/:username/:password`, `/addaccount`, `/authAll`, `/changepsw`.
  2. **Organization Profile Management**: `/profileAll`, `/profile/:username`, `/addprofile`.
  3. **Local Media Upload & Static Serving**: `multer.diskStorage` saving to `public/uploads/product` and `public/uploads/profile`, served via `/file/product/:fileName` and `/file/profile/:fileName`.
  4. **Off-Chain Serial Number Index**: `/product/serialNumber` and `/addproduct` for pre-transaction uniqueness verification.

### 7.3 Relational Database (`identeefi-postgres-database`)
- **Schema (`create_table.txt`)**:
  - `public.auth`: `id (serial)`, `username (varchar(50))`, `password (varchar(50))`, `role (varchar(50))`, composite primary key `(id, username)`, unique index `username_id`.
  - `public.profile`: `id (serial PK)`, `name (varchar(50))`, `description (varchar(500))`, `username (varchar(50))`, `website (varchar)`, `location (varchar(50))`, `image (varchar(50))`, `role (varchar(50))`.
  - `public.product`: `serialnumber (varchar(50) PK, default nextval('product_productid_seq'))`, `name (varchar(50))`, `brand (varchar(50))`.
- **Seed Assets**: `auth.csv`, `profile.csv`, `product.csv`, and Node seeding script `export.js`.

### 7.4 Smart Contract & Hardhat Toolchain (`identeefi-smartcontract-solidty`)
- **Compiler & Tooling**: Solidity `0.8.17` (configured alongside multi-version compilers in `hardhat.config.ts`), Hardhat `^2.2.0`, `@nomiclabs/hardhat-waffle`, `@typechain/hardhat` (generating `typechain/Identeefi.d.ts`), `@openzeppelin/contracts` `^4.2.0`.
- **Active Contract (`contracts/Identeefi.sol`)**:
  - Stores `Product` structs mapped by `_serialNumber` string, nested `ProductHistory` checkpoint mappings, custom errors (`ProductHasSameRegisterAndExpiry`, `ProductIsExpired`), and indexed/structured event logs (`ProductRegistered`, `ProductHistoryAdded`).
- **Alternative / Prototype Contract Artifact (`CounterField.json` + `test/test.js`)**:
  - Exists in the repository as an ABI artifact and Hardhat test suite demonstrating an **Ownable + EIP-712 / ECDSA (`ecrecover`)** signature-approved registration flow paired with `GnosisSafe`. (Its architectural significance and divergence from `Identeefi.sol` are analyzed in detail in File 2 and File 3.)

---

## 8. Role-Based Access Control & Stakeholder Model

The system enforces role separation across five distinct personas:

```mermaid
flowchart LR
    subgraph RBAC["Authentication & Role Routing (App.js + RequireAuth.js)"]
        LOGIN["/login (POST /auth/:user/:pwd)"]
        LOGIN -->|role = admin| ADMIN_P["/admin -> /add-account, /manage-account"]
        LOGIN -->|role = manufacturer| MANU_P["/manufacturer -> /profile, /add-product"]
        LOGIN -->|role = supplier| SUPP_P["/supplier -> /profile, /scanner -> /update-product -> /update-product-details"]
        LOGIN -->|role = retailer| RET_P["/retailer -> /profile, /scanner -> /update-product -> /update-product-details"]
    end

    PUBLIC["Public Consumer (No Login)"] --> SCAN["/scanner"]
    SCAN -->|Valid Contract Prefix| AUTH_P["/authentic-product -> Connect MetaMask -> /product"]
    SCAN -->|Invalid Contract Prefix| FAKE_P["/fake-product"]
```

### Stakeholder Matrix

| Persona | Auth Required? | Wallet Required? | Permitted Actions | Primary Pages |
| :--- | :--- | :--- | :--- | :--- |
| **Admin** | Yes (`admin`) | No | Create manufacturer/supplier/retailer accounts and profiles; view all accounts in DataGrid. | `Admin.jsx`, `AddAccount.jsx`, `ManageAccount.jsx` |
| **Manufacturer** | Yes (`manufacturer`) | Yes (MetaMask / Web3Modal) | View profile; check serial uniqueness; upload image locally + to Pinata IPFS; pin metadata JSON; register product on-chain; download QR code. | `Manufacturer.jsx`, `Profile.jsx`, `AddProduct.jsx` |
| **Supplier** | Yes (`supplier`) | Yes (MetaMask / Web3Modal) | View profile; scan product QR code; inspect on-chain timeline; append supply-chain custody checkpoint (auto-locked `isSold = false`). | `Supplier.jsx`, `Profile.jsx`, `ScannerPage.jsx`, `UpdateProduct.jsx`, `UpdateProductDetails.jsx` |
| **Retailer** | Yes (`retailer`) | Yes (MetaMask / Web3Modal) | View profile; scan product QR code; inspect on-chain timeline; append retail checkpoint and toggle `isSold` (`"true"` / `"false"`). | `Retailer.jsx`, `Profile.jsx`, `ScannerPage.jsx`, `UpdateProduct.jsx`, `UpdateProductDetails.jsx` |
| **End Consumer** | **No** (Public) | Yes (to execute `eth_call` `getProduct`) | Scan QR code; get immediate contract-address validation; connect wallet on `/authentic-product` to fetch and render full provenance timeline. | `Home.jsx`, `ScannerPage.jsx`, `AuthenticProduct.jsx`, `FakeProduct.jsx`, `Product.jsx` |

---

## 9. End-to-End Operational Pipelines

The project operates through **four coordinated pipelines**:

### 9.1 Pipeline 1: Onboarding & Account Provisioning Pipeline (Admin)
1. Admin authenticates via `Login.jsx` (`POST http://localhost:5000/auth/:username/:password`).
2. `AuthProvider.js` stores `{ user, pwd, role: "admin" }` in React Context; `RequireAuth.js` unlocks `/admin`, `/add-account`, and `/manage-account`.
3. In `AddAccount.jsx`, Admin enters credentials (`username`, `password`, `role` $\in \{\text{manufacturer}, \text{supplier}, \text{retailer}\}$), uploads an organization avatar, and fills profile metadata (`name`, `description`, `website`, `location`).
4. Frontend dispatches three sequential/concurrent HTTP calls:
   - `POST /addaccount`: backend hashes `password` with `bcrypt.hash(password, 10)` and inserts into `public.auth`.
   - `POST /addprofile`: inserts organizational details into `public.profile`.
   - `POST /upload/profile`: stores avatar image on disk via `multer` (`public/uploads/profile/<filename>`).
5. In `ManageAccount.jsx`, Admin inspects all registered supply-chain entities via `GET /profileAll` rendered in `@mui/x-data-grid`.

### 9.2 Pipeline 2: Product Genesis, IPFS Pinning & QR Minting Pipeline (Manufacturer)

```mermaid
sequenceDiagram
    actor M as Manufacturer
    participant UI as AddProduct.jsx
    participant GEO as Browser GPS + Google Geocode
    participant API as Express (:5000) + PostgreSQL
    participant IPFS as Pinata IPFS API
    participant MM as MetaMask (ethers.js Signer)
    participant SC as Identeefi.sol (On-Chain)

    M->>UI: Open /add-product (auto-fetch profile name)
    UI->>GEO: getCurrentPosition() + dayjs().unix()
    GEO-->>UI: lat, lng -> Reverse-geocoded address (; delimited)
    M->>UI: Enter serialNumber, name, brand, description & select image
    M->>UI: Click "Add Product"
    UI->>API: GET /product/serialNumber (uniqueness check)
    API-->>UI: Existing serial list
    alt Serial Number is Unique
        UI->>API: POST /upload/product (save image locally)
        UI->>API: POST /addproduct (index serialNumber, name, brand)
        UI->>IPFS: pinFileToIPFS(imageFile) -> imageUrl
        UI->>IPFS: pinFileToIPFS(metadata.json) -> metadataUrl
        UI->>MM: productContract.registerProduct(...)
        MM->>SC: Signed EVM Transaction
        SC-->>SC: Revert if expired; write Product + ProductHistory[1]; emit ProductRegistered & ProductHistoryAdded
        SC-->>UI: Transaction Receipt (txHash)
        UI->>UI: generateQRCode(CONTRACT_ADDRESS + "," + serialNumber)
        UI->>SC: getProduct(serialNumber) confirmation read
        M->>UI: Download <serialNumber>.png QR label
    else Duplicate Serial Number
        UI-->>M: Display "Serial Number already exists"
    end
```

Notice a subtle comma-escaping convention implemented in `AddProduct.jsx` and `UpdateProductDetails.jsx`:
- Before writing `description` or `manuLocation` / `currLocation` to the blockchain, commas are replaced with semicolons (`.replace(/,/g, ';')`).
- When `Product.jsx` or `UpdateProduct.jsx` reads back the contract return tuple via `product.toString().split(",")`, it restores semicolons back to commas (`.replace(/;/g, ",")`) so human-readable street addresses and descriptions do not corrupt the comma-delimited parser!

### 9.3 Pipeline 3: Supply-Chain Custody Update Pipeline (Supplier & Retailer)
1. Authenticated `supplier` or `retailer` connects their wallet on their dashboard and navigates to `/scanner`.
2. They scan the product's physical QR code (`<CONTRACT_ADDRESS>,<serialNumber>`).
3. `ScannerPage.jsx` splits the QR payload on `","` and verifies `arr[0] == CONTRACT_ADDRESS` (`0x0C778A1762BEb8878947E56966E56EC8F476ebAc`).
4. Because `auth.role` is `"supplier"` or `"retailer"`, `ScannerPage.jsx` routes to `/update-product` (`UpdateProduct.jsx`), passing `{ state: { qrData } }`.
5. `UpdateProduct.jsx` calls `productContract.getProduct(serialNumber)` to retrieve and display current product details and the chronological `<Timeline>` of prior custodians.
6. Clicking **Update Product** navigates to `/update-product-details` (`UpdateProductDetails.jsx`), which:
   - Fetches the operator's organization `name` from `GET /profile/:username`.
   - Captures current Unix timestamp (`dayjs().unix()`) and browser GPS coordinates, reverse-geocoded via Google Maps Geocoding API.
   - Hides the `Is Sold?` selector for `supplier` (keeping `isSold = false`) while exposing `"true" / "false"` `Autocomplete` selection for `retailer`.
   - Calls `productContract.addProductHistory(...)` via MetaMask signer to append the new custody event to the product's immutable on-chain history.

### 9.4 Pipeline 4: Public Consumer Authentication Pipeline (Unauthenticated User)
1. Consumer clicks **SCAN QR** on the landing page (`Hero.jsx` $\rightarrow$ `/scanner`).
2. `ScannerPage.jsx` activates the camera via `QrScanner.js`.
3. **Stage 1 Verification (QR Contract Prefix Check)**:
   - If `arr[0] !== CONTRACT_ADDRESS` (for example, a counterfeit label pointing to an arbitrary URL, random text, or another contract address), `ScannerPage.jsx` immediately routes to `/fake-product` (`FakeProduct.jsx`), warning the consumer that the product failed authentication.
   - If `arr[0] === CONTRACT_ADDRESS`, `ScannerPage.jsx` routes to `/authentic-product` (`AuthenticProduct.jsx`).
4. **Stage 2 Verification (On-Chain State & Provenance Retrieval)**:
   - `AuthenticProduct.jsx` prompts the consumer to connect MetaMask (`eth_requestAccounts`), then automatically routes to `/product` (`Product.jsx`).
   - `Product.jsx` invokes `productContract.getProduct(serialNumber)` against the blockchain RPC.
   - The smart contract checks whether any history record has expired (`expire_timestamp > 0 && block.timestamp > expire_timestamp` $\rightarrow$ reverts with `ProductIsExpired()`).
   - If valid, `Product.jsx` fetches the product image from `http://localhost:5000/file/product/<imageName>` and renders the full product identity card plus the chronological supply-chain `<Timeline>` (Manufacturer $\rightarrow$ Supplier(s) $\rightarrow$ Retailer) and final `IsSold` status.

---

## 10. Data Flow & State Synchronization Model

The system coordinates state across **four persistence layers**:

| Layer | Persistence Medium | Data Stored | Mutability |
| :--- | :--- | :--- | :--- |
| **1. Client Ephemeral State** | React Context (`AuthProvider`), `sessionStorage` (`walletConnected`), component state | Current logged-in `{ user, pwd, role }`, wallet connection flag, live GPS coordinates, QR scan buffer. | Volatile (cleared on reload / tab close). |
| **2. Off-Chain Relational DB** | PostgreSQL (`auth`, `profile`, `product`) | Operator credentials (bcrypt hash), company metadata, registered serial number index. | Mutable by backend API. |
| **3. Off-Chain Local + Decentralized Media** | Express `public/uploads/*` + Pinata IPFS | Product images, profile avatars, IPFS-pinned product JSON metadata (`metadata.json`). | Local disk mutable; IPFS CIDs immutable. |
| **4. On-Chain EVM State** | `Identeefi.sol` storage mappings + EVM event logs | `products[serialNumber]` struct + `history[1..historySize]` array + `ProductRegistered` / `ProductHistoryAdded` logs. | **Append-only / Immutable** once mined. |

```mermaid
flowchart LR
    A["Manufacturer Form Input"] --> B{"Unique in PostgreSQL?"}
    B -- No --> C["Abort & Show Duplicate Error"]
    B -- Yes --> D["Save Image to Express Disk + Pin Image & JSON to IPFS"]
    D --> E["Insert (serialNumber, name, brand) into PostgreSQL"]
    E --> F["Sign & Broadcast registerProduct() to EVM"]
    F --> G["Smart Contract Emits ProductRegistered + ProductHistoryAdded"]
    G --> H["Generate QR = CONTRACT_ADDRESS,serialNumber"]
```

---

## 11. Network & Multi-Chain Topology

Although the project README references Sepolia test workflows in its setup narrative and `user-manual.pdf` screenshots show Sepolia MetaMask confirmations, the codebase was actively evolved to target **Vanar Vanguard Testnet** while retaining multi-chain support in Hardhat and Wagmi/Web3Modal configurations:

| Network | Chain ID | Decimal ID | Configured In | RPC / Explorer Reference in Repo |
| :--- | :--- | :--- | :--- | :--- |
| **Vanar Vanguard Testnet (Active)** | `0x13308` | `78600` | `chains.ts`, `networkconfig.ts`, `hardhat.config.ts`, `WalletConnect.jsx`, `Manufacturer.jsx` | RPC: `https://rpc-vanguard.vanarchain.com` / Explorer: `https://explorer-vanguard.vanarchain.com` |
| **Ethereum Sepolia Testnet** | `0xaa36a7` | `11155111` | `chains.ts`, `networks.ts`, `hardhat.config.ts`, `WalletConnect.jsx` | `https://sepolia.infura.io/v3/` / `https://sepolia.etherscan.io/` |
| **BSC Testnet** | `0x61` | `97` | `chains.ts`, `networks.ts`, `hardhat.config.ts`, `WalletConnect.jsx` | `https://data-seed-prebsc-1-s1.binance.org:8545/` |
| **Polygon Mainnet / Mumbai** | `137` / `80001` | `137` / `80001` | `hardhat.config.ts`, `WalletConnect.jsx` | `https://polygon-mumbai-bor-rpc.publicnode.com` |
| **Hardhat Local Network** | `0x7a69` | `31337` | `chains.ts`, `networks.ts`, `hardhat.config.ts` | `http://127.0.0.1:8545/` |
| **Ethereum Mainnet / Arbitrum / Mantle / Goerli** | Various | Various | `WalletConnect.jsx`, `chains.ts`, `hardhat.config.ts` | Multi-chain Wagmi & Hardhat definitions |

This EVM-agnostic Solidity design means the exact same `Identeefi.sol` bytecode can be deployed on any low-fee EVM L1/L2 (Vanar, Polygon, Arbitrum, Base, Optimism, BSC, or private enterprise EVM chains) with only a `CONTRACT_ADDRESS` update.

---

## 12. Why This Project Stands Out

1. **Full-Stack Production Pattern (Not Just a Solidity Toy Script)**:
   - Many academic blockchain anti-counterfeit demos stop at a Remix contract or a hardcoded local array. This project integrates **four real tiers**: Solidity smart contracts (`Identeefi.sol` + Hardhat + TypeChain), relational SQL (`PostgreSQL`), REST middleware (`Express` + `bcrypt` + `multer`), decentralized storage (`Pinata IPFS`), and a multi-role React SPA with camera QR scanning.

2. **Real-Time Physical World Binding via Geolocation & Reverse Geocoding**:
   - Instead of letting a supplier type arbitrary fake city names into a text box, `AddProduct.jsx` and `UpdateProductDetails.jsx` read `navigator.geolocation.getCurrentPosition()` and automatically convert GPS coordinates into a full street address via Google's Geocoding API in disabled (read-only) UI fields.

3. **Two-Layer Anti-Counterfeit Detection (Fast Prefix Rejection + Deep On-Chain Audit)**:
   - Counterfeit QRs with bogus payloads fail instantly at the scanner stage (`/fake-product`) without wasting an RPC call.
   - Valid-looking QRs are then verified against live EVM state (`getProduct`), exposing cloned serial numbers (e.g., if a genuine item already shows `IsSold: true` or an implausible geographic hop), expired batches (`ProductIsExpired()`), and complete actor-by-actor custody timestamps.

4. **Off-Chain Duplicate Guard + On-Chain Immutable Record**:
   - Checking serial uniqueness against PostgreSQL (`GET /product/serialNumber`) prevents accidental duplicate submissions before the manufacturer spends wallet gas on-chain.

5. **Decentralized Media & Metadata Resilience (IPFS + Local Serving)**:
   - Pinning both the product image and a structured JSON manifest to Pinata IPFS guarantees that product specifications and visual appearance remain independently verifiable via content hash even if the local Express server goes offline.

---

## 13. Why This Method Is Applicable Across All Businesses

A major strength of the **EVM Smart Contract + QR Digital Twin + Role-Gated Custody Timeline** pattern is that it makes **zero industry-specific assumptions** in its underlying data model. Let's inspect the fields of `Identeefi.sol`:

- `Product`: `name`, `serialNumber`, `description`, `brand`, `image`
- `ProductHistory`: `id`, `actor`, `location`, `initialize_timestamp`, `expire_timestamp`, `isSold`

Because every physical product across any vertical has an identifier (`serialNumber`), descriptive attributes (`name`, `brand`, `description`, `image`), custodial handoffs (`actor`, `location`, `initialize_timestamp`), an optional shelf-life/warranty boundary (`expire_timestamp`), and a terminal sale/consumption state (`isSold`), this exact architecture maps cleanly to virtually every commercial sector:

| Industry Vertical | What `serialNumber` Represents | Why `expire_timestamp` & `isSold` Matter | Supply Chain Actors Mapped to Roles |
| :--- | :--- | :--- | :--- |
| **Luxury Fashion & Accessories** (current sample data: Chanel handbags in `product.csv` & `public/uploads/product/`) | Artisan tag / bag serial code (`c12345`, `c54321`) | `isSold` prevents grey-market/second-hand tag reuse; proves authorized boutique origin. | Fashion House (`manufacturer`) $\rightarrow$ Regional Distributor (`supplier`) $\rightarrow$ Authorized Boutique (`retailer`) |
| **Pharmaceuticals & Healthcare** | Lot + unit serialization (DSCSA / FMD compliant ID) | `expire_timestamp` enforces hard on-chain rejection (`ProductIsExpired()`) of expired medicines; prevents falsified drugs. | Pharma Lab (`manufacturer`) $\rightarrow$ Cold-Chain Wholesaler (`supplier`) $\rightarrow$ Hospital / Pharmacy (`retailer`) |
| **Consumer Electronics & Spare Parts** | Device IMEI / PCB serial number | Prevents refurbished/counterfeit batteries, chips, or chargers from entering OEM service networks. | OEM Factory (`manufacturer`) $\rightarrow$ Freight Hub (`supplier`) $\rightarrow$ Electronics Retailer (`retailer`) |
| **Food, Beverage & Organic Agriculture** | Harvest batch / bottle code | `expire_timestamp` tracks perishability; GPS timestamps prove farm-to-shelf cold-chain timeline. | Producer / Winery (`manufacturer`) $\rightarrow$ Cold-Chain Logistics (`supplier`) $\rightarrow$ Supermarket (`retailer`) |
| **Automotive & Aerospace Components** | Part serial / PMA traceability ID | Eliminates uncertified aftermarket brake pads, airbags, or turbine fasteners. | Tier-1 Part Maker (`manufacturer`) $\rightarrow$ Parts Distributor (`supplier`) $\rightarrow$ Service Center (`retailer`) |
| **Cosmetics & Personal Care** | Batch + unit SKU code | Protects consumers from toxic counterfeit skincare/perfumes; verifies expiration. | Cosmetic Lab (`manufacturer`) $\rightarrow$ Importer (`supplier`) $\rightarrow$ Beauty Store (`retailer`) |
| **Tickets, Certificates & Collectibles** | Asset / edition number | `isSold` prevents double-redemption; `actor` history proves authentic provenance. | Issuer (`manufacturer`) $\rightarrow$ Partner (`supplier`) $\rightarrow$ Box Office / Gallery (`retailer`) |

### Economic Scalability for SMEs and Enterprises Alike
- **Zero Per-Unit Hardware Cost**: Printing a QR code onto existing packaging, labels, or hangtags adds negligible cost compared to NFC/RFID inlays, allowing small brands and high-volume FMCG lines to adopt the system immediately.
- **L1/L2 EVM Flexibility**: Deploying on low-fee EVM chains like **Vanar** (or Polygon / Arbitrum / Optimism) keeps per-product registration costs at fractions of a cent, making unit-level serialization economically viable even for low-ticket items.
- **Zero Consumer App Install**: Because verification runs in standard mobile/desktop browsers (`ScannerPage.jsx`), businesses do not have to convince shoppers to download a proprietary app just to check one purchase.

---

## 14. Key Innovations & Architectural Contributions

1. **Contract-Address-Bound QR Payload (`<CONTRACT_ADDRESS>,<serialNumber>`)**:
   - Rather than encoding just a raw serial number or a mutable Web2 URL, the QR payload cryptographically scopes every item to a specific deployed smart contract address (`0x0C778A1762BEb8878947E56966E56EC8F476ebAc`). Any forged QR generated for another contract or external phishing URL is immediately flagged by `ScannerPage.jsx`.

2. **On-Chain Temporal Validity Enforcement (`ProductIsExpired` & `ProductHasSameRegisterAndExpiry`)**:
   - Unlike passive ledger designs that merely store dates as dumb strings, `Identeefi.sol` encodes expiration logic directly into EVM execution: `registerProduct` validates expiration delta upfront, and `getProduct` actively reverts with `ProductIsExpired()` if `block.timestamp > pHistory[i].expire_timestamp`.

3. **Comma-Safe Serialization Bridging EVM Strings and JS Parsers**:
   - Real-world street addresses (from Google Geocoding) and product descriptions naturally contain commas. By deterministically transforming `,` $\leftrightarrow$ `;` at the frontend/contract boundary (`AddProduct.jsx`, `UpdateProductDetails.jsx`, `Product.jsx`, `UpdateProduct.jsx`), the system prevents delimiter collision when flattening EVM tuple responses.

4. **EIP-712 + Gnosis Safe Multi-Sig Upgrade Path (`CounterField.json` & `test/test.js`)**:
   - Beyond the baseline `Identeefi.sol` contract, the repository includes an architectural prototype (`CounterField` + `GnosisSafe` + `test.js`) demonstrating **off-chain EIP-712 typed approval signatures** verified on-chain via `ecrecover`. This enables a manufacturer's corporate multi-sig (`GnosisSafe`) to authorize product batches off-chain while delegating gas-paying submission to factory operators—preventing unauthorized on-chain spam!

5. **Dual-Anchored Media Strategy (Express Local Cache + Pinata IPFS)**:
   - Combining fast local static delivery (`/file/product/:fileName`) with immutable Pinata IPFS pinning (`pinFileToIPFS` for both image binary and `metadata.json`) bridges traditional Web2 responsiveness with Web3 permanence.

---

## 15. Architectural Limitations Observed & Future Evolution Path

A rigorous architectural document must also honestly identify current gaps observed in the codebase so engineering teams know how to harden the system for mainnet production:

1. **Unrestricted Write Access in `Identeefi.sol` vs. `CounterField`**:
   - In the currently deployed `Identeefi.sol`, `registerProduct` and `addProductHistory` are `public` without `onlyOwner`, role-mapping modifiers, or `ecrecover` signature verification (unlike `CounterField.json`, which enforces `Ownable` and EIP-712 `ecrecover`). Hardening `Identeefi.sol` with on-chain role whitelisting (`mapping(address => Role)`) or adopting `CounterField`'s `ecrecover` signature check is critical before mainnet launch.
2. **Duplicate Serial Overwrite Guard On-Chain**:
   - Currently, serial uniqueness is checked off-chain in PostgreSQL (`AddProduct.jsx` `checkUnique()`), while `Identeefi.sol`'s `registerProduct` does not revert if `bytes(products[_serialNumber].serialNumber).length != 0`. Adding an on-chain existence check closes the race/bypass gap.
3. **API Signature Alignment Between `UpdateProductDetails.jsx` and `Identeefi.sol`**:
   - `UpdateProductDetails.jsx` calls `addProductHistory` with 5 arguments (matching `CounterField.json`), whereas `Identeefi.sol` expects 6 arguments (including `_expire_timestamp`). Aligning this call signature and syncing `expire_timestamp` handling (note `AddProduct.jsx` currently passes `manuDate` i.e. current Unix time as `_expire_timestamp`, which causes immediate `ProductIsExpired()` reverts once `block.timestamp > manuDate`) is essential for end-to-end runtime consistency.
4. **Consumer Read-Only RPC Fallback**:
   - Currently, `Product.jsx` requires the consumer to connect MetaMask (`AuthenticProduct.jsx`) just to call the `view` function `getProduct`. Switching consumer reads to a read-only `ethers.providers.JsonRpcProvider('https://rpc-vanguard.vanarchain.com')` would allow **instant zero-wallet verification** for every shopper while keeping MetaMask required only for state-changing writes by manufacturers, suppliers, and retailers.
5. **Backend Authentication Hardening (`postgres.js`)**:
   - Parameterizing SQL queries (`$1` placeholders in `SELECT` statements), fixing `/auth/:username/:password` to compare against the stored DB password hash (`data.rows[0].password`), widening `auth.password` from `varchar(50)` to `varchar(100)` (bcrypt hashes are 60 chars), and issuing signed JWT session tokens will bring the off-chain tier up to production security standards.

---

## 16. Complete Route Map & UI Navigation Architecture

The React single-page application (`identeefi-frontend-react/src/App.js`) organizes every user journey through declarative `react-router-dom` v6 routes wrapped in a root `<Layout />` component (`Outlet`). Access control is enforced client-side by `RequireAuth.js`, which checks `allowedRoles.includes(auth?.role)` against the `AuthContext` state (`src/context/AuthProvider.js`).

### 16.1 Public vs. Role-Gated Route Matrix

| Route Path | Access Guard | Component (`src/components/...`) | Navigation Inputs / State | Primary External Interactions |
| :--- | :--- | :--- | :--- | :--- |
| `/` | Public | `home/Home.jsx` | None | Links to `/scanner` and `/login` |
| `/login` | Public | `home/Login.jsx` | Username & password form | `POST /auth/:user/:pwd` (`localhost:5000`) |
| `/scanner` | Public | `pages/ScannerPage.jsx` | Webcam QR stream (`QrScanner.js`) | Parses `<CONTRACT_ADDRESS>,<serialNumber>`, navigates with `{ state: { qrData } }` |
| `/authentic-product` | Public | `pages/AuthenticProduct.jsx` | `location.state?.qrData` | `window.ethereum` `eth_requestAccounts`, auto-forwards to `/product` |
| `/fake-product` | Public | `pages/FakeProduct.jsx` | None | Displays counterfeit alert & instructions |
| `/product` | Public | `pages/Product.jsx` | `location.state?.qrData` | `Identeefi.getProduct(serialNumber)` + `GET /file/product/:fileName` |
| `/walletbuttons` | Public (Test) | `WalletButtons/index.jsx` | None | Web3Modal / `@web3-react` wallet test UI |
| `/wallettest` | Public (Test) | `pages/WalletConnect.jsx` | None | `<w3m-button />` Web3Modal/Wagmi widget |
| `/admin` | `["admin"]` | `pages/Admin.jsx` | `AuthContext` | Links to `/add-account` and `/manage-account` |
| `/add-account` | `["admin"]` | `pages/AddAccount.jsx` | `AuthContext` | `POST /addaccount`, `POST /addprofile`, `POST /upload/profile` |
| `/manage-account` | `["admin"]` | `pages/ManageAccount.jsx` | `AuthContext` | `GET /profileAll` rendered in `@mui/x-data-grid` |
| `/manufacturer` | `["manufacturer"]` | `pages/Manufacturer.jsx` | `AuthContext` + `sessionStorage.walletConnected` | Web3Modal / MetaMask connect; routes to `/profile`, `/add-product` |
| `/add-product` | `["manufacturer"]` | `pages/AddProduct.jsx` | `AuthContext` + Browser GPS | `GET /profile/:user`, `GET /product/serialNumber`, `POST /upload/product`, `POST /addproduct`, Pinata IPFS, `Identeefi.registerProduct`, `qrcode.react` |
| `/supplier` | `["supplier"]` | `pages/Supplier.jsx` | `AuthContext` + `sessionStorage.walletConnected` | Routes to `/profile`, `/scanner` |
| `/retailer` | `["retailer"]` | `pages/Retailer.jsx` | `AuthContext` + `sessionStorage.walletConnected` | Routes to `/profile`, `/scanner` |
| `/profile` | `["manufacturer", "supplier", "retailer"]` | `pages/Profile.jsx` | `AuthContext.auth.user` | `GET /profile/:user`, `GET /file/profile/:fileName` |
| `/update-product` | `["manufacturer", "supplier", "retailer"]` | `pages/UpdateProduct.jsx` | `location.state?.qrData` | `Identeefi.getProduct(serialNumber)`, `GET /file/product/:fileName`, forwards to `/update-product-details` |
| `/update-product-details` | `["manufacturer", "supplier", "retailer"]` | `pages/UpdateProductDetails.jsx` | `location.state?.qrData` + GPS | `GET /profile/:user`, Google Geocode, `Identeefi.addProductHistory(...)` |

### 16.2 State Handoff Architecture Across Routes

```mermaid
stateDiagram-v2
    [*] --> Home
    Home --> ScannerPage : Click SCAN QR
    Home --> Login : Click Login

    Login --> Admin : role == admin
    Login --> Manufacturer : role == manufacturer
    Login --> Supplier : role == supplier
    Login --> Retailer : role == retailer

    Manufacturer --> AddProduct : walletConnected == true
    Supplier --> ScannerPage : walletConnected == true
    Retailer --> ScannerPage : walletConnected == true

    ScannerPage --> FakeProduct : arr[0] != CONTRACT_ADDRESS
    ScannerPage --> AuthenticProduct : arr[0] == CONTRACT_ADDRESS & consumer
    ScannerPage --> UpdateProduct : arr[0] == CONTRACT_ADDRESS & supplier/retailer

    AuthenticProduct --> Product : MetaMask account connected
    UpdateProduct --> UpdateProductDetails : Click Update Product
```

---

## 17. Deployment & Runtime Infrastructure Topology

In a full local or staging deployment, four runtime processes collaborate across HTTP, PostgreSQL TCP, IPFS HTTPS, and EVM JSON-RPC:

```mermaid
flowchart LR
    subgraph ClientHost["User / Operator Device (Browser + MetaMask)"]
        REACT["React Dev/Prod SPA (Port 3000)"]
        MM["MetaMask / Web3Modal Wallet Extension"]
        CAM["Device Camera (WebRTC getUserMedia)"]
        GPS["Device Location (HTML5 Geolocation)"]
        REACT --- MM
        REACT --- CAM
        REACT --- GPS
    end

    subgraph AppServer["Application Server Host"]
        NODE["Express.js REST API (identeefi-backend-node/postgres.js :5000)"]
        FS[("Local Disk: public/uploads/product & public/uploads/profile")]
        PG[("PostgreSQL 14+ (:5432, DB: postgres)")]
        NODE --- FS
        NODE <-->|"pg TCP"| PG
    end

    subgraph CloudServices["External Cloud & Decentralized Infrastructure"]
        GMAPS["Google Maps Geocoding API"]
        PINATA["Pinata IPFS Pinning API & Gateway"]
        VANAR["Vanar Vanguard RPC (https://rpc-vanguard.vanarchain.com, Chain 78600)"]
    end

    REACT <-->|"Axios REST (CORS enabled)"| NODE
    REACT -->|"react-geocode HTTPS"| GMAPS
    REACT -->|"pinFileToIPFS HTTPS"| PINATA
    MM <-->|"JSON-RPC (eth_sendRawTransaction / eth_call)"| VANAR
```

### 17.1 Sub-Project Responsibility & Runtime Isolation

1. **Client Tier (`identeefi-frontend-react`)**:
   - Compiled via `react-scripts` / `craco` (note `craco.config.js` and `webpack.config.js` contain commented path-alias templates; runtime uses standard CRA `react-scripts start` on port `3000`).
   - Holds zero database credentials; communicates exclusively with `http://localhost:5000`, Pinata, Google Maps, and the browser's EIP-1193 wallet provider.
2. **Middleware Tier (`identeefi-backend-node`)**:
   - Single-file Express server (`postgres.js`) running on port `5000` (configurable via `.env` `PORT=5000`, though `const port = 5000` is currently hardcoded in `postgres.js`).
   - Reads PostgreSQL connection parameters from environment variables (`PG_HOST`, `PG_USER`, `PG_PORT`, `PG_PASSWORD`, `PG_DATABASE`) with sensible local defaults (`localhost`, `postgres`, `5432`).
   - Handles graceful degradation on startup: if PostgreSQL is offline, `client.connect().catch(...)` logs a warning instead of crashing the HTTP listener immediately.
3. **Database Tier (`identeefi-postgres-database`)**:
   - Managed relational storage for `auth`, `profile`, and `product` tables.
   - Pre-populated via `export.js` or CSV import (`auth.csv`, `profile.csv`, `product.csv`).
4. **Smart Contract Tier (`identeefi-smartcontract-solidty`)**:
   - Independent Hardhat workspace compiling Solidity sources (`contracts/Identeefi.sol`), generating TypeChain bindings (`typechain/Identeefi.d.ts`), running Mocha/Waffle tests (`test/test.js`), and deploying to target EVM chains (`scripts/deploy.js`, `scripts/run.js`).

---

## 18. Threat Model & Security Pipeline Mapping

To evaluate the robustness of an anti-counterfeit architecture, every component must be analyzed against realistic adversarial attack vectors:

| Attack Vector | Description | How Current Architecture Responds | Residual Risk & Recommended Hardening |
| :--- | :--- | :--- | :--- |
| **1. Arbitrary / Bogus QR Generation** | Counterfeiter prints a QR code pointing to a fake verification website or random string. | `ScannerPage.jsx` splits QR text by `,` and strictly checks `arr[0] == CONTRACT_ADDRESS`. Any mismatch immediately routes to `/fake-product`. | Attackers could copy a valid `CONTRACT_ADDRESS` with a fake `serialNumber`; `Product.jsx` then queries `getProduct(serialNumber)` on-chain, returning empty fields (`name == ""`, zero history). Explicit empty-history UI handling should be added in `Product.jsx`. |
| **2. Serial Number Cloning ("Photocopy Attack")** | Counterfeiter buys 1 authentic Chanel bag, reads its QR `<CONTRACT_ADDRESS>,c54321`, and prints 1,000 identical stickers onto fake bags. | Every consumer scan reveals the complete chronological `ProductHistory` timeline including **GPS-derived locations**, **timestamps**, and **`IsSold` status**. Once the real item is sold (`isSold: true`), or if a buyer in London sees the last custody scan occurred in Kuala Lumpur 10 minutes earlier, cloning becomes evident. | Physical QR codes alone cannot stop 1:1 cloning before first sale; pairing with **one-time scratch-off PINs**, **tamper-evident breakable seals**, or **NFC challenge-response** completely closes pre-sale cloning. |
| **3. Retroactive History Falsification** | A dishonest distributor tries to backdate a shipment or erase a compromised custody hop. | `Identeefi.sol` stores `ProductHistory` records inside EVM contract storage and emits immutable `ProductHistoryAdded` events. No `delete` or `update` function exists in `Identeefi.sol`. | Because `Identeefi.sol` currently omits `onlyOwner` / role checks, an arbitrary wallet could append spam entries if it knew a serial number; enabling **ECDSA / EIP-712 role verification** (as prototyped in `CounterField.json` / `test.js`) prevents unauthorized appends. |
| **4. Expired / Recalled Batch Resale** | A grey-market seller attempts to sell expired pharmaceuticals or recalled stock. | `Identeefi.sol` stores `expire_timestamp` and evaluates `if (pHistory[i].expire_timestamp > 0 && block.timestamp > pHistory[i].expire_timestamp) revert ProductIsExpired();` inside `getProduct()`. | Ensure `AddProduct.jsx` sets a future expiry timestamp (e.g., `manuDate + validitySeconds`) rather than `manuDate`, and catch `ProductIsExpired` reverts in `Product.jsx` to show an explicit "EXPIRED PRODUCT" warning screen. |
| **5. Off-Chain Credential Compromise** | Attacker attempts to brute-force or dump PostgreSQL `auth` passwords. | `/addaccount` hashes passwords using `bcrypt` with `saltRounds = 10`. | Fix `/auth/:username/:password` in `postgres.js` to compare against stored DB hash, switch raw string interpolation to parameterized `$1` queries, and expand `auth.password` column from `varchar(50)` to `varchar(100)`. |
| **6. Local Image Server Downtime** | Express server (`localhost:5000`) becomes unreachable when a consumer scans a product years later. | `AddProduct.jsx` also uploads the image and metadata JSON to **IPFS via Pinata**, yielding permanent content-addressed CIDs. | Update `Product.jsx` and `Identeefi.sol` calls to store and render the IPFS gateway URL directly (instead of only `image.file.name` served from `localhost:5000`). |

---

## 19. Business Economics, Gas Efficiency & Enterprise Integration Blueprint

### 19.1 Why Hybrid EVM Deployment Makes Economic Sense

A common objection to blockchain traceability is transaction cost. On Ethereum L1 mainnet during peak congestion, storing multiple strings per product in EVM storage could cost several dollars per SKU. This project circumvents that barrier in two architectural ways:

1. **Deployment on High-Throughput, Low-Fee EVM Networks (Vanar Vanguard)**:
   - `hardhat.config.ts`, `chains.ts`, `WalletConnect.jsx`, and the active frontend contract address `0x0C778A1762BEb8878947E56966E56EC8F476ebAc` target the **Vanar** EVM network (`0x13308` / `78600`), where transaction gas fees are negligible compared to Ethereum L1 while preserving 100% Solidity/ethers.js/MetaMask compatibility.
2. **Offloading Heavy Assets to IPFS & PostgreSQL**:
   - Product photographs (often 500 KB – 5 MB) are never stored as raw byte arrays in Solidity storage. Only the filename/CID string is stored on-chain, while binaries live on Pinata IPFS and Express disk storage.
   - High-frequency UI lookups (company profiles, admin DataGrid listings, duplicate serial pre-checks) execute in sub-millisecond PostgreSQL queries rather than expensive RPC iterations.

### 19.2 Enterprise Integration Readiness

For businesses adopting this pipeline at scale, the existing architecture offers natural extension points without rewriting the core smart contract or frontend mental model:

- **ERP / WMS Integration**: Manufacturers can automate `POST /addproduct` and `registerProduct()` calls via backend signer queues or meta-transactions whenever a factory printer generates a batch of serialized QR labels.
- **Regulatory Alignment (EU Digital Product Passport & Pharma Track-and-Trace)**: The `(Product, ProductHistory[])` data structure directly aligns with regulatory mandates requiring machine-readable product origin, material/brand descriptions, custody chain timestamps, and geographic provenance.
- **Omnichannel Consumer Engagement**: Because every authentic product resolves to a React view (`/product`) backed by `metadata.json` on IPFS and custody history on-chain, brands can enrich the post-scan screen with warranty activation, care instructions, authenticity certificates, or resale provenance transfers (`isSold` lifecycle).

---

## 20. Summary of Architectural Guarantees

Across its four tightly coupled layers (`identeefi-smartcontract-solidty`, `identeefi-backend-node`, `identeefi-postgres-database`, `identeefi-frontend-react`), AuthentiScan / Identeefi establishes a clear separation of concerns:

- **Identity & Role Administration** lives in PostgreSQL + Express + React `RequireAuth`.
- **Immutable Media & Product Manifests** live on IPFS via Pinata (with local Express upload mirror).
- **Tamper-Evident Provenance, Custody Handoffs, & Expiration Enforcement** live on the EVM blockchain (`Identeefi.sol`).
- **Physical-to-Digital Binding** lives in the `<CONTRACT_ADDRESS>,<serialNumber>` QR code combined with live GPS reverse-geocoding.

This architectural synthesis delivers decentralized trust at Web2 usability and negligible per-unit physical cost—forming the foundation analyzed mathematically and cryptographically in **Document 2** (`02_Technologies_Mathematics_and_Cryptography.md`) and dissected line-by-line in **Document 3** (`03_Implementation_Details_and_Code.md`).

---

## 21. Complete Technology Stack & Sub-Project Dependency Architecture

To provide a single authoritative reference of the software stack powering each layer, the table below lists the verified dependencies and roles directly from `package.json` across the sub-projects:

| Sub-Project | Technology / Package | Version (from `package.json`) | Architectural Role |
| :--- | :--- | :--- | :--- |
| **Smart Contract** (`identeefi-smartcontract-solidty`) | Solidity (`solc`) | `^0.8.17` (multi-compiler config: `0.8.20`, `0.8.17`, `0.8.7`, `0.7.5`, `0.6.6`, `0.4.19`, `0.4.17`) | EVM smart contract language for `Identeefi.sol` |
| **Smart Contract** | `hardhat` | `^2.2.0` | Local EVM node, compilation, deployment & testing framework |
| **Smart Contract** | `ethers` | `^5.1.4` | Contract deployment, RPC interaction, ABI encoding |
| **Smart Contract** | `@openzeppelin/contracts` | `^4.2.0` | Standard Solidity primitives (`Ownable`, `ECDSA` used in `CounterField`) |
| **Smart Contract** | `@typechain/hardhat` & `@typechain/ethers-v5` | `^1.0.1` / `^5.0.0` | Generates strongly-typed TypeScript wrappers (`Identeefi.d.ts`) |
| **Smart Contract** | `ethereumjs-util` | `^7.1.5` | Off-chain secp256k1 `ecsign` signature generation in `test/test.js` |
| **Smart Contract** | `@nomiclabs/hardhat-waffle` & `chai` | `^2.0.1` / `^4.2.0` | Automated unit/integration testing suite |
| **Backend API** (`identeefi-backend-node`) | `express` | `^4.18.2` | HTTP REST API server on port `5000` |
| **Backend API** | `pg` | `^8.9.0` | PostgreSQL TCP client connection to `localhost:5432` |
| **Backend API** | `bcrypt` | `^5.1.1` | Password hashing (`saltRounds = 10`) on `/addaccount` |
| **Backend API** | `multer` | `^1.4.5-lts.1` | Multipart file upload handling for product & profile images |
| **Backend API** | `cors` & `body-parser` | `^2.8.5` / `^1.20.1` | Cross-origin requests from React (`:3000`) & JSON body parsing |
| **Database Tooling** (`identeefi-postgres-database`) | `pg` & `csv-parser` | `^8.11.3` / `^3.0.0` | Database seeding & CSV import automation (`export.js`) |
| **Frontend SPA** (`identeefi-frontend-react`) | `react` & `react-dom` | `^18.2.0` | Component-driven UI runtime |
| **Frontend SPA** | `react-router-dom` | `^6.8.0` | Declarative client-side routing & `RequireAuth` protection |
| **Frontend SPA** | `ethers` | `^5.7.2` | Active `Web3Provider`, `Signer`, and `Contract` invocations |
| **Frontend SPA** | `@web3modal/wagmi`, `wagmi`, `viem` | `^4.1.11` / `^2.8.6` / `^2.10.3` | Modern multi-wallet modal (`WalletConnect.jsx`, `Manufacturer.jsx`) |
| **Frontend SPA** | `@web3-react/core`, `metamask`, `walletconnect` | `^8.0.35-beta.0` / `^8.2.4` / `^8.2.3` | Auxiliary/legacy wallet connector infrastructure (`src/connection`) |
| **Frontend SPA** | `@mui/material`, `@mui/lab`, `@mui/x-data-grid` | `^5.11.11` / `^5.0.0-alpha.125` / `^6.0.0` | Material UI components, supply-chain `Timeline`, Admin `DataGrid` |
| **Frontend SPA** | `qrcode.react` & `react-qr-reader` | `^3.1.0` / `^3.0.0-beta-1` | QR canvas generation/export & WebRTC camera QR decoding |
| **Frontend SPA** | `react-geocode` | `^0.2.3` | Reverse-geocoding browser GPS coordinates to physical addresses |
| **Frontend SPA** | `axios` | `^1.7.3` | Backend REST calls (`localhost:5000`) & Pinata IPFS HTTP pinning |
| **Frontend SPA** | `dayjs` | `^1.11.7` | Unix epoch capture (`dayjs().unix()`) and human-readable formatting |
| **Frontend SPA** | `@reduxjs/toolkit` & `react-redux` | `^2.2.3` / `^9.1.1` | Global wallet/theme store (`src/redux/configureStore.ts`) |

---

## 22. Supply-Chain Custody & Consumer Verification Sequence Pipelines

### 22.1 Supplier & Retailer Custody Handoff Sequence

```mermaid
sequenceDiagram
    actor Op as Supplier or Retailer
    participant UI as ScannerPage / UpdateProduct / UpdateProductDetails
    participant API as Express (:5000)
    participant GPS as Geolocation + Google Geocode
    participant SC as Identeefi.sol (EVM)

    Op->>UI: Log in & connect MetaMask / Web3Modal
    Op->>UI: Scan product QR (<CONTRACT_ADDRESS>,<serialNumber>)
    UI->>UI: Validate arr[0] == CONTRACT_ADDRESS
    UI->>SC: getProduct(serialNumber)
    SC-->>UI: Return Product metadata + ProductHistory[]
    UI-->>Op: Render existing custody Timeline
    Op->>UI: Click "Update Product"
    UI->>API: GET /profile/:username
    API-->>UI: Return organization name (currName)
    UI->>GPS: Capture lat/lng + dayjs().unix()
    GPS-->>UI: Formatted address (; delimited)
    alt Role is Retailer
        Op->>UI: Select IsSold (true/false)
    else Role is Supplier
        UI->>UI: Lock IsSold = false
    end
    Op->>UI: Submit -> Sign MetaMask Transaction
    UI->>SC: addProductHistory(...)
    SC-->>UI: Emit ProductHistoryAdded & confirm receipt
```

### 22.2 End-Consumer Verification Sequence

```mermaid
sequenceDiagram
    actor Buyer as Consumer
    participant Scan as ScannerPage.jsx
    participant Auth as AuthenticProduct.jsx
    participant Fake as FakeProduct.jsx
    participant Prod as Product.jsx
    participant SC as Identeefi.sol (EVM)
    participant API as Express (:5000)

    Buyer->>Scan: Scan QR code on physical product
    Scan->>Scan: Split qrData by "," -> [addr, serialNumber]
    alt addr != CONTRACT_ADDRESS
        Scan->>Fake: Navigate /fake-product
        Fake-->>Buyer: Counterfeit / Authentication Failed Warning
    else addr == CONTRACT_ADDRESS
        Scan->>Auth: Navigate /authentic-product (with qrData)
        Buyer->>Auth: Connect MetaMask Wallet
        Auth->>Prod: Navigate /product (with qrData)
        Prod->>SC: getProduct(serialNumber)
        alt Product Expired (block.timestamp > expire_timestamp)
            SC-->>Prod: Revert ProductIsExpired()
        else Product Valid
            SC-->>Prod: Return (serial, name, brand, desc, image, history[])
            Prod->>API: GET /file/product/<imageName>
            Prod-->>Buyer: Display Product Card, Full Custody Timeline & IsSold Status
        end
    end
```

### 22.3 Cross-Layer Data Dictionary

| Logical Entity | PostgreSQL Representation | On-Chain Solidity Representation | IPFS JSON (`metadata.json`) |
| :--- | :--- | :--- | :--- |
| **Product Identity** | `product(name, serialnumber, brand)` | `Product.name`, `Product.serialNumber`, `Product.brand`, `Product.description`, `Product.image` | `{ name, brand, serialNumber, description, image: ipfsUrl }` |
| **Custody Actor** | `profile(username, name, description, website, location, image, role)` | `ProductHistory.actor` (string), `ProductHistory.location` (string) | `manuName`, `manuLocation` (at genesis) |
| **Temporal Anchor** | Not stored in PostgreSQL | `ProductHistory.initialize_timestamp` (`uint256`), `ProductHistory.expire_timestamp` (`uint256`) | `manuDate` (Unix seconds string) |
| **Terminal Sale State** | Not stored in PostgreSQL | `ProductHistory.isSold` (`bool`) | Not stored in genesis JSON |
| **Authentication Identity** | `auth(id, username, password, role)` | `owner` (`address`) or transaction `msg.sender` / EIP-712 signer | N/A |
