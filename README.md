# Permissioned Asset Registry

A Solidity smart contract prototype exploring permissioned access control for tokenized asset registries. Built as part of ongoing MScCS research at the Namibia University of Science and Technology (NUST) into the design of smart contract frameworks for secured lending against tokenized property assets in Namibia.

---

## Research Context

Secured lending in Namibia's regulated financial sector requires that sensitive asset data — valuations, jurisdictional classifications, ownership records — be selectively disclosed. Not all counterparties are equal: a member of the public should be able to verify that an asset exists and is active, but full valuation data should only be accessible to verified institutional parties. Existing public blockchain deployments treat all on-chain data as globally readable, which is incompatible with KYC obligations, data sovereignty requirements, and the confidentiality expectations of regulated lenders.

This contract demonstrates that a permissioned disclosure model — one that mirrors the governance structures familiar to financial institutions — can be implemented directly at the contract layer, without relying on off-chain middleware or private chains.

---

## What the Contract Demonstrates

### Three-tier access model

| Tier | Who | What they can read |
| --- | --- | --- |
| **Public** | Any address | Asset existence, active status, registration timestamp |
| **Whitelisted** | Owner-approved institutional addresses | Full record: description, valuation (NAD), jurisdiction |
| **Owner** | Contract deployer | Full record + all write operations |

### Data sovereignty at the contract layer

Access control is enforced in Solidity — not in a backend, not in an API gateway. A non-whitelisted caller cannot retrieve sensitive fields regardless of how they query the contract. This is the property that makes on-chain permissioning meaningful: the rule is part of the settlement layer, not a wrapper around it.

### Institutional governance patterns

The whitelist is managed exclusively by the owner, modelling the KYC/AML-gated counterparty onboarding that regulated lenders perform before sharing asset data. Access can be granted and revoked without redeployment, and every grant and revocation is permanently recorded as an on-chain event.

---

## Contract Architecture

```text
PermissionedAssetRegistry
│
├── Ownership (two-step transfer)
│   ├── owner               — current owner address
│   ├── pendingOwner        — nominated next owner (must accept)
│   ├── transferOwnership() — owner nominates a successor
│   └── acceptOwnership()   — nominee pulls ownership to themselves
│
├── Asset Registry
│   ├── registerAsset()     — owner only; stores full record, sets registeredAt = block.timestamp
│   ├── deactivateAsset()   — owner only; marks active = false, preserves record for audit
│   └── Asset struct        — assetId, description, valuationNAD, jurisdiction, registeredAt, active
│
├── Whitelist
│   ├── addToWhitelist()    — owner only; grants full-read access to an institution
│   ├── removeFromWhitelist() — owner only; revokes access
│   └── isWhitelisted()     — public view; lets any party check access status
│
└── Read Layer
    ├── getAssetFull()      — owner or whitelisted only; returns complete Asset struct
    └── getAssetPublic()    — unrestricted; returns (assetId, active, registeredAt)
```

Events emitted: `AssetRegistered`, `AssetDeactivated`, `InstitutionWhitelisted`, `InstitutionRemoved`, `OwnershipTransferInitiated`, `OwnershipTransferred`.

---

## Key Design Decisions

### Custom errors instead of `require` strings

`revert Unauthorized()` rather than `require(condition, "Unauthorized")`. Custom errors are ABI-encoded and cost less gas on revert paths. More importantly for this research context, they produce typed, inspectable errors — a client receiving `AssetNotFound()` can branch on the error type without parsing a string, which matters when building compliant front-ends that need to distinguish access errors from data-not-found errors.

### Two-step ownership transfer

`transferOwnership` nominates a `pendingOwner`; `acceptOwnership` completes the transfer. The pull-over-push pattern prevents accidental transfer to an address that cannot sign transactions (a mistyped address, a contract without an `acceptOwnership` handler). For a registry whose owner controls all write access to potentially high-value asset records, this is not optional hygiene — it is a material safety property.

### `bytes32` for `assetId`

A `bytes32` identifier is fixed-size, costs less to store and compare than a `string`, and maps cleanly onto existing asset reference formats: a keccak256 hash of a legal document reference, a title deed number, or a UUID. Using `bytes32` also makes it straightforward to derive the ID deterministically off-chain and verify it on-chain without additional decoding.

### No OpenZeppelin

The contract is self-contained by design. For a research prototype, explicit implementations of ownership and access control are more instructive than inherited abstractions — every line of the security model is visible in one file. It also removes an external dependency from the audit surface, which matters when the intended audience includes compliance reviewers who need to read and sign off on the contract.

---

## Running Locally

```bash
git clone https://github.com/YOUR_USERNAME/permissioned-asset-registry
cd permissioned-asset-registry
npm install
npx hardhat test
```

Expected output: 39 passing tests across Deployment, Ownership, Asset Registration, Whitelist Management, and Access Control suites.

---

## Deployment

| | |
| --- | --- |
| **Network** | Ethereum Sepolia (testnet) |
| **Contract address** | `0xd0Bc0ba13F4B220c8b659297E3805b6f37d706a2` |
| **Etherscan** | [0xd0Bc0ba...d706a2#code](https://sepolia.etherscan.io/address/0xd0Bc0ba13F4B220c8b659297E3805b6f37d706a2#code) |
| **Sourcify** | [11155111/0xd0Bc0ba...d706a2](https://repo.sourcify.dev/11155111/0xd0Bc0ba13F4B220c8b659297E3805b6f37d706a2) |

The contract source is verified and publicly readable via both Etherscan and Sourcify.

---

## Stack

- Solidity 0.8.28
- Hardhat 3 (ESM, `defineConfig`, `hre.network.connect()`)
- TypeScript
- ethers.js v6
- Mocha + `@nomicfoundation/hardhat-ethers-chai-matchers`

---

## What Comes Next

This contract establishes the access control and data sovereignty layer. The full lending framework this research is building toward requires three additional components:

1. **Valuation oracle integration** — binding off-chain property valuations to on-chain records with attestation and staleness guarantees, so lenders can rely on `valuationNAD` as a trusted input to loan-to-value calculations.

2. **Collateral lien registry** — extending the asset record to represent encumbrances: when an asset is pledged as collateral, the lien is recorded on-chain, making it visible to any subsequent lender performing due diligence without requiring access to a centralised registry.

3. **Loan lifecycle management** — disbursement, repayment tracking, and default handling as state transitions on a linked loan contract, with the asset registry consulted for collateral status at each stage.

The permissioned read model in this contract is the prerequisite for all three: any component that queries asset data needs the same institutional access control, and having that layer defined independently means it can be composed into the broader framework without rewriting it per feature.

---

## Links

- Portfolio: [lungameni.dev](https://lungameni.dev)
- GitHub: [github.com/YOUR_USERNAME/permissioned-asset-registry](https://github.com/YOUR_USERNAME/permissioned-asset-registry)
