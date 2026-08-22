const { ethers } = require("hardhat");
const path = require("path");
const fs = require("fs");

async function main() {
  console.log("──────────────────────────────────────────────");
  console.log("  LandRegistry — Seed Demo Data");
  console.log("──────────────────────────────────────────────");

  // Read contract address
  const infoPath = path.join(__dirname, "..", "client", "src", "contractInfo.json");
  if (!fs.existsSync(infoPath)) {
    throw new Error("contractInfo.json not found. Deploy the contract first.");
  }
  const contractInfo = JSON.parse(fs.readFileSync(infoPath, "utf8"));
  const contractAddress = contractInfo.address;

  // Get signers
  const signers = await ethers.getSigners();
  const admin = signers[0]; // deployer
  const inspector = signers[1];
  const owners = [signers[2], signers[3], signers[4]];

  const LandRegistry = await ethers.getContractFactory("LandRegistry");
  const landRegistry = LandRegistry.attach(contractAddress);

  // 1. Ensure inspector has role
  const INSPECTOR_ROLE = ethers.id("INSPECTOR_ROLE");
  const hasRole = await landRegistry.hasRole(INSPECTOR_ROLE, inspector.address);
  if (!hasRole) {
    console.log(`Granting INSPECTOR_ROLE to ${inspector.address}...`);
    const tx = await landRegistry.connect(admin).grantRole(INSPECTOR_ROLE, inspector.address);
    await tx.wait();
  }

  // Define realistic dummy data
  const landsToRegister = [
    { location: "123 Blockchain Ave, Crypto City", area: 500, ipfsHash: "QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG", owner: owners[0] },
    { location: "456 Satoshi Blvd, Blockville", area: 1200, ipfsHash: "QmZ4tNd5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdA", owner: owners[1] },
    { location: "789 Ether Lane, Smart Town", area: 850, ipfsHash: "QmAbCdEf5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdB", owner: owners[2] },
    { location: "321 Validator Way, Node District", area: 2000, ipfsHash: "QmXyZ1235CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdC", owner: owners[0] },
    { location: "654 Consensus Circle, Proof City", area: 300, ipfsHash: "QmQwErTy5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdD", owner: owners[1] },
    { location: "987 Genesis Block, Hash Ridge", area: 4500, ipfsHash: "QmPoIuYt5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdE", owner: owners[2] }
  ];

  console.log("\n[1/3] Registering 6 lands...");
  const registeredIds = [];
  
  // Track total lands before we started in case we run this multiple times
  const initialTotal = await landRegistry.totalLands();
  let currentId = Number(initialTotal) + 1;

  for (let i = 0; i < landsToRegister.length; i++) {
    const { location, area, ipfsHash, owner } = landsToRegister[i];
    console.log(`  Registering land for ${owner.address.substring(0, 8)}... (${location})`);
    const tx = await landRegistry.connect(owner).registerLand(location, area, ipfsHash);
    await tx.wait();
    
    registeredIds.push(currentId);
    console.log(`    ✅ Registered with ID: ${currentId}`);
    currentId++;
  }

  // 2. Verify 3 of them
  console.log("\n[2/3] Verifying 3 lands...");
  const landsToVerify = [registeredIds[0], registeredIds[1], registeredIds[3]];
  for (const landId of landsToVerify) {
    console.log(`  Verifying land ID ${landId} as Inspector...`);
    const tx = await landRegistry.connect(inspector).verifyLand(landId);
    await tx.wait();
    console.log(`    ✅ Land ${landId} verified.`);
  }

  // 3. Freeze 1 of them
  console.log("\n[3/3] Freezing 1 land...");
  const landToFreeze = registeredIds[2]; 
  console.log(`  Freezing land ID ${landToFreeze} as Admin...`);
  const tx = await landRegistry.connect(admin).disputeLand(landToFreeze, "Pending legal dispute over property boundaries.");
  await tx.wait();
  console.log(`    ❄️ Land ${landToFreeze} frozen.`);

  console.log("\n──────────────────────────────────────────────");
  console.log("  ✅ Seeding Complete!");
  console.log("──────────────────────────────────────────────");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Failed:", error);
    process.exitCode = 1;
  });
