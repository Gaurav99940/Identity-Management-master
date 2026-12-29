# AegisID &bull; Decentralized Identity & KYC Management Platform

An enterprise-grade, responsive, and decentralized Identity Management & Zero-Knowledge KYC Platform built on the Ethereum blockchain.

---

## 🌟 Key Features

### 👤 Citizen / Identity Owner Portal
1. **Register Identity / Wallet**:
   - Bind an Ethereum wallet address (`0x...`) with verified citizen profile details (Full Name, Official Email, 10-digit Mobile/ID).
2. **Add Driving Licence (Cryptographic Proof)**:
   - Store Driving Licence credentials (`DL_No`, `DL_Name`, `DL_DOB`, `DL_Address`).
   - Integrated digital document upload with automatic **SHA-256 cryptographic hash** computation.
3. **Selective Authorization & Access Control**:
   - View all incoming KYC requests from financial institutions, universities, and government bodies.
   - Granular permission matrix: toggle exactly which attributes (DL Number, Name, DOB, Document Proof, Address) to share.
   - Authorize partially, fully approve, or reject access.

### 🏛️ Verifying Institution Portal
1. **Dispatched KYC Requests**:
   - Specify target citizen's wallet address and select required credential attributes via interactive switches.
2. **Real-Time Verification Tracker**:
   - Monitor authorization states on the smart contract (`Waiting Approval`, `Partially Approved`, `Approved`, `Rejected`).
3. **Decrypted Credential Inspector**:
   - Once approved, inspect verified attributes marked with cryptographic checkmarks.
   - Restricted or denied attributes remain strictly encrypted and inaccessible.
   - One-click modal to inspect verified document copies and hashes.

### ⚡ Hybrid Local & Web3 Execution
- **Runs 100% locally out-of-the-box**: Comes with an embedded simulated blockchain and state engine, pre-loaded with realistic demo scenarios.
- **MetaMask Ready**: Seamlessly switch between the local node and your MetaMask wallet with 1 click.
- **Zero External Dependencies**: Eliminates broken third-party IPFS services in favor of an internal cryptographic hashing and storage pipeline.

---

## 🚀 Quick Start (Run Locally)

### 1. Start the Application
In your terminal, run:
```bash
npm start
# or
node app.js
```

### 2. Open in Browser
Navigate to:
```
http://localhost:3000
```

---

## 🧪 Demo Test Profiles

The platform provides pre-configured profiles for instant testing:

| Role | Wallet Address | Name / Details |
|------|----------------|----------------|
| **Citizen (User)** | `0x71C8395641A32D2833F421D80C9C00287Ce54F79` | Vikramaditya Sharma (DL: `DL-0420110023456`) |
| **Institution (Bank)** | `0x92BA2409b30C86b4C1455589E1045239eF14C907` | State Bank of India (KYC Dept) |

> 💡 **Tip**: Click the **"Demo Data"** button in the top navigation bar at any time to reload the sample scenario.

---

## 🛠️ Tech Stack & Architecture

- **Backend**: Node.js, Express.js, Multer, Crypto, Body-Parser
- **Frontend**: EJS Templates, Bootstrap 5.3.3, FontAwesome 6, SweetAlert2
- **Blockchain**: Solidity (`IdentityManagement.sol`), Web3.js, Ethers.js
- **Styling**: `app-theme.css` with responsive glassmorphic cards, modern badges, and accessible typography.
