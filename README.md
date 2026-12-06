# Verifiable Credential Registry (Decentralized Certificate dApp)

A full-stack decentralized application (dApp) built on **Ethereum Sepolia** that allows authorized institutions to issue tamper-proof academic/course certificates and enables anyone to publicly verify credential authenticity on-chain.

## Live Deployment & Contract Info
* **Network:** Ethereum Sepolia Testnet (`Chain ID: 11155111`)
* **Smart Contract Address:** `0xdb54ADE496851C3CfA1C1C470Fc704414212992d`
* **Live Frontend URL:** *(Add your Vercel URL here after Step 4C)*

## 3-Layer System Architecture
1. **Layer 1 — Frontend (Next.js + Tailwind CSS + TypeScript):** Web interface for wallet connection, local cryptographic file hashing, certificate issuance, and public verification.
2. **Layer 2 — Web3 Bridge & Storage (Ethers.js v6 + IPFS):** Connects the browser to MetaMask, queries on-chain events (`CertificateIssued`), and maps off-chain document files via IPFS Content Identifiers (CIDs).
3. **Layer 3 — Smart Contract Protocol (Solidity + OpenZeppelin `AccessControl`):** Stores SHA-256/Keccak256 document hashes, IPFS CIDs, issuer permissions (`ISSUER_ROLE`), timestamps, and revocation status on Ethereum Sepolia.

## Monorepo Structure
```text
├── contracts/   # Hardhat 3, Solidity smart contract, automated Mocha/Ethers tests & Sepolia deploy script
├── frontend/    # Next.js App Router, Tailwind CSS & Ethers.js v6 dApp UI
└── README.md    # Architecture overview & setup instructions
```

## Local Setup & Testing

### 1. Smart Contracts & Automated Tests
```bash
cd contracts
npm install
npx hardhat compile
npx hardhat test
```

### 2. Frontend Web Application
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:3000` in a browser with MetaMask connected to the **Sepolia Test Network**.
