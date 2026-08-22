// SPDX-License-Identifier: MIT
pragma solidity 0.8.27;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title LandRegistry
 * @notice A blockchain-based land registry with role-based access control,
 *         dual-consent ownership transfers, and admin dispute resolution.
 * @dev Uses OpenZeppelin v5 AccessControl for role management and
 *      ReentrancyGuard as a safety measure on state-changing operations.
 */
contract LandRegistry is AccessControl, ReentrancyGuard {
    // ──────────────────────────────────────────────
    //  Roles
    // ──────────────────────────────────────────────

    /// @notice Role identifier for land inspectors who can verify land records.
    bytes32 public constant INSPECTOR_ROLE = keccak256("INSPECTOR_ROLE");

    // ──────────────────────────────────────────────
    //  Enums
    // ──────────────────────────────────────────────

    /// @notice Possible statuses for a land record.
    enum LandStatus {
        Registered, // Newly registered, awaiting inspector verification
        Verified,   // Verified by an inspector, eligible for transfers
        Frozen      // Frozen by admin due to a dispute
    }

    // ──────────────────────────────────────────────
    //  Structs
    // ──────────────────────────────────────────────

    /// @notice Represents a single land record in the registry.
    struct Land {
        uint256 id;
        address owner;
        string location;
        uint256 area;
        string ipfsHash;
        LandStatus status;
        bool exists;
    }

    /// @notice Represents a pending ownership transfer requiring dual consent.
    struct TransferRequest {
        address from;
        address to;
        bool sellerConfirmed;
        bool buyerConfirmed;
        bool active;
    }

    // ──────────────────────────────────────────────
    //  State Variables
    // ──────────────────────────────────────────────

    /// @dev Auto-incrementing counter for land IDs (starts at 1).
    uint256 private _nextLandId;

    /// @notice Maps land ID to its record.
    mapping(uint256 => Land) private _lands;

    /// @notice Maps land ID to its pending transfer request.
    mapping(uint256 => TransferRequest) private _transferRequests;

    /// @notice Maps an owner address to the array of land IDs they own.
    mapping(address => uint256[]) private _ownerLandIds;

    // ──────────────────────────────────────────────
    //  Events
    // ──────────────────────────────────────────────

    /// @notice Emitted when a new land record is registered.
    event LandRegistered(
        uint256 indexed landId,
        address indexed owner,
        string location,
        uint256 area,
        string ipfsHash
    );

    /// @notice Emitted when an inspector verifies a land record.
    event LandVerified(uint256 indexed landId, address indexed inspector);

    /// @notice Emitted when a land owner updates their land's metadata.
    event LandUpdated(
        uint256 indexed landId,
        string location,
        uint256 area,
        string ipfsHash
    );

    /// @notice Emitted when a transfer is initiated by the land owner.
    event TransferInitiated(
        uint256 indexed landId,
        address indexed from,
        address indexed to
    );

    /// @notice Emitted when a party confirms a pending transfer.
    event TransferConfirmed(
        uint256 indexed landId,
        address indexed confirmedBy
    );

    /// @notice Emitted when both parties confirm and ownership is transferred.
    event TransferExecuted(
        uint256 indexed landId,
        address indexed from,
        address indexed to
    );

    /// @notice Emitted when a pending transfer is cancelled.
    event TransferCancelled(
        uint256 indexed landId,
        address indexed cancelledBy
    );

    /// @notice Emitted when an admin freezes a land record due to a dispute.
    event LandDisputed(uint256 indexed landId, string reason);

    /// @notice Emitted when an admin unfreezes a previously disputed land.
    event LandUnfrozen(uint256 indexed landId);

    // ──────────────────────────────────────────────
    //  Custom Errors
    // ──────────────────────────────────────────────

    /// @notice The specified land ID does not exist.
    error LandDoesNotExist(uint256 landId);

    /// @notice The caller is not the owner of the specified land.
    error NotLandOwner(uint256 landId, address caller);

    /// @notice The land is frozen and cannot be modified or transferred.
    error LandIsFrozen(uint256 landId);

    /// @notice The land has not been verified by an inspector yet.
    error LandNotVerified(uint256 landId);

    /// @notice There is no active transfer request for this land.
    error TransferNotActive(uint256 landId);

    /// @notice A transfer is already pending for this land.
    error TransferAlreadyActive(uint256 landId);

    /// @notice The caller is not a party (seller or buyer) in the transfer.
    error NotTransferParty(uint256 landId, address caller);

    /// @notice Cannot initiate a transfer to yourself.
    error CannotTransferToSelf();

    /// @notice The caller has already confirmed this transfer.
    error AlreadyConfirmed(uint256 landId, address caller);

    /// @notice The buyer address is the zero address.
    error InvalidBuyerAddress();

    /// @notice The land is already frozen.
    error LandAlreadyFrozen(uint256 landId);

    /// @notice The land is not frozen.
    error LandNotFrozen(uint256 landId);

    /// @notice The land is already verified.
    error LandAlreadyVerified(uint256 landId);

    // ──────────────────────────────────────────────
    //  Constructor
    // ──────────────────────────────────────────────

    /**
     * @notice Deploys the LandRegistry and grants the deployer the admin role.
     * @dev The deployer receives DEFAULT_ADMIN_ROLE, which can grant/revoke
     *      INSPECTOR_ROLE to other addresses via AccessControl.grantRole().
     */
    constructor() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
    }

    // ──────────────────────────────────────────────
    //  Modifiers
    // ──────────────────────────────────────────────

    /// @dev Reverts if the land ID does not exist.
    modifier landExists(uint256 landId) {
        if (!_lands[landId].exists) {
            revert LandDoesNotExist(landId);
        }
        _;
    }

    /// @dev Reverts if the land is frozen.
    modifier notFrozen(uint256 landId) {
        if (_lands[landId].status == LandStatus.Frozen) {
            revert LandIsFrozen(landId);
        }
        _;
    }

    /// @dev Reverts if the caller is not the land's current owner.
    modifier onlyLandOwner(uint256 landId) {
        if (_lands[landId].owner != msg.sender) {
            revert NotLandOwner(landId, msg.sender);
        }
        _;
    }

    // ──────────────────────────────────────────────
    //  Registration & Verification
    // ──────────────────────────────────────────────

    /**
     * @notice Register a new land parcel under the caller's address.
     * @param location Human-readable description or address of the land.
     * @param area Area of the land (in sq meters or sq ft).
     * @param ipfsHash IPFS CID of the ownership documents.
     * @return landId The unique ID assigned to this land record.
     */
    function registerLand(
        string calldata location,
        uint256 area,
        string calldata ipfsHash
    ) external returns (uint256 landId) {
        _nextLandId++;
        landId = _nextLandId;

        _lands[landId] = Land({
            id: landId,
            owner: msg.sender,
            location: location,
            area: area,
            ipfsHash: ipfsHash,
            status: LandStatus.Registered,
            exists: true
        });

        _ownerLandIds[msg.sender].push(landId);

        emit LandRegistered(landId, msg.sender, location, area, ipfsHash);
    }

    /**
     * @notice Verify a registered land record, making it eligible for transfers.
     * @dev Only callable by addresses with the INSPECTOR_ROLE.
     * @param landId The ID of the land to verify.
     */
    function verifyLand(
        uint256 landId
    ) external onlyRole(INSPECTOR_ROLE) landExists(landId) notFrozen(landId) {
        Land storage land = _lands[landId];

        if (land.status == LandStatus.Verified) {
            revert LandAlreadyVerified(landId);
        }

        land.status = LandStatus.Verified;

        emit LandVerified(landId, msg.sender);
    }

    /**
     * @notice Update the metadata/documents of a land record.
     * @dev Only the land owner can update. Land must not be frozen and
     *      must not have an active transfer request.
     * @param landId The ID of the land to update.
     * @param location New location description.
     * @param area New area value.
     * @param ipfsHash New IPFS CID of ownership documents.
     */
    function updateLandDetails(
        uint256 landId,
        string calldata location,
        uint256 area,
        string calldata ipfsHash
    )
        external
        landExists(landId)
        onlyLandOwner(landId)
        notFrozen(landId)
    {
        if (_transferRequests[landId].active) {
            revert TransferAlreadyActive(landId);
        }

        Land storage land = _lands[landId];
        land.location = location;
        land.area = area;
        land.ipfsHash = ipfsHash;

        emit LandUpdated(landId, location, area, ipfsHash);
    }

    // ──────────────────────────────────────────────
    //  Dual-Consent Transfer
    // ──────────────────────────────────────────────

    /**
     * @notice Initiate a transfer of land ownership to a buyer.
     * @dev Only the current land owner can initiate. The seller is
     *      auto-confirmed upon initiation. The buyer must then call
     *      confirmTransfer() to complete the transfer.
     *      Land must be Verified and not Frozen.
     * @param landId The ID of the land to transfer.
     * @param buyer The address of the intended new owner.
     */
    function initiateTransfer(
        uint256 landId,
        address buyer
    )
        external
        landExists(landId)
        onlyLandOwner(landId)
        notFrozen(landId)
        nonReentrant
    {
        if (_lands[landId].status != LandStatus.Verified) {
            revert LandNotVerified(landId);
        }
        if (_transferRequests[landId].active) {
            revert TransferAlreadyActive(landId);
        }
        if (buyer == address(0)) {
            revert InvalidBuyerAddress();
        }
        if (buyer == msg.sender) {
            revert CannotTransferToSelf();
        }

        _transferRequests[landId] = TransferRequest({
            from: msg.sender,
            to: buyer,
            sellerConfirmed: true, // Auto-confirm seller on initiation
            buyerConfirmed: false,
            active: true
        });

        emit TransferInitiated(landId, msg.sender, buyer);
        emit TransferConfirmed(landId, msg.sender);
    }

    /**
     * @notice Confirm a pending transfer as the buyer (counterparty).
     * @dev When the buyer confirms, both parties have consented and the
     *      transfer executes automatically — ownership is updated on-chain.
     * @param landId The ID of the land with the pending transfer.
     */
    function confirmTransfer(
        uint256 landId
    )
        external
        landExists(landId)
        notFrozen(landId)
        nonReentrant
    {
        TransferRequest storage request = _transferRequests[landId];

        if (!request.active) {
            revert TransferNotActive(landId);
        }

        // Determine which party is confirming
        if (msg.sender == request.to) {
            // Buyer confirming
            if (request.buyerConfirmed) {
                revert AlreadyConfirmed(landId, msg.sender);
            }
            request.buyerConfirmed = true;
        } else if (msg.sender == request.from) {
            // Seller confirming (edge case: should already be confirmed)
            if (request.sellerConfirmed) {
                revert AlreadyConfirmed(landId, msg.sender);
            }
            request.sellerConfirmed = true;
        } else {
            revert NotTransferParty(landId, msg.sender);
        }

        emit TransferConfirmed(landId, msg.sender);

        // If both parties have confirmed, execute the transfer
        if (request.sellerConfirmed && request.buyerConfirmed) {
            _executeTransfer(landId);
        }
    }

    /**
     * @notice Cancel a pending transfer.
     * @dev Either the seller or the buyer can cancel at any time
     *      before the transfer is executed.
     * @param landId The ID of the land with the pending transfer.
     */
    function cancelTransfer(
        uint256 landId
    ) external landExists(landId) {
        TransferRequest storage request = _transferRequests[landId];

        if (!request.active) {
            revert TransferNotActive(landId);
        }
        if (msg.sender != request.from && msg.sender != request.to) {
            revert NotTransferParty(landId, msg.sender);
        }

        _clearTransferRequest(landId);

        emit TransferCancelled(landId, msg.sender);
    }

    // ──────────────────────────────────────────────
    //  Dispute / Freeze
    // ──────────────────────────────────────────────

    /**
     * @notice Freeze a land record due to a dispute, blocking all transfers.
     * @dev Only callable by addresses with DEFAULT_ADMIN_ROLE.
     *      If a transfer is pending, it will be automatically cancelled.
     * @param landId The ID of the land to freeze.
     * @param reason A description of the dispute reason (stored in event log).
     */
    function disputeLand(
        uint256 landId,
        string calldata reason
    ) external onlyRole(DEFAULT_ADMIN_ROLE) landExists(landId) {
        Land storage land = _lands[landId];

        if (land.status == LandStatus.Frozen) {
            revert LandAlreadyFrozen(landId);
        }

        // Cancel any active transfer request
        if (_transferRequests[landId].active) {
            address cancelledFrom = _transferRequests[landId].from;
            _clearTransferRequest(landId);
            emit TransferCancelled(landId, cancelledFrom);
        }

        land.status = LandStatus.Frozen;

        emit LandDisputed(landId, reason);
    }

    /**
     * @notice Unfreeze a previously disputed land record.
     * @dev Only callable by addresses with DEFAULT_ADMIN_ROLE.
     *      The land status is restored to Verified.
     * @param landId The ID of the land to unfreeze.
     */
    function unfreezeLand(
        uint256 landId
    ) external onlyRole(DEFAULT_ADMIN_ROLE) landExists(landId) {
        Land storage land = _lands[landId];

        if (land.status != LandStatus.Frozen) {
            revert LandNotFrozen(landId);
        }

        land.status = LandStatus.Verified;

        emit LandUnfrozen(landId);
    }

    // ──────────────────────────────────────────────
    //  View / Query Functions
    // ──────────────────────────────────────────────

    /**
     * @notice Get the full details of a land record.
     * @param landId The ID of the land to query.
     * @return The Land struct for the given ID.
     */
    function getLand(
        uint256 landId
    ) external view landExists(landId) returns (Land memory) {
        return _lands[landId];
    }

    /**
     * @notice Get the pending transfer request for a land.
     * @param landId The ID of the land to query.
     * @return The TransferRequest struct for the given ID.
     */
    function getTransferRequest(
        uint256 landId
    ) external view landExists(landId) returns (TransferRequest memory) {
        return _transferRequests[landId];
    }

    /**
     * @notice Get all land IDs owned by a given address.
     * @param owner The address to query.
     * @return An array of land IDs owned by the address.
     */
    function getLandsByOwner(
        address owner
    ) external view returns (uint256[] memory) {
        return _ownerLandIds[owner];
    }

    /**
     * @notice Get the total number of registered land records.
     * @return The total count of lands ever registered.
     */
    function totalLands() external view returns (uint256) {
        return _nextLandId;
    }

    // ──────────────────────────────────────────────
    //  Internal Helpers
    // ──────────────────────────────────────────────

    /**
     * @dev Execute the ownership transfer after both parties have confirmed.
     *      Updates the land owner, adjusts ownerLandIds mappings, and
     *      clears the transfer request.
     * @param landId The ID of the land being transferred.
     */
    function _executeTransfer(uint256 landId) internal {
        TransferRequest memory request = _transferRequests[landId];
        Land storage land = _lands[landId];

        address previousOwner = request.from;
        address newOwner = request.to;

        // Update land ownership
        land.owner = newOwner;

        // Update owner-to-land index: remove from previous owner
        _removeLandFromOwner(previousOwner, landId);

        // Update owner-to-land index: add to new owner
        _ownerLandIds[newOwner].push(landId);

        // Clear the transfer request
        _clearTransferRequest(landId);

        emit TransferExecuted(landId, previousOwner, newOwner);
    }

    /**
     * @dev Remove a land ID from an owner's tracked lands array.
     *      Uses swap-and-pop for gas efficiency.
     * @param owner The address to remove the land from.
     * @param landId The land ID to remove.
     */
    function _removeLandFromOwner(address owner, uint256 landId) internal {
        uint256[] storage ids = _ownerLandIds[owner];
        uint256 length = ids.length;

        for (uint256 i = 0; i < length; i++) {
            if (ids[i] == landId) {
                // Swap with last element and pop
                ids[i] = ids[length - 1];
                ids.pop();
                return;
            }
        }
    }

    /**
     * @dev Clear a transfer request, resetting it to an inactive state.
     * @param landId The land ID whose transfer request should be cleared.
     */
    function _clearTransferRequest(uint256 landId) internal {
        delete _transferRequests[landId];
    }

    // ──────────────────────────────────────────────
    //  ERC-165 Interface Support
    // ──────────────────────────────────────────────

    /**
     * @dev See {IERC165-supportsInterface}.
     *      Required override since AccessControl implements ERC-165.
     */
    function supportsInterface(
        bytes4 interfaceId
    ) public view override(AccessControl) returns (bool) {
        return super.supportsInterface(interfaceId);
    }
}
