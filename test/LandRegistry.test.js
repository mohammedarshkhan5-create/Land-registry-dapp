const { expect } = require("chai");
const { ethers } = require("hardhat");
const {
  loadFixture,
} = require("@nomicfoundation/hardhat-toolbox/network-helpers");

describe("LandRegistry Contract", function () {
  // ────────────────────────────────────────────
  //  Constants
  // ────────────────────────────────────────────

  const SAMPLE_LOCATION = "Plot 42, Blockchain Avenue, Web3 City";
  const SAMPLE_AREA = 1500n; // sq meters
  const SAMPLE_IPFS = "QmXoYpPgTZ3j5Kh8g2tNPGcKZbGVNw2tMEqcGf7dXZvQmA";

  const UPDATED_LOCATION = "Plot 42-A, Updated Address, Web3 City";
  const UPDATED_AREA = 2000n;
  const UPDATED_IPFS = "QmUpdatedHash123456789abcdef";

  // Land statuses (matching the enum order in the contract)
  const STATUS_REGISTERED = 0n;
  const STATUS_VERIFIED = 1n;
  const STATUS_FROZEN = 2n;

  // ────────────────────────────────────────────
  //  Fixtures
  // ────────────────────────────────────────────

  /**
   * Base fixture: deploys the contract, sets up 5 signers,
   * and grants INSPECTOR_ROLE to the inspector.
   */
  async function deployFixture() {
    const [admin, inspector, seller, buyer, stranger] =
      await ethers.getSigners();

    const LandRegistry = await ethers.getContractFactory("LandRegistry");
    const registry = await LandRegistry.deploy();
    await registry.waitForDeployment();

    // Grant inspector role
    const INSPECTOR_ROLE = await registry.INSPECTOR_ROLE();
    await registry.grantRole(INSPECTOR_ROLE, inspector.address);

    return { registry, admin, inspector, seller, buyer, stranger, INSPECTOR_ROLE };
  }

  /**
   * Extended fixture: deploys + registers one land under `seller`
   * and verifies it via `inspector`. Returns landId = 1n.
   */
  async function registeredAndVerifiedFixture() {
    const fixture = await deployFixture();
    const { registry, inspector, seller } = fixture;

    // Register land as seller
    await registry
      .connect(seller)
      .registerLand(SAMPLE_LOCATION, SAMPLE_AREA, SAMPLE_IPFS);

    // Verify land as inspector
    await registry.connect(inspector).verifyLand(1n);

    return { ...fixture, landId: 1n };
  }

  // ════════════════════════════════════════════
  //  1. Deployment
  // ════════════════════════════════════════════

  describe("Deployment", function () {
    it("Should grant DEFAULT_ADMIN_ROLE to the deployer", async function () {
      const { registry, admin } = await loadFixture(deployFixture);

      const DEFAULT_ADMIN_ROLE = await registry.DEFAULT_ADMIN_ROLE();
      expect(await registry.hasRole(DEFAULT_ADMIN_ROLE, admin.address)).to.be
        .true;
    });

    it("Should grant INSPECTOR_ROLE to the inspector", async function () {
      const { registry, inspector, INSPECTOR_ROLE } =
        await loadFixture(deployFixture);

      expect(await registry.hasRole(INSPECTOR_ROLE, inspector.address)).to.be
        .true;
    });

    it("Should start with totalLands of 0", async function () {
      const { registry } = await loadFixture(deployFixture);

      expect(await registry.totalLands()).to.equal(0n);
    });
  });

  // ════════════════════════════════════════════
  //  2. Land Registration
  // ════════════════════════════════════════════

  describe("Land Registration", function () {
    it("Should register land with correct data", async function () {
      const { registry, seller } = await loadFixture(deployFixture);

      await registry
        .connect(seller)
        .registerLand(SAMPLE_LOCATION, SAMPLE_AREA, SAMPLE_IPFS);

      const land = await registry.getLand(1n);
      expect(land.id).to.equal(1n);
      expect(land.owner).to.equal(seller.address);
      expect(land.location).to.equal(SAMPLE_LOCATION);
      expect(land.area).to.equal(SAMPLE_AREA);
      expect(land.ipfsHash).to.equal(SAMPLE_IPFS);
      expect(land.status).to.equal(STATUS_REGISTERED);
      expect(land.exists).to.be.true;
    });

    it("Should assign sequential IDs to multiple registrations", async function () {
      const { registry, seller } = await loadFixture(deployFixture);

      await registry
        .connect(seller)
        .registerLand("Land A", 100n, "QmHashA");
      await registry
        .connect(seller)
        .registerLand("Land B", 200n, "QmHashB");

      const landA = await registry.getLand(1n);
      const landB = await registry.getLand(2n);

      expect(landA.id).to.equal(1n);
      expect(landB.id).to.equal(2n);
    });

    it("Should add the land ID to the owner's land list", async function () {
      const { registry, seller } = await loadFixture(deployFixture);

      await registry
        .connect(seller)
        .registerLand(SAMPLE_LOCATION, SAMPLE_AREA, SAMPLE_IPFS);

      const ownerLands = await registry.getLandsByOwner(seller.address);
      expect(ownerLands).to.include(1n);
    });

    it("Should increment totalLands", async function () {
      const { registry, seller, buyer } = await loadFixture(deployFixture);

      await registry
        .connect(seller)
        .registerLand("Land 1", 100n, "QmHash1");
      await registry
        .connect(buyer)
        .registerLand("Land 2", 200n, "QmHash2");

      expect(await registry.totalLands()).to.equal(2n);
    });

    it("Should emit LandRegistered event with correct args", async function () {
      const { registry, seller } = await loadFixture(deployFixture);

      await expect(
        registry
          .connect(seller)
          .registerLand(SAMPLE_LOCATION, SAMPLE_AREA, SAMPLE_IPFS)
      )
        .to.emit(registry, "LandRegistered")
        .withArgs(1n, seller.address, SAMPLE_LOCATION, SAMPLE_AREA, SAMPLE_IPFS);
    });

    it("Should allow multiple users to register independently", async function () {
      const { registry, seller, buyer } = await loadFixture(deployFixture);

      await registry
        .connect(seller)
        .registerLand("Seller Land", 100n, "QmSellerHash");
      await registry
        .connect(buyer)
        .registerLand("Buyer Land", 200n, "QmBuyerHash");

      const sellerLands = await registry.getLandsByOwner(seller.address);
      const buyerLands = await registry.getLandsByOwner(buyer.address);

      expect(sellerLands.length).to.equal(1);
      expect(buyerLands.length).to.equal(1);

      const land1 = await registry.getLand(sellerLands[0]);
      const land2 = await registry.getLand(buyerLands[0]);

      expect(land1.owner).to.equal(seller.address);
      expect(land2.owner).to.equal(buyer.address);
    });
  });

  // ════════════════════════════════════════════
  //  3. Land Verification
  // ════════════════════════════════════════════

  describe("Land Verification", function () {
    it("Should allow inspector to verify a registered land", async function () {
      const { registry, inspector, seller } = await loadFixture(deployFixture);

      await registry
        .connect(seller)
        .registerLand(SAMPLE_LOCATION, SAMPLE_AREA, SAMPLE_IPFS);

      await registry.connect(inspector).verifyLand(1n);

      const land = await registry.getLand(1n);
      expect(land.status).to.equal(STATUS_VERIFIED);
    });

    it("Should emit LandVerified event", async function () {
      const { registry, inspector, seller } = await loadFixture(deployFixture);

      await registry
        .connect(seller)
        .registerLand(SAMPLE_LOCATION, SAMPLE_AREA, SAMPLE_IPFS);

      await expect(registry.connect(inspector).verifyLand(1n))
        .to.emit(registry, "LandVerified")
        .withArgs(1n, inspector.address);
    });

    it("Should revert if a non-inspector tries to verify", async function () {
      const { registry, seller, stranger } = await loadFixture(deployFixture);

      await registry
        .connect(seller)
        .registerLand(SAMPLE_LOCATION, SAMPLE_AREA, SAMPLE_IPFS);

      await expect(
        registry.connect(stranger).verifyLand(1n)
      ).to.be.revertedWithCustomError(
        registry,
        "AccessControlUnauthorizedAccount"
      );
    });

    it("Should revert if land is already verified", async function () {
      const { registry, landId } = await loadFixture(
        registeredAndVerifiedFixture
      );

      // Already verified in fixture — try again
      await expect(
        registry.connect((await ethers.getSigners())[1]).verifyLand(landId)
      )
        .to.be.revertedWithCustomError(registry, "LandAlreadyVerified")
        .withArgs(landId);
    });

    it("Should revert if land does not exist", async function () {
      const { registry, inspector } = await loadFixture(deployFixture);

      await expect(registry.connect(inspector).verifyLand(999n))
        .to.be.revertedWithCustomError(registry, "LandDoesNotExist")
        .withArgs(999n);
    });
  });

  // ════════════════════════════════════════════
  //  4. Land Update
  // ════════════════════════════════════════════

  describe("Land Update", function () {
    it("Should allow owner to update land details", async function () {
      const { registry, seller, landId } = await loadFixture(
        registeredAndVerifiedFixture
      );

      await registry
        .connect(seller)
        .updateLandDetails(landId, UPDATED_LOCATION, UPDATED_AREA, UPDATED_IPFS);

      const land = await registry.getLand(landId);
      expect(land.location).to.equal(UPDATED_LOCATION);
      expect(land.area).to.equal(UPDATED_AREA);
      expect(land.ipfsHash).to.equal(UPDATED_IPFS);
    });

    it("Should emit LandUpdated event", async function () {
      const { registry, seller, landId } = await loadFixture(
        registeredAndVerifiedFixture
      );

      await expect(
        registry
          .connect(seller)
          .updateLandDetails(landId, UPDATED_LOCATION, UPDATED_AREA, UPDATED_IPFS)
      )
        .to.emit(registry, "LandUpdated")
        .withArgs(landId, UPDATED_LOCATION, UPDATED_AREA, UPDATED_IPFS);
    });

    it("Should revert if a non-owner tries to update", async function () {
      const { registry, stranger, landId } = await loadFixture(
        registeredAndVerifiedFixture
      );

      await expect(
        registry
          .connect(stranger)
          .updateLandDetails(landId, UPDATED_LOCATION, UPDATED_AREA, UPDATED_IPFS)
      )
        .to.be.revertedWithCustomError(registry, "NotLandOwner")
        .withArgs(landId, stranger.address);
    });

    it("Should revert if land is frozen", async function () {
      const { registry, admin, seller, landId } = await loadFixture(
        registeredAndVerifiedFixture
      );

      await registry.connect(admin).disputeLand(landId, "Under investigation");

      await expect(
        registry
          .connect(seller)
          .updateLandDetails(landId, UPDATED_LOCATION, UPDATED_AREA, UPDATED_IPFS)
      )
        .to.be.revertedWithCustomError(registry, "LandIsFrozen")
        .withArgs(landId);
    });

    it("Should revert if a transfer is active", async function () {
      const { registry, seller, buyer, landId } = await loadFixture(
        registeredAndVerifiedFixture
      );

      await registry.connect(seller).initiateTransfer(landId, buyer.address);

      await expect(
        registry
          .connect(seller)
          .updateLandDetails(landId, UPDATED_LOCATION, UPDATED_AREA, UPDATED_IPFS)
      )
        .to.be.revertedWithCustomError(registry, "TransferAlreadyActive")
        .withArgs(landId);
    });
  });

  // ════════════════════════════════════════════
  //  5. Dual-Consent Transfer
  // ════════════════════════════════════════════

  describe("Dual-Consent Transfer", function () {
    // ─── 5a. Initiation ───

    describe("Initiation", function () {
      it("Should create a transfer request with seller auto-confirmed", async function () {
        const { registry, seller, buyer, landId } = await loadFixture(
          registeredAndVerifiedFixture
        );

        await registry.connect(seller).initiateTransfer(landId, buyer.address);

        const request = await registry.getTransferRequest(landId);
        expect(request.from).to.equal(seller.address);
        expect(request.to).to.equal(buyer.address);
        expect(request.sellerConfirmed).to.be.true;
        expect(request.buyerConfirmed).to.be.false;
        expect(request.active).to.be.true;
      });

      it("Should emit TransferInitiated and TransferConfirmed events", async function () {
        const { registry, seller, buyer, landId } = await loadFixture(
          registeredAndVerifiedFixture
        );

        const tx = registry
          .connect(seller)
          .initiateTransfer(landId, buyer.address);

        await expect(tx)
          .to.emit(registry, "TransferInitiated")
          .withArgs(landId, seller.address, buyer.address);

        await expect(tx)
          .to.emit(registry, "TransferConfirmed")
          .withArgs(landId, seller.address);
      });

      it("Should revert if non-owner tries to initiate", async function () {
        const { registry, buyer, stranger, landId } = await loadFixture(
          registeredAndVerifiedFixture
        );

        await expect(
          registry.connect(stranger).initiateTransfer(landId, buyer.address)
        )
          .to.be.revertedWithCustomError(registry, "NotLandOwner")
          .withArgs(landId, stranger.address);
      });

      it("Should revert if land is not verified", async function () {
        const { registry, seller, buyer } = await loadFixture(deployFixture);

        // Register but don't verify
        await registry
          .connect(seller)
          .registerLand(SAMPLE_LOCATION, SAMPLE_AREA, SAMPLE_IPFS);

        await expect(
          registry.connect(seller).initiateTransfer(1n, buyer.address)
        )
          .to.be.revertedWithCustomError(registry, "LandNotVerified")
          .withArgs(1n);
      });

      it("Should revert if buyer is zero address", async function () {
        const { registry, seller, landId } = await loadFixture(
          registeredAndVerifiedFixture
        );

        await expect(
          registry
            .connect(seller)
            .initiateTransfer(landId, ethers.ZeroAddress)
        ).to.be.revertedWithCustomError(registry, "InvalidBuyerAddress");
      });

      it("Should revert if buyer is the seller themselves", async function () {
        const { registry, seller, landId } = await loadFixture(
          registeredAndVerifiedFixture
        );

        await expect(
          registry
            .connect(seller)
            .initiateTransfer(landId, seller.address)
        ).to.be.revertedWithCustomError(registry, "CannotTransferToSelf");
      });

      it("Should revert if a transfer is already active", async function () {
        const { registry, seller, buyer, stranger, landId } = await loadFixture(
          registeredAndVerifiedFixture
        );

        await registry.connect(seller).initiateTransfer(landId, buyer.address);

        await expect(
          registry
            .connect(seller)
            .initiateTransfer(landId, stranger.address)
        )
          .to.be.revertedWithCustomError(registry, "TransferAlreadyActive")
          .withArgs(landId);
      });
    });

    // ─── 5b. Confirmation & Execution ───

    describe("Confirmation & Execution", function () {
      it("Should transfer ownership when buyer confirms", async function () {
        const { registry, seller, buyer, landId } = await loadFixture(
          registeredAndVerifiedFixture
        );

        await registry.connect(seller).initiateTransfer(landId, buyer.address);
        await registry.connect(buyer).confirmTransfer(landId);

        // Verify ownership changed
        const land = await registry.getLand(landId);
        expect(land.owner).to.equal(buyer.address);

        // Verify owner land lists updated
        const sellerLands = await registry.getLandsByOwner(seller.address);
        const buyerLands = await registry.getLandsByOwner(buyer.address);

        expect(sellerLands).to.not.include(landId);
        expect(buyerLands).to.include(landId);
      });

      it("Should emit TransferConfirmed and TransferExecuted events", async function () {
        const { registry, seller, buyer, landId } = await loadFixture(
          registeredAndVerifiedFixture
        );

        await registry.connect(seller).initiateTransfer(landId, buyer.address);

        const tx = registry.connect(buyer).confirmTransfer(landId);

        await expect(tx)
          .to.emit(registry, "TransferConfirmed")
          .withArgs(landId, buyer.address);

        await expect(tx)
          .to.emit(registry, "TransferExecuted")
          .withArgs(landId, seller.address, buyer.address);
      });

      it("Should clear the transfer request after execution", async function () {
        const { registry, seller, buyer, landId } = await loadFixture(
          registeredAndVerifiedFixture
        );

        await registry.connect(seller).initiateTransfer(landId, buyer.address);
        await registry.connect(buyer).confirmTransfer(landId);

        const request = await registry.getTransferRequest(landId);
        expect(request.active).to.be.false;
      });

      it("Should revert if a stranger tries to confirm", async function () {
        const { registry, seller, buyer, stranger, landId } =
          await loadFixture(registeredAndVerifiedFixture);

        await registry.connect(seller).initiateTransfer(landId, buyer.address);

        await expect(
          registry.connect(stranger).confirmTransfer(landId)
        )
          .to.be.revertedWithCustomError(registry, "NotTransferParty")
          .withArgs(landId, stranger.address);
      });

      it("Should revert if seller tries to re-confirm", async function () {
        const { registry, seller, buyer, landId } = await loadFixture(
          registeredAndVerifiedFixture
        );

        await registry.connect(seller).initiateTransfer(landId, buyer.address);

        // Seller is already auto-confirmed from initiation
        await expect(
          registry.connect(seller).confirmTransfer(landId)
        )
          .to.be.revertedWithCustomError(registry, "AlreadyConfirmed")
          .withArgs(landId, seller.address);
      });

      it("Should revert if there is no active transfer", async function () {
        const { registry, buyer, landId } = await loadFixture(
          registeredAndVerifiedFixture
        );

        await expect(
          registry.connect(buyer).confirmTransfer(landId)
        )
          .to.be.revertedWithCustomError(registry, "TransferNotActive")
          .withArgs(landId);
      });
    });

    // ─── 5c. Cancellation ───

    describe("Cancellation", function () {
      it("Should allow seller to cancel a pending transfer", async function () {
        const { registry, seller, buyer, landId } = await loadFixture(
          registeredAndVerifiedFixture
        );

        await registry.connect(seller).initiateTransfer(landId, buyer.address);

        await expect(registry.connect(seller).cancelTransfer(landId))
          .to.emit(registry, "TransferCancelled")
          .withArgs(landId, seller.address);

        const request = await registry.getTransferRequest(landId);
        expect(request.active).to.be.false;
      });

      it("Should allow buyer to cancel a pending transfer", async function () {
        const { registry, seller, buyer, landId } = await loadFixture(
          registeredAndVerifiedFixture
        );

        await registry.connect(seller).initiateTransfer(landId, buyer.address);

        await expect(registry.connect(buyer).cancelTransfer(landId))
          .to.emit(registry, "TransferCancelled")
          .withArgs(landId, buyer.address);

        const request = await registry.getTransferRequest(landId);
        expect(request.active).to.be.false;
      });

      it("Should revert if a stranger tries to cancel", async function () {
        const { registry, seller, buyer, stranger, landId } =
          await loadFixture(registeredAndVerifiedFixture);

        await registry.connect(seller).initiateTransfer(landId, buyer.address);

        await expect(
          registry.connect(stranger).cancelTransfer(landId)
        )
          .to.be.revertedWithCustomError(registry, "NotTransferParty")
          .withArgs(landId, stranger.address);
      });

      it("Should allow a new transfer after cancellation", async function () {
        const { registry, seller, buyer, stranger, landId } =
          await loadFixture(registeredAndVerifiedFixture);

        // Initiate and cancel
        await registry.connect(seller).initiateTransfer(landId, buyer.address);
        await registry.connect(seller).cancelTransfer(landId);

        // Initiate again with a different buyer
        await expect(
          registry.connect(seller).initiateTransfer(landId, stranger.address)
        )
          .to.emit(registry, "TransferInitiated")
          .withArgs(landId, seller.address, stranger.address);
      });
    });
  });

  // ════════════════════════════════════════════
  //  6. Dispute / Freeze
  // ════════════════════════════════════════════

  describe("Dispute / Freeze", function () {
    it("Should allow admin to freeze a land", async function () {
      const { registry, admin, landId } = await loadFixture(
        registeredAndVerifiedFixture
      );

      await expect(
        registry.connect(admin).disputeLand(landId, "Ownership dispute filed")
      )
        .to.emit(registry, "LandDisputed")
        .withArgs(landId, "Ownership dispute filed");

      const land = await registry.getLand(landId);
      expect(land.status).to.equal(STATUS_FROZEN);
    });

    it("Should cancel active transfer when freezing", async function () {
      const { registry, admin, seller, buyer, landId } = await loadFixture(
        registeredAndVerifiedFixture
      );

      await registry.connect(seller).initiateTransfer(landId, buyer.address);

      const tx = registry
        .connect(admin)
        .disputeLand(landId, "Fraud detected");

      // Should emit both TransferCancelled and LandDisputed
      await expect(tx)
        .to.emit(registry, "TransferCancelled")
        .withArgs(landId, seller.address);

      await expect(tx)
        .to.emit(registry, "LandDisputed")
        .withArgs(landId, "Fraud detected");

      // Transfer should be cleared
      const request = await registry.getTransferRequest(landId);
      expect(request.active).to.be.false;
    });

    it("Should block initiateTransfer on frozen land", async function () {
      const { registry, admin, seller, buyer, landId } = await loadFixture(
        registeredAndVerifiedFixture
      );

      await registry.connect(admin).disputeLand(landId, "Dispute");

      await expect(
        registry.connect(seller).initiateTransfer(landId, buyer.address)
      )
        .to.be.revertedWithCustomError(registry, "LandIsFrozen")
        .withArgs(landId);
    });

    it("Should block confirmTransfer on frozen land", async function () {
      const { registry, admin, seller, buyer, landId } = await loadFixture(
        registeredAndVerifiedFixture
      );

      // Initiate transfer first, then freeze
      await registry.connect(seller).initiateTransfer(landId, buyer.address);

      // Admin freezes — this cancels the transfer
      await registry.connect(admin).disputeLand(landId, "Dispute");

      // Buyer tries to confirm the (now-cancelled) transfer on frozen land
      await expect(
        registry.connect(buyer).confirmTransfer(landId)
      ).to.be.revertedWithCustomError(registry, "LandIsFrozen");
    });

    it("Should block verifyLand on frozen land", async function () {
      const { registry, admin, inspector, seller } =
        await loadFixture(deployFixture);

      // Register but don't verify
      await registry
        .connect(seller)
        .registerLand(SAMPLE_LOCATION, SAMPLE_AREA, SAMPLE_IPFS);

      // Freeze it
      await registry.connect(admin).disputeLand(1n, "Suspicious documents");

      await expect(
        registry.connect(inspector).verifyLand(1n)
      )
        .to.be.revertedWithCustomError(registry, "LandIsFrozen")
        .withArgs(1n);
    });

    it("Should allow admin to unfreeze a frozen land", async function () {
      const { registry, admin, landId } = await loadFixture(
        registeredAndVerifiedFixture
      );

      await registry.connect(admin).disputeLand(landId, "Dispute");

      await expect(registry.connect(admin).unfreezeLand(landId))
        .to.emit(registry, "LandUnfrozen")
        .withArgs(landId);

      const land = await registry.getLand(landId);
      expect(land.status).to.equal(STATUS_VERIFIED);
    });

    it("Should allow transfers again after unfreezing", async function () {
      const { registry, admin, seller, buyer, landId } = await loadFixture(
        registeredAndVerifiedFixture
      );

      // Freeze and unfreeze
      await registry.connect(admin).disputeLand(landId, "Dispute");
      await registry.connect(admin).unfreezeLand(landId);

      // Full transfer flow should work
      await registry.connect(seller).initiateTransfer(landId, buyer.address);
      await registry.connect(buyer).confirmTransfer(landId);

      const land = await registry.getLand(landId);
      expect(land.owner).to.equal(buyer.address);
    });

    it("Should revert if non-admin tries to freeze", async function () {
      const { registry, stranger, landId } = await loadFixture(
        registeredAndVerifiedFixture
      );

      await expect(
        registry.connect(stranger).disputeLand(landId, "Trying to freeze")
      ).to.be.revertedWithCustomError(
        registry,
        "AccessControlUnauthorizedAccount"
      );
    });

    it("Should revert if non-admin tries to unfreeze", async function () {
      const { registry, admin, stranger, landId } = await loadFixture(
        registeredAndVerifiedFixture
      );

      await registry.connect(admin).disputeLand(landId, "Dispute");

      await expect(
        registry.connect(stranger).unfreezeLand(landId)
      ).to.be.revertedWithCustomError(
        registry,
        "AccessControlUnauthorizedAccount"
      );
    });

    it("Should revert if land is already frozen", async function () {
      const { registry, admin, landId } = await loadFixture(
        registeredAndVerifiedFixture
      );

      await registry.connect(admin).disputeLand(landId, "First dispute");

      await expect(
        registry.connect(admin).disputeLand(landId, "Second dispute")
      )
        .to.be.revertedWithCustomError(registry, "LandAlreadyFrozen")
        .withArgs(landId);
    });

    it("Should revert unfreeze if land is not frozen", async function () {
      const { registry, admin, landId } = await loadFixture(
        registeredAndVerifiedFixture
      );

      await expect(registry.connect(admin).unfreezeLand(landId))
        .to.be.revertedWithCustomError(registry, "LandNotFrozen")
        .withArgs(landId);
    });
  });

  // ════════════════════════════════════════════
  //  7. View Functions
  // ════════════════════════════════════════════

  describe("View Functions", function () {
    it("Should revert getLand for non-existent land ID", async function () {
      const { registry } = await loadFixture(deployFixture);

      await expect(registry.getLand(999n))
        .to.be.revertedWithCustomError(registry, "LandDoesNotExist")
        .withArgs(999n);
    });

    it("Should return empty array for address with no lands", async function () {
      const { registry, stranger } = await loadFixture(deployFixture);

      const lands = await registry.getLandsByOwner(stranger.address);
      expect(lands.length).to.equal(0);
    });

    it("Should update getLandsByOwner after transfer", async function () {
      const { registry, seller, buyer, landId } = await loadFixture(
        registeredAndVerifiedFixture
      );

      // Before transfer
      let sellerLands = await registry.getLandsByOwner(seller.address);
      expect(sellerLands).to.include(landId);

      // Execute transfer
      await registry.connect(seller).initiateTransfer(landId, buyer.address);
      await registry.connect(buyer).confirmTransfer(landId);

      // After transfer
      sellerLands = await registry.getLandsByOwner(seller.address);
      const buyerLands = await registry.getLandsByOwner(buyer.address);

      expect(sellerLands).to.not.include(landId);
      expect(buyerLands).to.include(landId);
    });

    it("Should return correct getTransferRequest for non-existent land", async function () {
      const { registry } = await loadFixture(deployFixture);

      await expect(registry.getTransferRequest(999n))
        .to.be.revertedWithCustomError(registry, "LandDoesNotExist")
        .withArgs(999n);
    });
  });
});
