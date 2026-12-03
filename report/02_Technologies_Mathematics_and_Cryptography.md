# Implemented Technologies, Mathematical Equations, Cryptographic Methods, and Design Pipeline

> **Project**: Anti-Counterfeit Product Identification System Using Blockchain (**AuthentiScan / Identeefi**)  
> **Repository Root**: `anti-counterfeit-product-identification-system-using-blockchain`  
> **Document Scope**: Part 2 of 3 — Exhaustive technical analysis of all implemented technologies, formal mathematical equations, cryptographic primitives (ECDSA secp256k1, EIP-712, Keccak-256, Merkle Patricia Tries, bcrypt/Eksblowfish, IPFS SHA-256 Multihash, QR Reed-Solomon $GF(2^8)$), step-by-step operational usage, why the system intentionally **does NOT encrypt/decrypt** product data, and the end-to-end cryptographic design pipeline.

---

## Table of Contents

1. [Overview of Implemented Technologies & Cryptographic Primitives](#1-overview-of-implemented-technologies--cryptographic-primitives)
2. [Why Product Data Is NOT Encrypted or Decrypted (Foundational Security Analysis)](#2-why-product-data-is-not-encrypted-or-decrypted-foundational-security-analysis)
3. [Elliptic Curve Digital Signature Algorithm (ECDSA on secp256k1)](#3-elliptic-curve-digital-signature-algorithm-ecdsa-on-secp256k1)
4. [EIP-712 Structured Signature Protocol (Prototyped in `test/test.js` & `CounterField.json`)](#4-eip-712-structured-signature-protocol-prototyped-in-testtestjs--counterfieldjson)
5. [Keccak-256 Sponge Function & EVM Cryptographic Mechanics](#5-keccak-256-sponge-function--evm-cryptographic-mechanics)
6. [Merkle Patricia Trie (MPT) State & Block Integrity](#6-merkle-patricia-trie-mpt-state--block-integrity)
7. [Password Cryptography: `bcrypt` (Eksblowfish KDF) in `postgres.js`](#7-password-cryptography-bcrypt-eksblowfish-kdf-in-postgresjs)
8. [IPFS Content Addressing & Multihash Mathematics (Pinata Integration)](#8-ipfs-content-addressing--multihash-mathematics-pinata-integration)
9. [QR Code Encoding & Reed-Solomon Error Correction over $GF(2^8)$](#9-qr-code-encoding--reed-solomon-error-correction-over-gf28)
10. [Temporal Validity Mathematics & Checked Integer Arithmetic in Solidity 0.8.17](#10-temporal-validity-mathematics--checked-integer-arithmetic-in-solidity-0817)
11. [Geospatial Acquisition, Reverse Geocoding & Delimiter Bijection Math](#11-geospatial-acquisition-reverse-geocoding--delimiter-bijection-math)
12. [End-to-End Cryptographic & Technical Design Pipeline](#12-end-to-end-cryptographic--technical-design-pipeline)
13. [Step-by-Step Process of Using Each Cryptographic Layer in Runtime](#13-step-by-step-process-of-using-each-cryptographic-layer-in-runtime)
14. [Quantitative Security Bounds & Parameter Summary](#14-quantitative-security-bounds--parameter-summary)

---

## 1. Overview of Implemented Technologies & Cryptographic Primitives

Every layer of the AuthentiScan / Identeefi repository relies on deterministic mathematical and cryptographic primitives rather than ad-hoc obfuscation. Crucially, the project combines **five distinct cryptographic/coding domains**:

| Layer / File Reference | Implemented Technology | Cryptographic / Mathematical Mechanism | Security Property Provided | Reversible Encryption? |
| :--- | :--- | :--- | :--- | :--- |
| **Blockchain Transaction Signing** (`AddProduct.jsx`, `UpdateProductDetails.jsx`, `ethers.js`, MetaMask / Web3Modal) | EVM / Vanar Vanguard (`0x13308`) & Ethereum Sepolia | **ECDSA over `secp256k1`** + EIP-155 replay protection | Origin authentication, non-repudiation, gas authorization | **No** (digital signature) |
| **Off-Chain Typed Authorization** (`test/test.js`, `CounterField.json`) | `ethereumjs-util` (`ecsign`) + Solidity `ecrecover` (`0x01`) | **EIP-712** domain-separated Keccak-256 + ECDSA recovery | Multi-sig / owner authorization verified on-chain | **No** (digital signature) |
| **On-Chain State & Storage Addressing** (`Identeefi.sol`, `Identeefi.json`) | Solidity `0.8.17` EVM | **Keccak-256** sponge hashing + **Merkle Patricia Tries** | Tamper-evidence, deterministic slot lookup, block immutability | **No** (one-way hash & trie) |
| **Operator Password Authentication** (`identeefi-backend-node/postgres.js`) | `bcrypt` (`^5.1.1`) | **Eksblowfish** adaptive password KDF (`saltRounds = 10`) | Preimage resistance & per-user salted rainbow-table defense | **No** (one-way salted KDF) |
| **Decentralized File & Metadata Pinning** (`AddProduct.jsx` Pinata API) | IPFS / Pinata `pinFileToIPFS` | **SHA-256 Multihash** + Base58btc **CID** | Content-addressed immutability & integrity verification | **No** (content hash) |
| **Physical-Digital Label Encoding** (`AddProduct.jsx`, `QrScanner.js`) | `qrcode.react` + `react-qr-reader` | **Reed-Solomon** error correction over $GF(2^8)$ | Noise-resilient optical decoding of `<ADDR>,<SERIAL>` | **No** (deterministic coding) |
| **Network Transport** (HTTPS APIs: Pinata, Google Maps, RPC) | TLS 1.2 / 1.3 (browser/Axios) | Transport-layer ECDHE + AES-GCM / ChaCha20 | In-transit channel confidentiality & server authenticity | **Transport only** (not data-at-rest) |

Notice a vital architectural truth: **none of the application-level product records, QR payloads, IPFS metadata files, or PostgreSQL product indexes are encrypted and decrypted.** Understanding *why* this is deliberate—and mathematically superior for anti-counterfeiting—is the cornerstone of the system design.

---

## 2. Why Product Data Is NOT Encrypted or Decrypted (Foundational Security Analysis)

### 2.1 Formal Distinction: Confidentiality vs. Integrity & Authenticity

In classical cryptography, **symmetric encryption** $(E_K, D_K)$ and **asymmetric encryption** $(\text{Enc}_{pk}, \text{Dec}_{sk})$ are designed to achieve **Confidentiality**:

$$C = E_K(M), \quad M = D_K(C)$$

where an unauthorized observer holding only $C$ cannot recover plaintext $M$ without possessing secret key $K$ (or $sk$).

By contrast, an **anti-counterfeit product verification system** has the *opposite* accessibility requirement for product provenance:
- **Requirement 1 — Universal Public Readability**: Any anonymous consumer in a retail store, pharmacy, or secondary marketplace must be able to scan a QR code on a box and verify the product's `name`, `brand`, `serialNumber`, `image`, `ProductHistory[]` (`actor`, `location`, timestamps), and `isSold` status **without owning a secret decryption key**.
- **Requirement 2 — Integrity & Non-Repudiation**: Consumers and auditors must be mathematically certain that only the holder of the manufacturer/supplier/retailer private key $d$ could have signed the transaction recording a custody event, and that nobody modified the record afterward.

### 2.2 Five Reasons Why Encrypting Product Data Would Break This System

1. **The Public Key-Distribution Paradox**:
   - Suppose product metadata $(M)$ on-chain or inside the QR code were encrypted under symmetric key $K$: $C = \text{AES}_K(M)$.
   - For millions of arbitrary consumers to verify the product using `ScannerPage.jsx` and `Product.jsx`, every consumer's browser would have to receive $K$.
   - Once $K$ is embedded in public frontend JavaScript or distributed to arbitrary buyers, $K$ is **public knowledge**—meaning any counterfeiter also possesses $K$, reducing encryption to security-by-obscurity while adding unnecessary complexity.
   - Conversely, if $K$ is kept private on a central server that decrypts $C$ for consumers, the system collapses back into a **centralized trusted oracle**, destroying the decentralized trustlessness of Ethereum/Vanar!

2. **Elimination of Smart Contract Business-Logic Verification**:
   - `Identeefi.sol` executes deterministic on-chain verification logic directly on plaintext state variables, specifically:
     ```solidity
     if (pHistory[i].expire_timestamp > 0 && block.timestamp > pHistory[i].expire_timestamp) {
         revert ProductIsExpired();
     }
     ```
   - Standard EVM execution cannot perform `<` or `>` comparisons on AES/RSA ciphertexts without heavyweight **Fully Homomorphic Encryption (FHE)** or **zk-SNARK** circuits, which are orders of magnitude slower and astronomically more expensive in gas.

3. **Zero Benefit for Public Commercial Attributes**:
   - A product's `brand` ("Chanel"), `name` ("Mini Flap Bag"), `serialNumber` ("c54321"), and public store location ("Kuala Lumpur, Malaysia") are **inherently public provenance facts** printed on packaging and receipts—not confidential trade secrets. Protecting them requires **tamper-resistance (hashes + signatures)**, not secrecy.

4. **On-Chain Gas Economics**:
   - Ciphertext expansion (IVs, authentication tags, padding, base64 encoding) increases calldata and EVM `SSTORE` byte length. Every non-zero storage slot write (`SSTORE`) in the EVM costs **20,000 gas** for fresh slots, so padding/encrypting strings directly multiplies manufacturer minting fees without improving counterfeit resistance.

5. **Independent Auditability & Block Explorer Transparency**:
   - In `AddProduct.jsx` (line 526), after `registerProduct` is mined, the UI links directly to `https://explorer-vanguard.vanarchain.com/tx/<txHash>`. Because transactions emit unencrypted `ProductRegistered` and `ProductHistoryAdded` events, any third-party auditor, regulator, or consumer can inspect raw on-chain logs independently of the React frontend.

### 2.3 Where Secrecy *Is* Enforced (One-Way & Private-Key Primitives)

While **product provenance** is transparent and unencrypted, two critical secrets **are** protected mathematically:
1. **Blockchain Private Keys ($d$)**: Stored strictly inside the user's MetaMask / Web3Modal wallet enclave. Never transmitted to the blockchain, Express backend, or React server; only **ECDSA signatures $(r, s, v)$** leave the wallet.
2. **Operator Login Passwords (`postgres.js`)**: Protected using **one-way adaptive salted hashing (`bcrypt`)**, meaning even a full PostgreSQL database dump never reveals plaintext passwords (and no decryption function exists—login works by forward-hashing and constant-time digest comparison).

---

## 3. Elliptic Curve Digital Signature Algorithm (ECDSA on `secp256k1`)

Every write operation in AuthentiScan / Identeefi—whether a manufacturer calling `registerProduct(...)` in `AddProduct.jsx`, a supplier/retailer calling `addProductHistory(...)` in `UpdateProductDetails.jsx`, or an owner signing an approval digest in `test/test.js`—is authenticated by **ECDSA over the `secp256k1` curve**.

### 3.1 Curve Domain Parameters (`secp256k1`)

The elliptic curve `secp256k1` is defined over the prime finite field $\mathbb{F}_p$ by the short Weierstrass equation:

$$E(\mathbb{F}_p): \quad y^2 \equiv x^3 + 7 \pmod{p}$$

with standardized 256-bit domain constants:
- **Prime modulus**:
  $$p = 2^{256} - 2^{32} - 977 = \text{0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEFFFFFC2F}$$
- **Curve coefficients**: $a = 0,\; b = 7$.
- **Base generator point** $G = (G_x, G_y)$:
  $$G_x = \text{0x79BE667EF9DCBBAC55A06295CE870B07029BFCDB2DCE28D959F2815B16F81798}$$
  $$G_y = \text{0x483ADA7726A3C4655DA4FBFC0E1108A8FD17B448A68554199C47D08FFB10D4B8}$$
- **Prime order of $G$**:
  $$n = \text{0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141}$$
- **Cofactor**: $h = 1$ (every non-identity point on $E(\mathbb{F}_p)$ generates the entire cyclic group of prime order $n$).

### 3.2 Elliptic Curve Group Operations

For two distinct points $P = (x_1, y_1)$ and $Q = (x_2, y_2)$ on $E(\mathbb{F}_p)$ with $P \neq \pm Q$, point addition $R = P + Q = (x_3, y_3)$ is computed via:

$$\lambda = \frac{y_2 - y_1}{x_2 - x_1} \pmod{p}$$

$$x_3 = \lambda^2 - x_1 - x_2 \pmod{p}, \qquad y_3 = \lambda(x_1 - x_3) - y_1 \pmod{p}$$

For point doubling $R = 2P$ ($P = Q, y_1 \neq 0$), since $a = 0$:

$$\lambda = \frac{3x_1^2}{2y_1} \pmod{p}$$

$$x_3 = \lambda^2 - 2x_1 \pmod{p}, \qquad y_3 = \lambda(x_1 - x_3) - y_1 \pmod{p}$$

Scalar multiplication $k \cdot G = \underbrace{G + G + \dots + G}_{k \text{ times}}$ is evaluated in $O(\log_2 k)$ steps via double-and-add, while its inverse—the **Elliptic Curve Discrete Logarithm Problem (ECDLP)**, recovering $k$ from $(G, k \cdot G)$—requires $O(\sqrt{n}) \approx 2^{128}$ operations using Pollard's rho algorithm.

### 3.3 Key Pair & EVM Wallet Address Derivation

1. **Private Key**: Uniformly sampled scalar $d \in \{1, 2, \dots, n - 1\}$ inside MetaMask (or `owner.privateKey` in Hardhat `test.js`).
2. **Public Key**: Uncompressed affine curve point:
   $$Q = d \cdot G = (Q_x, Q_y) \in E(\mathbb{F}_p)$$
3. **Ethereum / Vanar Account Address** (160 bits = 20 bytes):
   $$\text{Address}(Q) = \text{Keccak-256}\big(\text{uint256}(Q_x) \parallel \text{uint256}(Q_y)\big)_{[12..31]}$$
   (taking the rightmost 20 bytes / lowest 160 bits of the 32-byte Keccak-256 digest).

### 3.4 Signature Generation Equations (Transaction & Message Signing)

Given a 256-bit message/transaction digest $z = \text{Keccak-256}(m) \bmod n$:
1. Select a cryptographically random (or RFC 6979 deterministic) ephemeral nonce $k \in \{1, \dots, n-1\}$.
2. Compute curve point:
   $$R = k \cdot G = (x_1, y_1)$$
3. Derive first signature component:
   $$r = x_1 \bmod n \quad (\text{if } r = 0, \text{ choose new } k)$$
4. Compute second signature component:
   $$s = k^{-1} (z + r \cdot d) \bmod n \quad (\text{if } s = 0, \text{ choose new } k)$$
5. Compute **recovery identifier** $v$:
   - Raw ECDSA recovery (`ecsign` in `test/test.js`):
     $$v = 27 + (y_1 \bmod 2)$$
   - EIP-155 replay-protected EVM transaction signature (used by MetaMask on Vanar chainId $C = 78600$ or Sepolia $C = 11155111$):
     $$v = 2 \cdot C + 35 + (y_1 \bmod 2)$$

### 3.5 Signature Verification & `ecrecover` Public-Key Recovery

Notice how Ethereum/EVM contracts verify signatures **without transmitting the public key $Q$ explicitly** inside calldata:
1. Compute modular inverses:
   $$u_1 = z \cdot s^{-1} \bmod n, \qquad u_2 = r \cdot s^{-1} \bmod n$$
2. Standard verification checks whether $R' = u_1 G + u_2 Q$ satisfies $x(R') \equiv r \pmod{n}$:
   $$u_1 G + u_2 Q = z s^{-1} G + r s^{-1} (d G) = s^{-1}(z + r d) G = k G = R$$
3. **Key Recovery (`ecrecover(z, v, r, s)`)**:
   Using $r$ and parity bit $y_{\text{parity}} = v - 27 \in \{0, 1\}$, the verifier reconstructs $R = (r, y_1)$ directly on $y^2 \equiv r^3 + 7 \pmod{p}$ and solves for $Q$:
   $$s R = (z + r d) k^{-1} (k G) = z G + r (d G) = z G + r Q$$
   $$\implies Q = r^{-1} (s R - z G)$$
   Applying $\text{Address}(Q)$ yields the exact `address` of the signer!

### 3.6 Low-`s` Malleability Prevention (Observed in `CounterField.json`)

Because $(r, s)$ and $(r, n - s)$ are both mathematically valid ECDSA signatures for the same digest $z$ (since $-R = (x_1, -y_1 \bmod p)$), OpenZeppelin's `ECDSA.sol` (compiled into `identeefi-frontend-react/src/utils/CounterField.json`, line 246) enforces:

$$s \le \frac{n - 1}{2} = \text{0x7FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF5D576E7357A4501DDFE92F46681B20A0}$$

Notice this exact constant (`7fffffffffffffffffffffffffffffff5d576e7357a4501ddfe92f46681b20a0`) embedded in the compiled bytecode of `CounterField.json` (converted via `fa2a8918ca85bafe22016d0b997e4df606...` under Solidity optimizer `0x7fff...` negation)! If an attacker flips $s \mapsto n - s$, the contract reverts with `"ECDSA: invalid signature 's' value"`.

---

## 4. EIP-712 Structured Signature Protocol (Prototyped in `test/test.js` & `CounterField.json`)

While `Identeefi.sol` relies directly on EVM transaction `msg.sender` signatures, the project's test suite (`identeefi-smartcontract-solidty/test/test.js`, lines 64–84) and `CounterField.json` implement an **EIP-712-style domain-separated off-chain approval scheme** paired with a `GnosisSafe` contract.

### 4.1 Exact Mathematical Construction in `test/test.js`

Lines 64–75 of `test/test.js` construct the digest step-by-step:

1. **Domain Separator**:
   $$\text{DomainSeparator} = \text{Keccak-256}\Big(\text{ABI.encode}\big(\text{string } \text{"0x01"},\; \text{address } \text{identeefi.address}\big)\Big)$$
   In JS:
   ```js
   const DomainSeparator = keccak256(
     ethers.utils.defaultAbiCoder.encode(["string", "address"], ["0x01", identeefi.address])
   );
   ```

2. **Structured Message Hash**:
   $$H_{\text{msg}} = \text{Keccak-256}\Big(\text{ABI.encode}\big(\text{string } \text{serialNumber}\big)\Big)$$
   In JS:
   ```js
   var message = keccak256(defaultAbiCoder.encode(["string"], [serialNumber]));
   ```

3. **EIP-191 / EIP-712 Versioned Final Digest**:
   $$H_{\text{final}} = \text{Keccak-256}\Big(\text{0x19} \;\parallel\; \text{0x01} \;\parallel\; \text{DomainSeparator} \;\parallel\; H_{\text{msg}}\Big)$$
   where:
   - `0x19` is the EIP-191 prefix byte preventing collision with RLP-encoded Ethereum transactions (`0x00–0x7f` / `0xc0–0xff`).
   - `0x01` is the EIP-712 structured-data version byte.
   - `solidityPack` concatenates tightly without 32-byte zero padding ($1 + 1 + 32 + 32 = 66\text{ bytes}$).

4. **Off-Chain Signing & On-Chain Verification**:
   ```js
   let vrs = ecsign(
     Buffer.from(finalHash.slice(2), "hex"),
     Buffer.from(owner.privateKey.slice(2), "hex")
   );
   signature = `0x${vrs.r.toString('hex')}${vrs.s.toString("hex")}${vrs.v.toString(16)}`;
   ```
   When `accountOne` submits `identeefi.connect(accountOne).registerProduct(..., signature)` in `test.js` line 84, `CounterField` reconstructs the exact same `DomainSeparator` (using `address(this)`), computes `finalHash`, invokes `ECDSA.recover(finalHash, signature)`, and checks that the recovered signer equals `gnosisSafe` (initialized to `owner` in constructor), reverting with `"INVALID_SIGNATURE"` otherwise.

   **Why this matters**: It separates **cryptographic authorization** (held by the brand owner / Gnosis Safe offline or in hardware custody) from **gas-paying execution** (`accountOne` factory operator)!

---

## 5. Keccak-256 Sponge Function & EVM Cryptographic Mechanics

Ethereum and Vanar use **Keccak-256** (the pre-NIST-padding original Keccak submission, using domain delimiter `0x01` rather than SHA-3's `0x06`) across transaction hashing, address derivation, ABI function selectors, Solidity storage slots, and Merkle tries.

### 5.1 Keccak-256 Sponge Construction

Keccak-256 operates on a 1600-bit internal state $S$ arranged as a $5 \times 5 \times 64$ 3D bit array:

$$b = r + c = 1600\text{ bits}, \qquad r = 1088\text{ bits (bitrate)}, \qquad c = 512\text{ bits (capacity)}$$

1. **Padding (`pad10*1`)**: Input message $M$ is appended with `0x01` and padded with zeros ending in `0x80` so total bit length is a multiple of $r = 1088$:
   $$P = M \parallel 1 \parallel 0^k \parallel 1, \quad |P| \equiv 0 \pmod{1088}$$
2. **Absorbing Phase**: Split $P$ into $m$ blocks $P_0, P_1, \dots, P_{m-1}$ of 1088 bits each. Starting from $S_0 = 0^{1600}$:
   $$S_{i+1} = f\Big(S_i \oplus \big(P_i \parallel 0^{512}\big)\Big)$$
   where $f = \text{Keccak-}f[1600]$ executes **24 rounds** of five step mappings ($\iota \circ \chi \circ \pi \circ \rho \circ \theta$) providing diffusion and non-linearity.
3. **Squeezing Phase**: Output digest is the first $256$ bits of the final state:
   $$H(M) = \lfloor S_m \rfloor_{256}$$

### 5.2 ABI Function Selectors in `Identeefi.sol`

When `ethers.js` invokes a method on `Identeefi.sol`, it computes a **4-byte function selector** from the canonical signature string:

$$\text{selector}(\text{sig}) = \text{Keccak-256}(\text{ASCII}(\text{sig}))_{[0..3]}$$

Verifiable directly against the compiled dispatch table in `Identeefi.json` (line 297, `deployedBytecode`):

| Solidity Function Signature in `Identeefi.sol` | 4-Byte Selector in `Identeefi.json` Bytecode | Operation Type |
| :--- | :--- | :--- |
| `addProductHistory(string,string,string,uint256,uint256,bool)` | `0x5ec168a1` | State-mutating (`nonpayable`) |
| `getProduct(string)` | `0x68111cce` | Read-only (`view`) |
| `owner()` | `0x8da5cb5b` | Read-only (`view`) |
| `registerProduct(string,string,string,string,string,string,string,uint256)` | `0x940eab5a` | State-mutating (`nonpayable`) |

And for events emitted in EVM Bloom filters (`topics[0]`):

$$\text{topic}_0 = \text{Keccak-256}(\text{ASCII}(\text{EventSignature}))$$

Visible directly in `Identeefi.json` bytecode:
- `ProductRegistered(string,string,string,string,string,string,string,uint256)` $\rightarrow$ `0x69099d25d4fda9f1319f3343e8606bab99bc8122968ee87157ecc9999fc1e2d2`
- `ProductHistoryAdded(string,uint256,string,string,uint256,uint256,bool)` $\rightarrow$ `0xc74f0950c4d3d094fd0e1b0dbeaa297a5889011856fa67094ee8d2dec45443a6`

### 5.3 Deterministic EVM Storage Slot Hashing (`Identeefi.sol`)

In `Identeefi.sol` (lines 8–21), state variables occupy sequential base slots:
- **Slot `0`**: `address public owner;`
- **Slot `1`**: `mapping(string => Product) products;`
- **Slot `2`**: `mapping(uint => ProductHistory) history;`

For any string serial number $k$ (e.g., `"c54321"`), Solidity locates the base slot of `products[k]` by hashing the unpadded UTF-8 bytes of $k$ concatenated with the 32-byte big-endian slot index $p = 1$:

$$\text{slot}\big(\text{products}[k]\big) = \text{Keccak-256}\Big(\text{bytes}(k) \;\parallel\; \text{uint256}(1)\Big)$$

Inside `struct Product` (lines 10–18 of `Identeefi.sol`), its 7 fields occupy relative offsets `0..6` from $B_k = \text{slot}(\text{products}[k])$:
- $B_k + 0$: `name` (`string`)
- $B_k + 1$: `serialNumber` (`string`)
- $B_k + 2$: `description` (`string`)
- $B_k + 3$: `brand` (`string`)
- $B_k + 4$: `image` (`string`)
- $B_k + 5$: `mapping(uint => ProductHistory) history` (base slot for nested mapping)
- $B_k + 6$: `uint historySize`

Therefore, the $i$-th checkpoint `products[k].history[i]` ($i \in \{1, \dots, \text{historySize}\}$) is deterministically addressed at:

$$\text{slot}\big(\text{products}[k].\text{history}[i]\big) = \text{Keccak-256}\Big(\text{uint256}(i) \;\parallel\; \big(B_k + 5\big)\Big)$$

And for any `string` field $S$ whose byte length $|S| \ge 32$ bytes (such as a long reverse-geocoded street address), the slot stores $2|S| + 1$ while the character data is stored starting at $\text{Keccak-256}(\text{slot})$. Because Keccak-256 is collision-resistant ($2^{128}$ security), two distinct serial numbers $k_1 \neq k_2$ cannot collide in the $2^{256}$ storage trie space.

---

## 6. Merkle Patricia Trie (MPT) State & Block Integrity

Every EVM block on Vanar Vanguard or Sepolia commits all contract storage (`Identeefi.sol`), transactions, and event receipts into three **Modified Merkle Patricia Tries**, whose 256-bit roots sit inside the block header:

1. **State Root ($R_{\text{state}}$)**: Commits every account's balance, nonce, bytecode hash, and storage root $R_{\text{storage}}(\text{Identeefi})$.
2. **Transactions Root ($R_{\text{tx}}$)**: Commits all signed `registerProduct` and `addProductHistory` transactions in the block.
3. **Receipts Root ($R_{\text{receipt}}$)**: Commits gas used, status (`1` / `0`), and `ProductRegistered` / `ProductHistoryAdded` log entries.

For any contract storage key-value pair $(\text{slot}, \text{val})$ stored inside a leaf node:

$$H_{\text{node}} = \text{Keccak-256}\big(\text{RLP}(\text{node})\big)$$

$$H_{\text{block}} = \text{Keccak-256}\Big(\text{RLP}\big(H_{\text{parent}}, \dots, R_{\text{state}}, R_{\text{tx}}, R_{\text{receipt}}, \dots\big)\Big)$$

**Immutability Consequence**: Modifying even a single bit of a historical `ProductHistory` record (e.g., changing `isSold` from `true` to `false` or editing an `actor` name) changes $\text{slot}(\text{products}[k].\text{history}[i])$, which alters $R_{\text{storage}}(\text{Identeefi})$, which alters $R_{\text{state}}$, which invalidates $H_{\text{block}}$ and every subsequent block hash $H_{\text{block}+1}, H_{\text{block}+2}, \dots$ in the chain!

---

## 7. Password Cryptography: `bcrypt` (Eksblowfish KDF) in `postgres.js`

While blockchain product records are public, operator login credentials in `identeefi-backend-node/postgres.js` must protect user passwords against database leakage. The backend imports `bcrypt` (`^5.1.1`) with cost factor:

```javascript
const saltRounds = 10;
```

### 7.1 Mathematical Formulation of `bcrypt` / Eksblowfish

`bcrypt` is **not** encryption—there is no decryption key to reverse a bcrypt hash. It is a **cost-tunable one-way Key Derivation Function** based on the **Eksblowfish** (Expensive Key Schedule Blowfish) block cipher:

1. **Salt Generation**: A cryptographically random 128-bit salt $S \in \{0, 1\}^{128}$ is generated per user.
2. **Iterative Key Schedule**:
   - Initialize Blowfish internal state $(P, S\text{-boxes})$ to hexadecimal digits of $\pi$.
   - Run $\text{ExpandKey}(state, S, pwd)$.
   - Repeat $2^{\text{cost}} = 2^{10} = 1,024$ iterations:
     $$\text{state} \leftarrow \text{ExpandKey}(\text{state}, 0, pwd); \qquad \text{state} \leftarrow \text{ExpandKey}(\text{state}, 0, S)$$
3. **Ciphertext Constant Encryption**:
   Encrypt the fixed 192-bit ASCII string `M = "OrpheanBeholderScryDoubt"` **64 consecutive times** in ECB mode using the final expanded Blowfish state:
   $$C_0 = M, \qquad C_{j+1} = \text{Blowfish}_{P, S\text{-boxes}}(C_j) \quad \text{for } j = 0 \dots 63$$
4. **Output Encoding (Modular Crypt Format)**:
   The resulting 60-character ASCII string has structure:
   $$\texttt{\$2b\$10\$} \parallel \text{Base64}_{\text{bcrypt}}(S)_{22\text{ chars}} \parallel \text{Base64}_{\text{bcrypt}}(C_{64})_{31\text{ chars}}$$
   Total length: $4 + 3 + 22 + 31 = 60\text{ characters}$.

### 7.2 Exact Implementation Audit in `postgres.js` & `create_table.txt`

Inspecting the actual code reveals two critical implementation findings that must be documented accurately:

1. **Account Creation (`POST /addaccount`, `postgres.js` lines 134–140)**:
   ```javascript
   app.post('/addaccount', async(req, res)=>{
       const {username, password, role} = req.body;
       const hashedPassword = await bcrypt.hash(password, saltRounds);
       createAccount(username, hashedPassword, role);
       res.send('Data inserted');
   });
   ```
   Here `bcrypt.hash(password, 10)` correctly produces a 60-character salted hash. **However**, in `identeefi-postgres-database/create_table.txt` line 4:
   ```sql
   password varchar(50) not null,
   ```
   A 60-character bcrypt hash exceeds `varchar(50)` by 10 characters, which causes PostgreSQL to reject the `INSERT` with `value too long for type character varying(50)` unless the column is altered to `varchar(100)` or `text`.

2. **Login Verification (`POST /auth/:username/:password`, `postgres.js` lines 104–124)**:
   ```javascript
   // const hashedPassword = data.rows[0].password;
   const hashedPassword = await bcrypt.hash(password, saltRounds);
   const passwordMatch = await bcrypt.compare(password, hashedPassword);
   ```
   Line 111 (`data.rows[0].password`) was commented out during development/testing (likely because seed accounts in `auth.csv` and `export.js` store plaintext passwords like `"admin"`, `"supp"`, `"manu"`, `"retailer"`), causing line 115 to compare the incoming `password` against a freshly generated hash of *itself* rather than the stored DB hash! Restoring `const hashedPassword = data.rows[0].password;` and seeding `auth.csv`/`export.js` with `bcrypt.hash(..., 10)` (after widening `varchar(50)` to `varchar(100)`) fixes real password verification.

---

## 8. IPFS Content Addressing & Multihash Mathematics (Pinata Integration)

In `identeefi-frontend-react/src/components/pages/AddProduct.jsx` (lines 190–241), the manufacturer uploads both the product image binary and a metadata JSON object to IPFS using Pinata's `https://api.pinata.cloud/pinning/pinFileToIPFS` endpoint.

### 8.1 Content Identifier (CID) Derivation

Instead of location-based addressing (`https://server.com/images/bag.png`, where file contents can silently change while the URL stays identical), IPFS uses **Content-Based Addressing**:

1. **Chunking & Merkle DAG**: Data $F$ is split into fixed-size blocks (default 256 KiB) organized into a Merkle Directed Acyclic Graph (`UnixFS` protobuf nodes).
2. **SHA-256 Digest**: Each block and root node is hashed with SHA-256:
   $$h = \text{SHA-256}(\text{UnixFS}(F)) \in \{0, 1\}^{256}$$
3. **Multihash Self-Describing Prefix**:
   $$\text{Multihash}(F) = \underbrace{\text{0x12}}_{\text{fn = sha2-256}} \;\parallel\; \underbrace{\text{0x20}}_{\text{len = 32 bytes}} \;\parallel\; h$$
4. **CIDv0 Base58btc Encoding**:
   $$\text{CIDv0}(F) = \text{Base58btc}\big(\text{Multihash}(F)\big)$$
   Because `0x12 0x20` encodes to `"Qm..."` in Base58btc, every pinned asset resolves deterministically to:
   `https://aquamarine-accessible-takin-121.mypinata.cloud/ipfs/<IpfsHash>`

### 8.2 Integrity Property Without Encryption

If even a single pixel in the product photograph or one character in `metadata.json` (`{ name, brand, serialNumber, description, image, manuName, manuLocation, manuDate }`) is altered by a counterfeiter:

$$F' \neq F \implies \text{SHA-256}(F') \neq \text{SHA-256}(F) \implies \text{CID}(F') \neq \text{CID}(F)$$

Thus, IPFS guarantees **end-to-end data integrity** purely through cryptographic hashing without encrypting the public product photo.

---

## 9. QR Code Encoding & Reed-Solomon Error Correction over $GF(2^8)$

Every registered product generates a QR code in `AddProduct.jsx` (lines 131–136 & 478–480):

```javascript
const data = CONTRACT_ADDRESS + ',' + serialNumber;
setQrData(data);
// Rendered via: <QRCode value={qrData} id="QRCode" />
```

### 9.1 Payload Structure & Capacity

For the deployed Vanar contract address (`0x0C778A1762BEb8878947E56966E56EC8F476ebAc`, 42 characters) plus comma (1 character) plus a serial number (e.g., `"c54321"`, 6 characters), the total byte-mode payload length is ~49–60 bytes.

### 9.2 Galois Field $GF(2^8)$ & Reed-Solomon Mathematics

To survive scratches, curved packaging, warehouse scuffs, and low-light smartphone scanning (`react-qr-reader` in `QrScanner.js`), QR codes apply **Reed-Solomon error correction** over the finite field $\mathbb{F}_{2^8} = GF(2^8)$ modulo the primitive irreducible polynomial:

$$p(x) = x^8 + x^4 + x^3 + x^2 + 1 \qquad (\text{hexadecimal } \text{0x11D} = 285)$$

1. **Message Polynomial**: Data codewords $(d_{k-1}, \dots, d_0) \in GF(2^8)^k$ form:
   $$M(x) = \sum_{i=0}^{k-1} d_i x^i$$
2. **Generator Polynomial** for $n - k = 2t$ error-correction codewords using primitive element $\alpha = 2$:
   $$g(x) = \prod_{i=0}^{2t-1} (x - \alpha^i)$$
3. **Systematic Encoding**: Compute remainder $R(x) = \big(M(x) \cdot x^{2t}\big) \bmod g(x)$. The transmitted codeword polynomial is:
   $$T(x) = M(x) \cdot x^{2t} + R(x)$$
   which guarantees $T(\alpha^i) = 0$ for all $i \in \{0, \dots, 2t-1\}$.
4. **Error Recovery Capacity**: During optical scanning, if up to $t$ codeword bytes are damaged or obscured, syndrome calculation $S_i = T'(\alpha^i)$ and Berlekamp-Massey / Euclidean decoding reconstruct the exact `<CONTRACT_ADDRESS>,<serialNumber>` string with **zero secret keys**.

| QR EC Level | Recoverable Codeword Loss ($\approx t / n$) | Trade-Off |
| :--- | :--- | :--- |
| **L** (Low, `qrcode.react` default) | ~7% | Smallest module grid, fastest scan |
| **M** (Medium) | ~15% | Balanced print density vs. durability |
| **Q** (Quartile) | ~25% | Industrial warehouse label tolerance |
| **H** (High) | ~30% | Tolerates central brand logo overlay |

---

## 10. Temporal Validity Mathematics & Checked Integer Arithmetic in Solidity 0.8.17

`Identeefi.sol` (`pragma solidity ^0.8.17`) uses unsigned 256-bit integers (`uint256`) for timestamps and enforces two temporal invariants:

### 10.1 Registration Expiration Guard (`registerProduct`, Lines 56–58)

```solidity
if (block.timestamp >= (block.timestamp + _expire_timestamp)) {
    revert ProductHasSameRegisterAndExpiry();
}
```

Mathematically, let $T_{\text{now}} = \text{block.timestamp} \in [0, 2^{256}-1]$ and $\Delta = \text{\_expire\_timestamp}$. In Solidity $\ge 0.8.0$, addition `+` is **checked**:
- If $T_{\text{now}} + \Delta \ge 2^{256}$, the EVM reverts with `Panic(0x11)` (arithmetic overflow).
- Otherwise, $T_{\text{now}} \ge T_{\text{now}} + \Delta \iff \Delta = 0$.
- Thus, passing `_expire_timestamp == 0` reverts with custom error `ProductHasSameRegisterAndExpiry()` (selector `0xe9fa7a9f` visible in `Identeefi.json` line 297).

### 10.2 Read-Time Expiration Check (`getProduct`, Lines 107–109)

```solidity
if (pHistory[i].expire_timestamp > 0 && block.timestamp > pHistory[i].expire_timestamp) {
    revert ProductIsExpired();
}
```

Let $T_{\text{exp}} = \text{pHistory}[i].\text{expire\_timestamp}$. The product remains readable iff:

$$\forall i \in \{1, \dots, \text{historySize}\}: \quad \big(T_{\text{exp}, i} = 0\big) \;\lor\; \big(T_{\text{now}} \le T_{\text{exp}, i}\big)$$

If $T_{\text{exp}, i} > 0$ and $T_{\text{now}} > T_{\text{exp}, i}$, `getProduct` reverts with `ProductIsExpired()` (`0x09563636` / `0x04ab1b1b` shifted selector).

> **Observed Semantic Divergence in Frontend (`AddProduct.jsx` line 278)**:  
> Notice that `registerProduct` treats `_expire_timestamp` as a **duration delta** in line 56 (`block.timestamp + _expire_timestamp`), then passes `_expire_timestamp` directly as an **absolute Unix timestamp** into `addProductHistory` (line 69), and `AddProduct.jsx` passes `manuDate.toString()` (i.e., `dayjs().unix()`, the *current* timestamp) as `_expire_timestamp`. Consequently, once the next block mines with `block.timestamp > manuDate`, `getProduct` evaluates `block.timestamp > pHistory[0].expire_timestamp` as `true` and reverts with `ProductIsExpired()` unless `_expire_timestamp` is set to a future Unix timestamp (such as `manuDate + 86400 * 365`, matching `scripts/run.js` line 8: `expireTime = now + 86400`).

---

## 11. Geospatial Acquisition, Reverse Geocoding & Delimiter Bijection Math

In `AddProduct.jsx` (lines 98–129, 299–305) and `UpdateProductDetails.jsx` (lines 100–140), physical location provenance is bound automatically:

1. **WGS84 Geodetic Coordinate Capture**:
   Browser Geolocation API returns $(\phi, \lambda) \in [-90^\circ, +90^\circ] \times [-180^\circ, +180^\circ]$ (`position.coords.latitude`, `position.coords.longitude`).
2. **Reverse Geocoding**:
   `Geocode.fromLatLng(lat, lng)` queries Google Maps Geocoding API and extracts `response.results[0].formatted_address` (plus `locality`, `administrative_area_level_1`, `country`).
3. **Comma-Semicolon Serialization Bijection**:
   Because `Product.jsx` (line 139, 155) and `UpdateProduct.jsx` (line 148, 165) flatten the `ethers.js` `getProduct()` tuple with `.toString().split(",")`, any comma inside a description or street address (e.g., `"Kuala Lumpur, Malaysia"`) would shift array indices!
   The system applies a reversible string homomorphism $\sigma$:
   $$\sigma(s) = \text{replace}(s,\; \text{","} \mapsto \text{";"})$$
   $$\sigma^{-1}(s') = \text{replace}(s',\; \text{";"} \mapsto \text{","})$$
   - On write (`AddProduct.jsx` / `UpdateProductDetails.jsx`): stores $\sigma(\text{description})$ and $\sigma(\text{location})$ on-chain.
   - On read (`Product.jsx` / `UpdateProduct.jsx`): splits tuple string on `","`, then reconstructs $\sigma^{-1}(\text{arr}[3])$ and $\sigma^{-1}(\text{arr}[\text{start}+2])$.

   *(Note: Using structured tuple destructuring directly from the ethers.js `Result` array `[serial, name, brand, desc, img, historyStructs]` eliminates delimiter sensitivity altogether and is cleaner for future refactoring.)*

---

## 12. End-to-End Cryptographic & Technical Design Pipeline

The following Mermaid flowchart maps the complete cryptographic data pipeline from product creation through supply-chain handoffs to consumer verification:

```mermaid
flowchart TD
    subgraph P1["Phase 1: Manufacturer Genesis & Cryptographic Anchoring"]
        A1["Input: serialNumber, name, brand, description, image"] --> A2["PostgreSQL Pre-Check: GET /product/serialNumber"]
        A2 --> A3["Capture Unix Epoch t0 = dayjs().unix() + GPS (phi, lambda)"]
        A3 --> A4["Google Geocode -> formatted_address -> sigma(address)"]
        A4 --> A5["IPFS Pinning: CID_img = Base58(0x1220 || SHA256(image))"]
        A5 --> A6["IPFS Pinning: CID_meta = Base58(0x1220 || SHA256(metadata.json))"]
        A6 --> A7["ABI Encode: 0x940eab5a || ABI(name, brand, serial, desc, img, actor, loc, exp)"]
        A7 --> A8["MetaMask ECDSA secp256k1 Sign: (r, s, v) with EIP-155 chainId"]
        A8 --> A9["EVM Execution: SSTORE products[serial] at Keccak256(serial || 1)"]
        A9 --> A10["MPT Commitment: StateRoot + TxRoot + ReceiptRoot -> Block Hash"]
        A10 --> A11["QR Reed-Solomon GF(2^8) Encode: CONTRACT_ADDRESS,serialNumber"]
    end

    subgraph P2["Phase 2: Supply Chain Handoff (Supplier / Retailer)"]
        B1["Scan QR -> Reed-Solomon Decode -> Split [addr, serial]"] --> B2{"addr == CONTRACT_ADDRESS?"}
        B2 -- No --> B_FAKE["Route /fake-product"]
        B2 -- Yes --> B3["eth_call 0x68111cce (getProduct) -> Check Expiration & Timeline"]
        B3 --> B4["Capture New Actor + GPS sigma(address) + t_k + isSold"]
        B4 --> B5["ABI Encode addProductHistory + MetaMask ECDSA (r, s, v)"]
        B5 --> B6["Append ProductHistory[historySize++] at Keccak256(idx || (B_k + 5))"]
    end

    subgraph P3["Phase 3: Public Consumer Verification"]
        C1["Consumer Scans QR -> Check addr == CONTRACT_ADDRESS"] --> C2["Connect MetaMask -> eth_call getProduct(serial)"]
        C2 --> C3{"Any block.timestamp > expire_timestamp?"}
        C3 -- Yes --> C_EXP["Revert ProductIsExpired()"]
        C3 -- No --> C4["Decode Metadata + sigma^-1(locations) + History[] + IsSold"]
    end
```

---

## 13. Step-by-Step Process of Using Each Cryptographic Layer in Runtime

Below is the exact operational sequence showing how a human operator or consumer interacts with each cryptographic mechanism during live execution:

### Step 1: Operator Login (`bcrypt` Layer)
1. Operator submits `(username, password)` on `/login`.
2. Express (`postgres.js`) queries PostgreSQL `auth` table for `username`.
3. Password verification computes `bcrypt.compare(password, storedHash)` using the embedded 128-bit salt and $2^{10} = 1024$ Eksblowfish rounds.
4. On match, React stores `{ user, pwd, role }` in `AuthContext` (`AuthProvider.js`).

### Step 2: Wallet Authentication (`secp256k1` Key Custody)
1. Manufacturer, Supplier, or Retailer clicks **Connect Wallet** (`Manufacturer.jsx` / `Supplier.jsx` / `Retailer.jsx` / `WalletConnect.jsx`).
2. Browser invokes EIP-1193 `eth_requestAccounts` via `window.ethereum` or Web3Modal (`@web3modal/wagmi`).
3. MetaMask unlocks the local encrypted vault using the user's wallet password and returns the public Ethereum address $\text{Addr}(Q)$ without exposing private key $d$.

### Step 3: Asset Pinning (`SHA-256 Multihash` via Pinata)
1. Manufacturer selects an image file in `AddProduct.jsx`.
2. `uploadImageToIPFS(image.file)` sends multipart form-data to Pinata (`pinFileToIPFS`), returning `IpfsHash` (the SHA-256 multihash CID).
3. `uploadMetadataToIPFS(metadata)` serializes the product JSON blob and pins it to Pinata, returning the metadata CID URL.

### Step 4: On-Chain State Mutation (`Keccak-256` + `ECDSA` + `MPT`)
1. `ethers.js` ABI-encodes `registerProduct(...)` prefixed by selector `0x940eab5a` (or `addProductHistory(...)` prefixed by `0x5ec168a1`).
2. MetaMask displays the gas fee (`gasPrice * gasUsed`), hashes the EIP-155 transaction payload with Keccak-256, signs with private key $d$ to produce $(r, s, v)$, and broadcasts to Vanar Vanguard RPC (`https://rpc-vanguard.vanarchain.com`).
3. Validators verify $Q = r^{-1}(sR - zG)$, execute EVM opcodes, compute Keccak-256 storage slot addresses (`products[serialNumber]` and `history[i]`), emit event logs, and seal the state root into the next block.

### Step 5: Physical Tagging (`Reed-Solomon` QR Code)
1. Once `registerTxn.wait()` confirms, `AddProduct.jsx` sets `qrData = CONTRACT_ADDRESS + ',' + serialNumber`.
2. `qrcode.react` encodes `qrData` with Reed-Solomon parity codewords over $GF(2^8)$ onto an HTML5 `<canvas>`.
3. Manufacturer clicks **Download** to export `<serialNumber>.png` for physical packaging printing.

### Step 6: Consumer & Downstream Verification
1. Consumer opens `/scanner` (no login required), holds the QR label to the camera, and `react-qr-reader` performs Reed-Solomon syndrome error correction to recover `qrData`.
2. `ScannerPage.jsx` verifies `qrData.split(",")[0] === CONTRACT_ADDRESS`.
3. On `/product`, `ethers.js` executes `getProduct(serialNumber)` (`0x68111cce` read-only `eth_call`), checks expiration on-chain, and renders the immutable provenance timeline.

---

## 14. Quantitative Security Bounds & Parameter Summary

| Cryptographic Primitive | Key / Digest Size | Security Level (Bits) | Computational Bottleneck | Vulnerability if Misconfigured |
| :--- | :--- | :--- | :--- | :--- |
| **ECDSA (`secp256k1`)** | 256-bit scalar $d$, 512-bit pubkey $Q$ | ~128-bit classical (Pollard's $\rho$: $O(2^{128})$) | Ephemeral nonce $k$ randomness (reuse leaks $d$) | Weak RNG or nonce reuse exposes private key $d = r^{-1}(sk - z)$ |
| **Keccak-256** | 256-bit output, 512-bit capacity | 128-bit collision, 256-bit preimage | 24-round $\text{Keccak-}f[1600]$ | Length-extension resistant by sponge capacity $c = 512$ |
| **EIP-712 (`test.js` / `CounterField`)** | 256-bit domain + struct hash | 128-bit collision + domain isolation | Signature replay across contracts/chains | Omitting `chainId` in `DomainSeparator` allows cross-chain replay if deployed on multiple chains with same address |
| **`bcrypt` (`postgres.js`)** | 128-bit salt, 184-bit hash, $2^{10}$ rounds | $1024\times$ per-guess slowdown vs single Blowfish | Eksblowfish memory/key-schedule latency | Truncation by `varchar(50)` in `create_table.txt`; bug in `/auth` route lines 111–115 |
| **IPFS CIDv0 (SHA-256)** | 256-bit SHA-256 multihash | 128-bit collision, 256-bit preimage | Unpinning / garbage collection | Data unavailability if Pinata unpins and no other node pins CID |
| **QR Reed-Solomon** | 8-bit symbols in $GF(2^8)$ | Non-cryptographic integrity/recovery | Optical damage exceeding $t$ codewords | Zero secrecy—anyone can read `<CONTRACT_ADDRESS>,<serialNumber>` |

---

## 15. RLP Serialization & EIP-155 Transaction Replay Protection Math

Whenever MetaMask signs a `registerProduct` or `addProductHistory` call on **Vanar Vanguard** (`chainId = 78600 = 0x13308`) or **Sepolia** (`chainId = 11155111 = 0xaa36a7`), the transaction payload is serialized using **Recursive Length Prefix (RLP)** encoding before Keccak-256 hashing.

### 15.1 RLP Encoding Rules

For any byte string $x$ of length $|x|$:
- If $|x| = 1$ and $x[0] < \text{0x80}$:
  $$\text{RLP}(x) = x$$
- If $|x| \le 55$:
  $$\text{RLP}(x) = (\text{0x80} + |x|) \parallel x$$
- If $|x| > 55$:
  Let $L_x$ be the minimal big-endian byte representation of $|x|$ (length $|L_x|$):
  $$\text{RLP}(x) = (\text{0xB7} + |L_x|) \parallel L_x \parallel x$$

For any ordered list $L = [e_1, e_2, \dots, e_m]$ with concatenated child encodings $S = \text{RLP}(e_1) \parallel \dots \parallel \text{RLP}(e_m)$:
- If $|S| \le 55$: $\text{RLP}(L) = (\text{0xC0} + |S|) \parallel S$
- If $|S| > 55$: $\text{RLP}(L) = (\text{0xF7} + |L_S|) \parallel L_S \parallel S$

### 15.2 EIP-155 Signing Digest & Cross-Chain Replay Defense

Because the project configures multiple EVM networks (`hardhat.config.ts`, `chains.ts`, `WalletConnect.jsx`)—including Vanar (`78600`), Sepolia (`11155111`), BSC Testnet (`97`), Polygon (`137`), and Hardhat (`31337`)—an attacker must not be able to take a transaction signed for Vanar and replay it on Sepolia.

EIP-155 binds the target chain ID $C$ directly into the pre-signature RLP tuple:

$$M_{\text{unsigned}} = \text{RLP}\big([\text{nonce},\; \text{gasPrice},\; \text{gasLimit},\; \text{to},\; \text{value},\; \text{data},\; C,\; 0,\; 0]\big)$$

$$z = \text{Keccak-256}(M_{\text{unsigned}})$$

After MetaMask computes $(r, s)$ with parity bit $y_{\text{parity}} \in \{0, 1\}$, it encodes:

$$v = 2 \cdot C + 35 + y_{\text{parity}}$$

For **Vanar Vanguard** ($C = 78600$), $v \in \{157235, 157236\}$. Any node on Sepolia ($C = 11155111$) recovers $C' = \lfloor (v - 35) / 2 \rfloor = 78600 \neq 11155111$ and rejects the transaction immediately.

---

## 16. Solidity ABI Encoding Mathematics for `Identeefi.sol` Tuples

Every `Identeefi.sol` function accepts and returns dynamic `string` and `ProductHistory[]` types. Unlike fixed-size `uint256` words, dynamic types follow a **Head-Tail Offset Encoding** inside the 32-byte word-aligned EVM ABI:

### 16.1 Encoding `registerProduct` Calldata

Given 8 parameters $(p_0, \dots, p_6 \text{ of type string}, \; p_7 \text{ of type uint256})$:

1. **4-byte Function Selector**:
   $$\text{sel} = \text{Keccak-256}(\text{"registerProduct(string,string,string,string,string,string,string,uint256)"})_{[0..3]} = \text{0x940eab5a}$$
2. **Head Section** ($8 \times 32 = 256\text{ bytes}$):
   - Words $0 \dots 6$ hold byte offsets $\Delta_j$ (relative to the start of parameters, not selector) pointing to the tail location of string $p_j$. Since there are 8 head slots, $\Delta_0 = 8 \times 32 = 256 = \text{0x100}$.
   - Word $7$ holds the 256-bit big-endian integer `_expire_timestamp` inline.
3. **Tail Section**:
   Each string $p_j$ of UTF-8 byte length $\ell_j = |p_j|$ occupies:
   $$\text{size}(p_j) = 32 + 32 \cdot \left\lceil \frac{\ell_j}{32} \right\rceil \text{ bytes}$$
   consisting of 1 length word ($\ell_j$) followed by right-zero-padded UTF-8 bytes.

   Total calldata length:
   $$L_{\text{calldata}} = 4 + 256 + \sum_{j=0}^{6} \left(32 + 32 \cdot \left\lceil \frac{|p_j|}{32} \right\rceil\right)$$

### 16.2 Decoding `getProduct` Return Tuple

When `Product.jsx` calls `getProduct(serialNumber)`, the EVM returns 6 words in the head:
- 5 dynamic string offsets (`serialNumber`, `name`, `brand`, `description`, `image`), and
- 1 offset pointing to the dynamic array `ProductHistory[]`, which itself begins with array length $N = \text{historySize}$, followed by $N$ element offsets, each pointing to a 6-field `ProductHistory` tuple (`id`, `actor`, `location`, `initialize_timestamp`, `expire_timestamp`, `isSold`).

---

## 17. EVM Gas Cost Mathematical Model for `Identeefi.sol`

Transaction fees in EVM networks follow a deterministic cost equation observable in `useTransactionCost.ts` (baseline `21000 * gasPrice`) and `AddProduct.jsx` / `UpdateProductDetails.jsx`:

$$G_{\text{total}} = G_{\text{intrinsic}} + G_{\text{execution}} + G_{\text{storage}} + G_{\text{logs}}$$

1. **Intrinsic Base & Calldata Cost**:
   $$G_{\text{intrinsic}} = 21{,}000 + 4 \cdot n_{\text{zero}} + 16 \cdot n_{\text{nonzero}}$$
   where $n_{\text{zero}}$ and $n_{\text{nonzero}}$ are the counts of `0x00` and non-zero bytes in ABI-encoded calldata.
2. **Contract Storage Allocation (`SSTORE`)**:
   In `registerProduct`, writing a new `Product` struct plus `ProductHistory[1]` touches cold storage slots (20,000 gas per zero-to-nonzero slot write, plus 2,100 gas cold `SLOAD` / `SSTORE` access surcharge per EIP-2929):
   $$G_{\text{storage}} \approx \sum_{s \in \text{new\_slots}} 22{,}100 + \sum_{s \in \text{warm\_updates}} 5{,}000$$
   For a typical item (`name`, `brand`, `serialNumber`, `description`, `image` $<32$ bytes each = 1 slot each, plus 1 slot for `historySize`, plus ~6 slots for `ProductHistory[1]`), storing a single product uses roughly $12\text{–}18$ storage slots ($\approx 250{,}000\text{–}400{,}000$ gas depending on address/description length).
3. **Event Logging Cost (`LOG1`)**:
   `Identeefi.sol` emits `ProductRegistered` and `ProductHistoryAdded` as non-indexed `LOG1` events (1 topic = `topic0` event signature hash):
   $$G_{\text{LOG1}} = 375 + 375 \cdot 1 + 8 \cdot |\text{ABI\_event\_data}|$$
4. **Total Fiat/Token Cost**:
   $$\text{Fee}_{\text{VG/ETH}} = G_{\text{total}} \times \big(\text{baseFee} + \text{priorityFee}\big) \times 10^{-18}$$
   Notice in `user-manual.pdf` (Page 8 & Page 12), actual observed MetaMask testnet fees for `registerProduct` and `addProductHistory` were `0.00047185 SepoliaETH` and `0.00027044 SepoliaETH` respectively—matching this exact analytical ratio where `registerProduct` writes both `Product` and `ProductHistory[1]` while `addProductHistory` appends only one `ProductHistory` struct!

---

## 18. Comparative Cryptographic Trade-Off Analysis

To crystallize why AuthentiScan / Identeefi uses **Keccak-256 + ECDSA + IPFS SHA-256 + bcrypt + QR Reed-Solomon** instead of symmetric/asymmetric encryption or zero-knowledge proofs for product records, consider the matrix below:

| Cryptographic Paradigm | Confidentiality | Public Verifiability Without Shared Keys | Smart Contract Comparison (`>` / `==`) | Client Key Mgmt Burden | Suitability for Anti-Counterfeit Provenance |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Symmetric Encryption (AES-256-GCM)** | High | **Impossible** (every verifier needs $K$) | **Impossible** on-chain | Severe (key leakage breaks all SKUs) | **Poor** |
| **Asymmetric Encryption (RSA-OAEP / ECIES)** | High (to holder of $sk$) | **Impossible** (only $sk$ holder can read) | **Impossible** on-chain | Severe (per-consumer key provisioning) | **Poor** |
| **Zero-Knowledge Proofs (zk-SNARKs)** | High (selective disclosure) | Yes (verifier checks proof $\pi$) | Verifiable via pairing precompiles | High (prover circuit + witness setup) | Niche (only when supply-chain actors must hide commercial volumes) |
| **Digital Signatures + Cryptographic Hashes (AuthentiScan / Identeefi)** | Public provenance (private $d$, hashed login pwd) | **Universal** (any browser/RPC verifies) | **Native & Fast** (`block.timestamp > expire`, `isSold`) | Minimal (only supply-chain writers need wallets) | **Optimal** |

This mathematical alignment—using **hiding primitives** (`bcrypt`, `secp256k1` private keys) strictly for credentials and signing authority while using **publicly verifiable integrity primitives** (`Keccak-256`, `ECDSA` signatures, `SHA-256` IPFS CIDs, `MPT` roots, and `Reed-Solomon` QR coding) for supply-chain facts—is the exact reason the architecture achieves trustless counterfeit detection without encryption/decryption bottlenecks.

---

## 19. Worked Mathematical Trace: From Serial `"c54321"` to EVM Storage & QR Payload

To make every equation concrete, consider the real sample product from `identeefi-postgres-database/product.csv` (line 5) and `user-manual.pdf` (Page 2 & Page 12):
- `name`: `"Mini Flap Bag"`
- `brand`: `"Chanel"`
- `serialNumber`: `"c54321"`
- `CONTRACT_ADDRESS`: `0x0C778A1762BEb8878947E56966E56EC8F476ebAc`

### 19.1 QR Code String & Byte Payload
$$P = \text{"0x0C778A1762BEb8878947E56966E56EC8F476ebAc,c54321"}$$
Total ASCII length: $42 + 1 + 6 = 49\text{ bytes}$. In QR Version 3 or 4 with Error Correction Level L, Reed-Solomon adds parity codewords over $GF(2^8)$ modulo $x^8 + x^4 + x^3 + x^2 + 1$.

### 19.2 Calldata & Function Selector Construction (`getProduct("c54321")`)
1. Function signature: `"getProduct(string)"`
2. 4-byte selector: `0x68111cce`
3. Dynamic offset word: `0x0000000000000000000000000000000000000000000000000000000000000020` (32 bytes)
4. String length word: `0x0000000000000000000000000000000000000000000000000000000000000006` (6 bytes)
5. UTF-8 padded data (`"c54321"` = `0x633534333231`): `0x6335343332310000000000000000000000000000000000000000000000000000`
Total `eth_call` payload: $4 + 32 + 32 + 32 = 100\text{ bytes}$.

### 19.3 Deterministic EVM Storage Slot Derivation
- UTF-8 bytes of `"c54321"`: `0x633534333231`
- Mapping base slot $p = 1$ (32-byte big-endian): `0x0000...0001`
- Base slot of `products["c54321"]`:
  $$B = \text{Keccak-256}(\text{0x633534333231} \parallel \text{0x00}\dots\text{01})$$
- Because `"Mini Flap Bag"` (13 bytes), `"c54321"` (6 bytes), and `"Chanel"` (6 bytes) are all $< 32$ bytes, Solidity packs each short string inline inside slots $B+0$, $B+1$, and $B+3$ (with least-significant byte storing $2 \cdot \text{len}$), while `historySize` (say `3` checkpoints: Manu Group $\rightarrow$ CK Supplier $\rightarrow$ RE retailer) resides at $B+6$.
- Each `ProductHistory` record $i \in \{1, 2, 3\}$ resides at:
  $$H_i = \text{Keccak-256}\big(\text{uint256}(i) \parallel (B + 5)\big)$$

---

## 20. Cryptographic Hardening Checklist for Production Deployment

| Target Component | Current Behavior Observed in Code | Cryptographic / Architectural Upgrade |
| :--- | :--- | :--- |
| **`Identeefi.sol` Write Access** | `registerProduct` and `addProductHistory` have no signer/role check (`public`). | Integrate `CounterField`'s `ECDSA.recover` EIP-712 verification or `mapping(address => Role)` RBAC (`onlyManufacturer`, `onlySupplyChainActor`). |
| **`Identeefi.sol` Duplicate Prevention** | Checked off-chain via `GET /product/serialNumber` in `AddProduct.jsx`. | Add `if (bytes(products[_serialNumber].serialNumber).length != 0) revert ProductAlreadyExists();` inside `registerProduct`. |
| **`postgres.js` `/auth` Comparison** | Line 111 `data.rows[0].password` is commented out; line 112 re-hashes incoming `password`. | Uncomment `data.rows[0].password`, widen `auth.password` to `varchar(100)` in `create_table.txt`, and store bcrypt hashes in seed scripts. |
| **`postgres.js` SQL Injection Defense** | Lines 107 & 159 interpolate `${username}` directly into SQL strings. | Replace with parameterized queries `$1` (`client.query('SELECT * FROM auth WHERE username = $1', [username])`). |
| **API Credentials in Frontend** | Pinata keys and Google Geocode API key are hardcoded in `AddProduct.jsx` / `UpdateProductDetails.jsx`. | Move Pinata JWT/keys to backend proxy endpoints and restrict Google Geocode keys by HTTP referrer or backend proxy. |
| **Consumer `getProduct` RPC** | Requires MetaMask connection (`AuthenticProduct.jsx`) for a read-only `view` call. | Instantiate read-only `new ethers.providers.JsonRpcProvider('https://rpc-vanguard.vanarchain.com')` so consumers verify without a wallet. |
