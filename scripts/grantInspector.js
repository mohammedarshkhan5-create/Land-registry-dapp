const { ethers } = require("hardhat");
const path = require("path");
const fs = require("fs");

async function main() {
  console.log("──────────────────────────────────────────────");
  console.log("  LandRegistry — Grant INSPECTOR_ROLE");
  console.log("──────────────────────────────────────────────");

  const [admin, account1] = await ethers.getSigners();
  
  // Accept target address from env or default to account1 (Hardhat Account #1)
  const targetAddress = process.env.INSPECTOR_ADDRESS || account1.address;

  // Read contract address from client/src/contractInfo.json
  const infoPath = path.join(__dirname, "..", "client", "src", "contractInfo.json");
  if (!fs.existsSync(infoPath)) {
    throw new Error("contractInfo.json not found. Deploy the contract first.");
  }
  
  const contractInfo = JSON.parse(fs.readFileSync(infoPath, "utf8"));
  const contractAddress = contractInfo.address;
  
  console.log(`Contract: ${contractAddress}`);
  console.log(`Target:   ${targetAddress}`);
  console.log("");

  const LandRegistry = await ethers.getContractFactory("LandRegistry");
  const landRegistry = LandRegistry.attach(contractAddress);

  const INSPECTOR_ROLE = ethers.id("INSPECTOR_ROLE");

  console.log("Checking if target already has role...");
  const hasRole = await landRegistry.hasRole(INSPECTOR_ROLE, targetAddress);
  
  if (hasRole) {
    console.log(`✅ Address ${targetAddress} already has INSPECTOR_ROLE.`);
  } else {
    console.log(`Granting INSPECTOR_ROLE...`);
    const tx = await landRegistry.grantRole(INSPECTOR_ROLE, targetAddress);
    await tx.wait();
    console.log(`✅ Granted INSPECTOR_ROLE to ${targetAddress}`);
    console.log(`   Transaction hash: ${tx.hash}`);
  }

  console.log("──────────────────────────────────────────────");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Failed:", error);
    process.exitCode = 1;
  });
