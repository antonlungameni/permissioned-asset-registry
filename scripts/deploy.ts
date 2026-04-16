import hre from "hardhat";

async function main() {
  const connection = await hre.network.connect("sepolia");
  const { ethers } = connection;

  const [deployer] = await ethers.getSigners();
  console.log("Deployer:", deployer.address);

  // -------------------------------------------------------------------------
  // Deploy
  // -------------------------------------------------------------------------

  console.log("\nDeploying PermissionedAssetRegistry...");

  const registry = await ethers.deployContract("PermissionedAssetRegistry");
  const contractAddress = await registry.getAddress();

  console.log("PermissionedAssetRegistry deployed to:", contractAddress);
  console.log(`Etherscan: https://sepolia.etherscan.io/address/${contractAddress}`);

  // -------------------------------------------------------------------------
  // Wait for confirmations so Etherscan indexes the source before verifying
  // -------------------------------------------------------------------------

  console.log("\nWaiting for 5 block confirmations...");
  await registry.deploymentTransaction()?.wait(5);
  console.log("Confirmed.");

  // -------------------------------------------------------------------------
  // Verify on Etherscan
  // -------------------------------------------------------------------------

  console.log("\nSubmitting verification to Etherscan...");
  try {
    await hre.run(
      { scope: "verify", task: "etherscan" },
      {
        address: contractAddress,
        constructorArgs: [],
      },
    );
    console.log(
      `Verified: https://sepolia.etherscan.io/address/${contractAddress}#code`,
    );
  } catch (err: unknown) {
    if (
      err instanceof Error &&
      err.message.toLowerCase().includes("already verified")
    ) {
      console.log("Contract is already verified — nothing to do.");
    } else {
      console.error("Verification failed:", err);
      console.log(
        "Retry manually with:\n",
        `  npx hardhat verify --network sepolia ${contractAddress}`,
      );
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
