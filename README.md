# Land Registry DApp

A blockchain-based land registry application built with Solidity smart contracts and a React frontend.

## Tech Stack

- **Smart Contracts**: Solidity 0.8.27
- **Development Framework**: Hardhat + @nomicfoundation/hardhat-toolbox
- **Frontend**: React 18 + Vite
- **Blockchain Interaction**: ethers.js v6
- **Wallet**: MetaMask

## Project Structure

```
├── contracts/          # Solidity smart contracts (.sol)
├── scripts/            # Hardhat deployment scripts
├── test/               # Contract tests (Hardhat + Chai)
├── client/             # React frontend (Vite)
│   ├── public/
│   ├── src/
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── hardhat.config.js
└── package.json
```

## Getting Started

### Prerequisites

- Node.js >= 18
- npm or yarn
- MetaMask browser extension

### Install Dependencies

```bash
# Root (Hardhat + Solidity tooling)
npm install

# Client (React + ethers.js)
cd client
npm install
```

### Development

```bash
# Start a local Hardhat node
npm run node

# Compile contracts
npm run compile

# Run tests
npm run test

# Deploy to local network
npm run deploy

# Start the React dev server
npm run client
```

### Testnet Deployment

1. Copy `.env.example` to `.env` and fill in your RPC URL and private key.
2. Uncomment the Sepolia network config in `hardhat.config.js`.
3. Run: `npm run deploy:sepolia`

## License

MIT
