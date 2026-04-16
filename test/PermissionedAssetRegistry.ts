import hre from "hardhat";
import { expect } from "chai";
import { anyValue } from "@nomicfoundation/hardhat-ethers-chai-matchers/withArgs";
import { id as keccakId, ZeroAddress } from "ethers";

// ---------------------------------------------------------------------------
// Shared test constants
// ---------------------------------------------------------------------------

// Deterministic bytes32 IDs derived from human-readable labels
const ASSET_ID_A  = keccakId("ASSET_WINDHOEK_001");
const ASSET_ID_B  = keccakId("ASSET_WINDHOEK_002");
const VALUATION   = 5_000_000n;   // 5 000 000 NAD (smallest unit)
const DESCRIPTION = "Prime commercial property, Windhoek CBD";
const JURISDICTION = "Namibia";

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe("PermissionedAssetRegistry", function () {

  // -------------------------------------------------------------------------
  // DEPLOYMENT
  // -------------------------------------------------------------------------

  describe("Deployment", function () {
    it("sets the deployer as owner", async function () {
      const { ethers } = await hre.network.connect();
      const [deployer] = await ethers.getSigners();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      expect(await registry.owner()).to.equal(deployer.address);
    });

    it("leaves pendingOwner as the zero address", async function () {
      const { ethers } = await hre.network.connect();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      expect(await registry.pendingOwner()).to.equal(ZeroAddress);
    });
  });

  // -------------------------------------------------------------------------
  // OWNERSHIP — two-step transfer
  // -------------------------------------------------------------------------

  describe("Ownership", function () {
    it("owner can initiate a transfer and pendingOwner is updated", async function () {
      const { ethers } = await hre.network.connect();
      const [, newOwner] = await ethers.getSigners();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      await registry.transferOwnership(newOwner.address);

      expect(await registry.pendingOwner()).to.equal(newOwner.address);
    });

    it("emits OwnershipTransferInitiated when a transfer is initiated", async function () {
      const { ethers } = await hre.network.connect();
      const [owner, newOwner] = await ethers.getSigners();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      await expect(registry.transferOwnership(newOwner.address))
        .to.emit(registry, "OwnershipTransferInitiated")
        .withArgs(owner.address, newOwner.address);
    });

    it("pendingOwner can accept and becomes the new owner", async function () {
      const { ethers } = await hre.network.connect();
      const [, newOwner] = await ethers.getSigners();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      await registry.transferOwnership(newOwner.address);
      await registry.connect(newOwner).acceptOwnership();

      expect(await registry.owner()).to.equal(newOwner.address);
      expect(await registry.pendingOwner()).to.equal(ZeroAddress);
    });

    it("emits OwnershipTransferred when the pending owner accepts", async function () {
      const { ethers } = await hre.network.connect();
      const [owner, newOwner] = await ethers.getSigners();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      await registry.transferOwnership(newOwner.address);

      await expect(registry.connect(newOwner).acceptOwnership())
        .to.emit(registry, "OwnershipTransferred")
        .withArgs(owner.address, newOwner.address);
    });

    it("non-owner cannot initiate a transfer — reverts with Unauthorized", async function () {
      const { ethers } = await hre.network.connect();
      const [, stranger, newOwner] = await ethers.getSigners();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      await expect(
        registry.connect(stranger).transferOwnership(newOwner.address)
      ).to.be.revertedWithCustomError(registry, "Unauthorized");
    });

    it("non-pending-owner cannot accept — reverts with Unauthorized", async function () {
      const { ethers } = await hre.network.connect();
      const [, newOwner, stranger] = await ethers.getSigners();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      await registry.transferOwnership(newOwner.address);

      await expect(
        registry.connect(stranger).acceptOwnership()
      ).to.be.revertedWithCustomError(registry, "Unauthorized");
    });

    it("transferOwnership to zero address reverts with ZeroAddress", async function () {
      const { ethers } = await hre.network.connect();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      await expect(
        registry.transferOwnership(ZeroAddress)
      ).to.be.revertedWithCustomError(registry, "ZeroAddress");
    });
  });

  // -------------------------------------------------------------------------
  // ASSET REGISTRATION
  // -------------------------------------------------------------------------

  describe("Asset Registration", function () {
    it("owner can register an asset", async function () {
      const { ethers } = await hre.network.connect();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      await expect(
        registry.registerAsset(ASSET_ID_A, DESCRIPTION, VALUATION, JURISDICTION)
      ).not.to.revert(ethers);
    });

    it("emits AssetRegistered with correct assetId, valuationNAD, and a timestamp", async function () {
      const { ethers } = await hre.network.connect();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      await expect(
        registry.registerAsset(ASSET_ID_A, DESCRIPTION, VALUATION, JURISDICTION)
      )
        .to.emit(registry, "AssetRegistered")
        .withArgs(ASSET_ID_A, VALUATION, anyValue);
    });

    it("non-owner cannot register an asset — reverts with Unauthorized", async function () {
      const { ethers } = await hre.network.connect();
      const [, stranger] = await ethers.getSigners();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      await expect(
        registry.connect(stranger).registerAsset(ASSET_ID_A, DESCRIPTION, VALUATION, JURISDICTION)
      ).to.be.revertedWithCustomError(registry, "Unauthorized");
    });

    it("registering the same assetId twice reverts with AssetAlreadyExists", async function () {
      const { ethers } = await hre.network.connect();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      await registry.registerAsset(ASSET_ID_A, DESCRIPTION, VALUATION, JURISDICTION);

      await expect(
        registry.registerAsset(ASSET_ID_A, DESCRIPTION, VALUATION, JURISDICTION)
      ).to.be.revertedWithCustomError(registry, "AssetAlreadyExists");
    });

    it("owner can deactivate a registered asset", async function () {
      const { ethers } = await hre.network.connect();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      await registry.registerAsset(ASSET_ID_A, DESCRIPTION, VALUATION, JURISDICTION);
      await registry.deactivateAsset(ASSET_ID_A);

      const [, active] = await registry.getAssetPublic(ASSET_ID_A);
      expect(active).to.be.false;
    });

    it("emits AssetDeactivated with the correct assetId", async function () {
      const { ethers } = await hre.network.connect();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      await registry.registerAsset(ASSET_ID_A, DESCRIPTION, VALUATION, JURISDICTION);

      await expect(registry.deactivateAsset(ASSET_ID_A))
        .to.emit(registry, "AssetDeactivated")
        .withArgs(ASSET_ID_A);
    });

    it("deactivating a non-existent asset reverts with AssetNotFound", async function () {
      const { ethers } = await hre.network.connect();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      await expect(
        registry.deactivateAsset(ASSET_ID_A)
      ).to.be.revertedWithCustomError(registry, "AssetNotFound");
    });

    it("non-owner cannot deactivate an asset — reverts with Unauthorized", async function () {
      const { ethers } = await hre.network.connect();
      const [, stranger] = await ethers.getSigners();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      await registry.registerAsset(ASSET_ID_A, DESCRIPTION, VALUATION, JURISDICTION);

      await expect(
        registry.connect(stranger).deactivateAsset(ASSET_ID_A)
      ).to.be.revertedWithCustomError(registry, "Unauthorized");
    });
  });

  // -------------------------------------------------------------------------
  // WHITELIST MANAGEMENT
  // -------------------------------------------------------------------------

  describe("Whitelist Management", function () {
    it("owner can whitelist an address", async function () {
      const { ethers } = await hre.network.connect();
      const [, institution] = await ethers.getSigners();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      await registry.addToWhitelist(institution.address);

      expect(await registry.isWhitelisted(institution.address)).to.be.true;
    });

    it("emits InstitutionWhitelisted with the correct address", async function () {
      const { ethers } = await hre.network.connect();
      const [, institution] = await ethers.getSigners();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      await expect(registry.addToWhitelist(institution.address))
        .to.emit(registry, "InstitutionWhitelisted")
        .withArgs(institution.address);
    });

    it("owner can remove a whitelisted address", async function () {
      const { ethers } = await hre.network.connect();
      const [, institution] = await ethers.getSigners();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      await registry.addToWhitelist(institution.address);
      await registry.removeFromWhitelist(institution.address);

      expect(await registry.isWhitelisted(institution.address)).to.be.false;
    });

    it("emits InstitutionRemoved with the correct address", async function () {
      const { ethers } = await hre.network.connect();
      const [, institution] = await ethers.getSigners();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      await registry.addToWhitelist(institution.address);

      await expect(registry.removeFromWhitelist(institution.address))
        .to.emit(registry, "InstitutionRemoved")
        .withArgs(institution.address);
    });

    it("cannot whitelist the zero address — reverts with ZeroAddress", async function () {
      const { ethers } = await hre.network.connect();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      await expect(
        registry.addToWhitelist(ZeroAddress)
      ).to.be.revertedWithCustomError(registry, "ZeroAddress");
    });

    it("cannot whitelist an already-whitelisted address — reverts with AlreadyWhitelisted", async function () {
      const { ethers } = await hre.network.connect();
      const [, institution] = await ethers.getSigners();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      await registry.addToWhitelist(institution.address);

      await expect(
        registry.addToWhitelist(institution.address)
      ).to.be.revertedWithCustomError(registry, "AlreadyWhitelisted");
    });

    it("cannot remove an address that is not whitelisted — reverts with NotWhitelisted", async function () {
      const { ethers } = await hre.network.connect();
      const [, stranger] = await ethers.getSigners();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      await expect(
        registry.removeFromWhitelist(stranger.address)
      ).to.be.revertedWithCustomError(registry, "NotWhitelisted");
    });

    it("non-owner cannot whitelist an address — reverts with Unauthorized", async function () {
      const { ethers } = await hre.network.connect();
      const [, institution, stranger] = await ethers.getSigners();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      await expect(
        registry.connect(stranger).addToWhitelist(institution.address)
      ).to.be.revertedWithCustomError(registry, "Unauthorized");
    });

    it("non-owner cannot remove a whitelisted address — reverts with Unauthorized", async function () {
      const { ethers } = await hre.network.connect();
      const [, institution, stranger] = await ethers.getSigners();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      await registry.addToWhitelist(institution.address);

      await expect(
        registry.connect(stranger).removeFromWhitelist(institution.address)
      ).to.be.revertedWithCustomError(registry, "Unauthorized");
    });

    it("isWhitelisted returns false for an address that was never added", async function () {
      const { ethers } = await hre.network.connect();
      const [, stranger] = await ethers.getSigners();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      expect(await registry.isWhitelisted(stranger.address)).to.be.false;
    });
  });

  // -------------------------------------------------------------------------
  // ACCESS CONTROL
  // -------------------------------------------------------------------------

  describe("Access Control", function () {
    it("owner can call getAssetFull and receives all fields", async function () {
      const { ethers } = await hre.network.connect();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      await registry.registerAsset(ASSET_ID_A, DESCRIPTION, VALUATION, JURISDICTION);

      const asset = await registry.getAssetFull(ASSET_ID_A);

      expect(asset.assetId).to.equal(ASSET_ID_A);
      expect(asset.description).to.equal(DESCRIPTION);
      expect(asset.valuationNAD).to.equal(VALUATION);
      expect(asset.jurisdiction).to.equal(JURISDICTION);
      expect(asset.active).to.be.true;
      expect(asset.registeredAt).to.be.gt(0n);
    });

    it("whitelisted address can call getAssetFull and receives all fields", async function () {
      const { ethers } = await hre.network.connect();
      const [, institution] = await ethers.getSigners();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      await registry.registerAsset(ASSET_ID_A, DESCRIPTION, VALUATION, JURISDICTION);
      await registry.addToWhitelist(institution.address);

      const asset = await registry.connect(institution).getAssetFull(ASSET_ID_A);

      expect(asset.assetId).to.equal(ASSET_ID_A);
      expect(asset.description).to.equal(DESCRIPTION);
      expect(asset.valuationNAD).to.equal(VALUATION);
      expect(asset.jurisdiction).to.equal(JURISDICTION);
    });

    it("getAssetFull returns the correct description, valuationNAD, and jurisdiction", async function () {
      const { ethers } = await hre.network.connect();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      const customDescription = "Agricultural land, Oshakati region";
      const customValuation   = 12_750_000n;
      const customJurisdiction = "Namibia — Oshana Region";

      await registry.registerAsset(ASSET_ID_B, customDescription, customValuation, customJurisdiction);

      const asset = await registry.getAssetFull(ASSET_ID_B);

      expect(asset.description).to.equal(customDescription);
      expect(asset.valuationNAD).to.equal(customValuation);
      expect(asset.jurisdiction).to.equal(customJurisdiction);
    });

    it("non-whitelisted address calling getAssetFull reverts with Unauthorized", async function () {
      const { ethers } = await hre.network.connect();
      const [, stranger] = await ethers.getSigners();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      await registry.registerAsset(ASSET_ID_A, DESCRIPTION, VALUATION, JURISDICTION);

      await expect(
        registry.connect(stranger).getAssetFull(ASSET_ID_A)
      ).to.be.revertedWithCustomError(registry, "Unauthorized");
    });

    it("address revoked from whitelist can no longer call getAssetFull — reverts with Unauthorized", async function () {
      const { ethers } = await hre.network.connect();
      const [, institution] = await ethers.getSigners();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      await registry.registerAsset(ASSET_ID_A, DESCRIPTION, VALUATION, JURISDICTION);
      await registry.addToWhitelist(institution.address);
      await registry.removeFromWhitelist(institution.address);

      await expect(
        registry.connect(institution).getAssetFull(ASSET_ID_A)
      ).to.be.revertedWithCustomError(registry, "Unauthorized");
    });

    it("getAssetFull on a non-existent assetId reverts with AssetNotFound", async function () {
      const { ethers } = await hre.network.connect();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      await expect(
        registry.getAssetFull(ASSET_ID_A)
      ).to.be.revertedWithCustomError(registry, "AssetNotFound");
    });

    it("anyone can call getAssetPublic", async function () {
      const { ethers } = await hre.network.connect();
      const [, stranger] = await ethers.getSigners();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      await registry.registerAsset(ASSET_ID_A, DESCRIPTION, VALUATION, JURISDICTION);

      await expect(
        registry.connect(stranger).getAssetPublic(ASSET_ID_A)
      ).not.to.revert(ethers);
    });

    it("getAssetPublic returns the correct assetId, active status, and registeredAt", async function () {
      const { ethers } = await hre.network.connect();
      const [, stranger] = await ethers.getSigners();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      await registry.registerAsset(ASSET_ID_A, DESCRIPTION, VALUATION, JURISDICTION);

      const [id, active, registeredAt] = await registry.connect(stranger).getAssetPublic(ASSET_ID_A);

      expect(id).to.equal(ASSET_ID_A);
      expect(active).to.be.true;
      expect(registeredAt).to.be.gt(0n);
    });

    it("getAssetPublic reflects deactivated status after deactivation", async function () {
      const { ethers } = await hre.network.connect();
      const [, stranger] = await ethers.getSigners();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      await registry.registerAsset(ASSET_ID_A, DESCRIPTION, VALUATION, JURISDICTION);
      await registry.deactivateAsset(ASSET_ID_A);

      const [, active] = await registry.connect(stranger).getAssetPublic(ASSET_ID_A);
      expect(active).to.be.false;
    });

    it("getAssetPublic on a non-existent assetId reverts with AssetNotFound", async function () {
      const { ethers } = await hre.network.connect();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      await expect(
        registry.getAssetPublic(ASSET_ID_A)
      ).to.be.revertedWithCustomError(registry, "AssetNotFound");
    });

    it("getAssetPublic does not expose description, valuation, or jurisdiction", async function () {
      const { ethers } = await hre.network.connect();
      const [, stranger] = await ethers.getSigners();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      await registry.registerAsset(ASSET_ID_A, DESCRIPTION, VALUATION, JURISDICTION);

      // The return tuple has exactly 3 elements: id, active, registeredAt
      const result = await registry.connect(stranger).getAssetPublic(ASSET_ID_A);
      expect(result.length).to.equal(3);
    });

    it("multiple assets can be registered and retrieved independently", async function () {
      const { ethers } = await hre.network.connect();
      const registry = await ethers.deployContract("PermissionedAssetRegistry");

      await registry.registerAsset(ASSET_ID_A, "Asset A description", 1_000_000n, "Namibia");
      await registry.registerAsset(ASSET_ID_B, "Asset B description", 2_000_000n, "Botswana");

      const assetA = await registry.getAssetFull(ASSET_ID_A);
      const assetB = await registry.getAssetFull(ASSET_ID_B);

      expect(assetA.valuationNAD).to.equal(1_000_000n);
      expect(assetA.jurisdiction).to.equal("Namibia");
      expect(assetB.valuationNAD).to.equal(2_000_000n);
      expect(assetB.jurisdiction).to.equal("Botswana");
    });
  });
});
