// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/**
 * @title PermissionedAssetRegistry
 * @notice Demonstrates permissioned data access patterns for tokenized asset registries
 *         in regulated financial environments. Full asset details are gated behind an
 *         institutional whitelist, while basic availability data remains publicly readable.
 */
contract PermissionedAssetRegistry {

    // -------------------------------------------------------------------------
    // Errors
    // -------------------------------------------------------------------------

    error Unauthorized();
    error AssetNotFound();
    error AssetAlreadyExists();
    error AlreadyWhitelisted();
    error NotWhitelisted();
    error ZeroAddress();

    // -------------------------------------------------------------------------
    // Types
    // -------------------------------------------------------------------------

    struct Asset {
        bytes32 assetId;
        string  description;
        uint256 valuationNAD;
        string  jurisdiction;
        uint256 registeredAt;
        bool    active;
    }

    // -------------------------------------------------------------------------
    // State
    // -------------------------------------------------------------------------

    address public owner;
    address public pendingOwner;

    mapping(bytes32 => Asset)   private _assets;
    mapping(bytes32 => bool)    private _assetExists;
    mapping(address => bool)    private _whitelist;
    bytes32[]                   private _assetIds;

    // -------------------------------------------------------------------------
    // Events
    // -------------------------------------------------------------------------

    event AssetRegistered(bytes32 indexed assetId, uint256 valuationNAD, uint256 timestamp);
    event AssetDeactivated(bytes32 indexed assetId);
    event InstitutionWhitelisted(address indexed institution);
    event InstitutionRemoved(address indexed institution);
    event OwnershipTransferInitiated(address indexed currentOwner, address indexed pendingOwner);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    // -------------------------------------------------------------------------
    // Modifiers
    // -------------------------------------------------------------------------

    modifier onlyOwner() {
        if (msg.sender != owner) revert Unauthorized();
        _;
    }

    modifier onlyOwnerOrWhitelisted() {
        if (msg.sender != owner && !_whitelist[msg.sender]) revert Unauthorized();
        _;
    }

    // -------------------------------------------------------------------------
    // Constructor
    // -------------------------------------------------------------------------

    constructor() {
        owner = msg.sender;
    }

    // -------------------------------------------------------------------------
    // Ownership — two-step transfer
    // -------------------------------------------------------------------------

    /**
     * @notice Initiates a two-step ownership transfer to `newOwner`.
     *         The nominated address must call `acceptOwnership` to complete the transfer.
     *         Follows the pull-over-push pattern to prevent accidental loss of control.
     * @param newOwner The address being nominated as the next owner.
     */
    function transferOwnership(address newOwner) external onlyOwner {
        if (newOwner == address(0)) revert ZeroAddress();
        pendingOwner = newOwner;
        emit OwnershipTransferInitiated(owner, newOwner);
    }

    /**
     * @notice Completes the ownership transfer. Must be called by the pending owner.
     *         This two-step mechanism prevents accidental transfers to unreachable addresses.
     */
    function acceptOwnership() external {
        if (msg.sender != pendingOwner) revert Unauthorized();
        address previous = owner;
        owner = pendingOwner;
        pendingOwner = address(0);
        emit OwnershipTransferred(previous, owner);
    }

    // -------------------------------------------------------------------------
    // Asset registration
    // -------------------------------------------------------------------------

    /**
     * @notice Registers a new asset in the registry.
     *         Used to record tokenized real-world assets with their valuation and
     *         jurisdiction metadata. Each asset is uniquely identified by `assetId`.
     * @param assetId      A unique bytes32 identifier for the asset (e.g. a hash of its legal reference).
     * @param description  Human-readable description of the asset.
     * @param valuationNAD Asset valuation expressed in NAD (Namibian Dollar, smallest unit).
     * @param jurisdiction The legal jurisdiction governing this asset.
     */
    function registerAsset(
        bytes32 assetId,
        string calldata description,
        uint256 valuationNAD,
        string calldata jurisdiction
    ) external onlyOwner {
        if (_assetExists[assetId]) revert AssetAlreadyExists();

        uint256 timestamp = block.timestamp;
        _assets[assetId] = Asset({
            assetId:      assetId,
            description:  description,
            valuationNAD: valuationNAD,
            jurisdiction: jurisdiction,
            registeredAt: timestamp,
            active:       true
        });
        _assetExists[assetId] = true;
        _assetIds.push(assetId);

        emit AssetRegistered(assetId, valuationNAD, timestamp);
    }

    /**
     * @notice Deactivates a registered asset, marking it as no longer available.
     *         Deactivation is non-destructive: the record is preserved for audit purposes.
     * @param assetId The unique identifier of the asset to deactivate.
     */
    function deactivateAsset(bytes32 assetId) external onlyOwner {
        if (!_assetExists[assetId]) revert AssetNotFound();
        _assets[assetId].active = false;
        emit AssetDeactivated(assetId);
    }

    // -------------------------------------------------------------------------
    // Whitelist management
    // -------------------------------------------------------------------------

    /**
     * @notice Grants an institutional address access to full asset data.
     *         Models the KYC/AML-gated access pattern common in regulated asset registries,
     *         where only verified counterparties may view sensitive valuation data.
     * @param institution The address of the institution to whitelist.
     */
    function addToWhitelist(address institution) external onlyOwner {
        if (institution == address(0)) revert ZeroAddress();
        if (_whitelist[institution]) revert AlreadyWhitelisted();
        _whitelist[institution] = true;
        emit InstitutionWhitelisted(institution);
    }

    /**
     * @notice Revokes an institution's access to full asset data.
     *         Supports compliance-driven access revocation without requiring contract redeployment.
     * @param institution The address of the institution to remove from the whitelist.
     */
    function removeFromWhitelist(address institution) external onlyOwner {
        if (!_whitelist[institution]) revert NotWhitelisted();
        _whitelist[institution] = false;
        emit InstitutionRemoved(institution);
    }

    // -------------------------------------------------------------------------
    // Read functions
    // -------------------------------------------------------------------------

    /**
     * @notice Returns the complete asset record including description, valuation, and jurisdiction.
     *         Access is restricted to the owner and whitelisted institutions, reflecting the
     *         permissioned disclosure requirements of regulated financial data environments.
     *         Existence is checked before access control so callers receive a meaningful error
     *         regardless of their authorisation status.
     * @param assetId The unique identifier of the asset to retrieve.
     * @return The full Asset struct.
     */
    function getAssetFull(bytes32 assetId) external view returns (Asset memory) {
        if (!_assetExists[assetId]) revert AssetNotFound();
        if (msg.sender != owner && !_whitelist[msg.sender]) revert Unauthorized();
        return _assets[assetId];
    }

    /**
     * @notice Returns all registered asset IDs, including deactivated ones.
     *         Restricted to the owner and whitelisted institutions. Pair each ID with
     *         getAssetFull to retrieve full records, or getAssetPublic for public fields.
     * @return An array of every assetId that has been registered.
     */
    function getAllAssetIds() external view returns (bytes32[] memory) {
        if (msg.sender != owner && !_whitelist[msg.sender]) revert Unauthorized();
        return _assetIds;
    }

    /**
     * @notice Returns the total number of registered assets (active and inactive).
     *         Callable by anyone — reveals only a count, no asset data.
     * @return The number of assets registered so far.
     */
    function getAssetCount() external view returns (uint256) {
        return _assetIds.length;
    }

    /**
     * @notice Returns the public subset of an asset record: its identifier, active status,
     *         and registration timestamp. Available to any caller, enabling basic market
     *         transparency without exposing sensitive valuation or jurisdictional data.
     * @param assetId The unique identifier of the asset to retrieve.
     * @return id          The asset's bytes32 identifier.
     * @return active      Whether the asset is currently active.
     * @return registeredAt The Unix timestamp of when the asset was registered.
     */
    function getAssetPublic(bytes32 assetId)
        external
        view
        returns (bytes32 id, bool active, uint256 registeredAt)
    {
        if (!_assetExists[assetId]) revert AssetNotFound();
        Asset storage a = _assets[assetId];
        return (a.assetId, a.active, a.registeredAt);
    }

    /**
     * @notice Returns whether an address holds active whitelist status.
     *         Can be queried by any party to verify institutional access credentials
     *         before initiating off-chain data sharing workflows.
     * @param institution The address to check.
     * @return True if the address is whitelisted, false otherwise.
     */
    function isWhitelisted(address institution) external view returns (bool) {
        return _whitelist[institution];
    }
}
