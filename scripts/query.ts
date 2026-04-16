import hre from "hardhat";

// UPDATE THIS to your current deployed contract address
const CONTRACT_ADDRESS = "0xbc74a7544C33152aaEAD91F65c6E63cd6Cb94131";

const { ethers } = await hre.network.connect("sepolia");
const [owner] = await ethers.getSigners();

const registry = await ethers.getContractAt(
  "PermissionedAssetRegistry",
  CONTRACT_ADDRESS,
);

console.log("Calling as:    ", owner.address);
console.log("Contract owner:", await registry.owner());
console.log("Asset count:   ", (await registry.getAssetCount()).toString());

const ids = await registry.getAllAssetIds();
console.log("Asset IDs:     ", ids);

for (const assetId of ids) {
  const asset = await registry.getAssetFull(assetId);
  console.log("\nFull asset record:");
  console.log("  assetId:      ", asset.assetId);
  console.log("  description:  ", asset.description);
  console.log("  valuationNAD: ", asset.valuationNAD.toString());
  console.log("  jurisdiction: ", asset.jurisdiction);
  console.log(
    "  registeredAt: ",
    new Date(Number(asset.registeredAt) * 1000).toISOString(),
  );
  console.log("  active:       ", asset.active);
}
