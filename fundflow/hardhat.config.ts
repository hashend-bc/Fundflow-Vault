import { defineConfig } from "hardhat/config";
import hardhatEthers from "@nomicfoundation/hardhat-ethers";
import dotenv from "dotenv";

dotenv.config();

const privateKey = process.env.PRIVATE_KEY;
const sepoliaRpcUrl = process.env.SEPOLIA_RPC_URL;
const etherscanApiKey = process.env.ETHERSCAN_API_KEY ?? "";

if (!privateKey || !privateKey.startsWith("0x") || privateKey.length !== 66) {
  throw new Error("Set PRIVATE_KEY=0x... (66 chars) in your .env");
}
if (!sepoliaRpcUrl || !sepoliaRpcUrl.startsWith("http")) {
  throw new Error("Set SEPOLIA_RPC_URL=https://... in your .env");
}

export default defineConfig({
  plugins: [hardhatEthers],
  solidity: {
    version: "0.8.20",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
    },
  },

  networks: {
    hardhat: {
      type: "edr-simulated",
    },
    sepolia: {
      type: "http",
      url: sepoliaRpcUrl,
      accounts: [privateKey],
    },
  },

  etherscan: {
    apiKey: etherscanApiKey,
  },

  paths: {
    sources: "./contracts",
    tests: "./test",
    cache: "./cache",
    artifacts: "./artifacts",
  },
});