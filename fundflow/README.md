# FundFlow

A decentralized fee-splitting ETH vault with a Hardhat smart contract workspace and a React + Vite frontend.

## Setup Guide

### 1) Install dependencies
```bash
npm install
```

### 2) Compile contracts
```bash
npm run compile
```

### 3) Run tests
```bash
npm run test
```

### 4) Deploy to Sepolia
Copy the example env file and fill in your values:
```bash
cp .env.example .env
npm run deploy:sepolia
```

### 5) Verify the contract
Use the command printed by the deploy script, or run:
```bash
npx hardhat verify --network sepolia <DEPLOYED_CONTRACT_ADDRESS> "<TREASURY_ADDRESS>" "<FEE_BASIS_POINTS>"
```

### 6) Run the frontend dev server
Create a frontend env file with your deployed contract address:
```bash
printf 'VITE_FUND_FLOW_ADDRESS=<DEPLOYED_CONTRACT_ADDRESS>\n' > frontend/.env
npm run frontend:dev
```

### 7) Build the frontend for production
```bash
npm run frontend:build
```
