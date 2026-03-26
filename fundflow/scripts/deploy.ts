import { network } from "hardhat";
import { writeFileSync } from "fs";
import { join } from "path";

async function main(): Promise<void> {
  const connection = await network.connect();
  console.log("network.connect result:", Object.keys(connection));
  const { ethers } = connection;
  console.log("ethers available:", !!ethers);
  const [deployer] = await ethers.getSigners();
  const treasuryAddressCandidate = process.env.TREASURY_ADDRESS?.trim();
  const treasuryAddress =
    treasuryAddressCandidate && ethers.isAddress(treasuryAddressCandidate)
      ? treasuryAddressCandidate
      : deployer.address;
  const feeBasisPointsRaw = process.env.FEE_BASIS_POINTS?.trim() || "500";
  const feeBasisPoints = BigInt(feeBasisPointsRaw.match(/\d+/)?.[0] || "500");

  if (!ethers.isAddress(treasuryAddress)) {
    throw new Error(`Invalid TREASURY_ADDRESS: ${treasuryAddress}`);
  }

  if (feeBasisPoints > 1000n) {
    throw new Error("FEE_BASIS_POINTS cannot exceed 1000");
  }

  const FundFlow = await ethers.getContractFactory("FundFlow");
  const fundFlow = await FundFlow.deploy(treasuryAddress, feeBasisPoints);
  await fundFlow.waitForDeployment();

  const deployedAddress = await fundFlow.getAddress();
  const deploymentFile = join(process.cwd(), "deployment.txt");
  const verifyCommand = `npx hardhat verify --network ${network.name} ${deployedAddress} "${treasuryAddress}" "${feeBasisPoints.toString()}"`;

  writeFileSync(
    deploymentFile,
    [
      `Network: ${network.name}`,
      `FundFlow: ${deployedAddress}`,
      `Treasury: ${treasuryAddress}`,
      `Fee Basis Points: ${feeBasisPoints.toString()}`,
    ].join("\n"),
    "utf8"
  );

  console.log(`FundFlow deployed to: ${deployedAddress}`);
  console.log(`Deployment details written to: ${deploymentFile}`);
  // Run `npx hardhat verify` command shown below
  console.log("Verify with:");
  console.log(verifyCommand);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
