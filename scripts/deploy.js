const { ethers, artifacts } = require("hardhat");
const path = require("path");
const fs = require("fs");

async function main() {
  console.log("──────────────────────────────────────────────");
  console.log("  LandRegistry — Deployment Script");
  console.log("──────────────────────────────────────────────");

  // 1. Get deployer account info
  const [deployer] = await ethers.getSigners();
  const deployerAddress = await deployer.getAddress();
  const balance = await ethers.provider.getBalance(deployerAddress);

  console.log(`Deployer:  ${deployerAddress}`);
  console.log(`Balance:   ${ethers.formatEther(balance)} ETH`);
  console.log("");

  // 2. Deploy the contract
  console.log("Deploying LandRegistry...");
  const LandRegistry = await ethers.getContractFactory("LandRegistry");
  const landRegistry = await LandRegistry.deploy();
  await landRegistry.waitForDeployment();

  const contractAddress = landRegistry.target;
  const tx = landRegistry.deploymentTransaction();

  console.log(`✅ LandRegistry deployed to: ${contractAddress}`);
  if (tx) {
    console.log(`   Transaction hash:        ${tx.hash}`);
  }
  console.log("");

  // 3. Export address + ABI to client/src/contractInfo.json
  const contractName = "LandRegistry";
  const artifact = artifacts.readArtifactSync(contractName);

  const contractInfo = {
    address: contractAddress,
    abi: artifact.abi,
  };

  const outputDir = path.join(__dirname, "..", "client", "src");
  const outputPath = path.join(outputDir, "contractInfo.json");

  // Ensure directory exists
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  fs.writeFileSync(outputPath, JSON.stringify(contractInfo, null, 2));

  console.log(`📦 Contract info exported to: ${path.relative(path.join(__dirname, ".."), outputPath)}`);
  console.log("   Contains: address + ABI");
  console.log("   Import in React:  import contractInfo from './contractInfo.json'");
  console.log("──────────────────────────────────────────────");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Deployment failed:", error);
    process.exitCode = 1;
  });
