import { useState, useEffect, useCallback } from "react";
import { useWallet } from "../hooks/useWallet";
import ConstellationGrid from "../components/ui/constellation-grid";
import { DashboardHeader } from "../components/ui/dashboard-header";
import { PropertyList, type LandProperty } from "../components/ui/property-list";
import { PendingTransfers, type EnrichedTransfer } from "../components/ui/pending-transfers";
import { VerifyLand } from "../components/ui/verify-land";
import { DisputesView } from "../components/ui/disputes-view";
import { InspectorView } from "../components/ui/inspector-view";
import { TextScramble } from "../components/ui/text-scramble";
import { TextMarquee } from "../components/ui/text-marquee";
import { ethers } from "ethers";

export default function Home() {
  const { account, network, contract, error, isConnecting, connectMetaMask, disconnect } = useWallet();

  // Dashboard Stats State
  const [totalLands, setTotalLands] = useState<number>(0);
  const [myLandsCount, setMyLandsCount] = useState<number>(0);
  const [myLands, setMyLands] = useState<LandProperty[]>([]);
  const [pendingTransfers, setPendingTransfers] = useState<EnrichedTransfer[]>([]);
  const [frozenLands, setFrozenLands] = useState<LandProperty[]>([]);
  const [unverifiedLands, setUnverifiedLands] = useState<LandProperty[]>([]);
  const [isLoadingLands, setIsLoadingLands] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isInspector, setIsInspector] = useState(false);

  // View State (when disconnected)
  const [landingView, setLandingView] = useState<'home' | 'verify'>('home');
  // View State (when connected)
  const [currentTab, setCurrentTab] = useState<'dashboard' | 'disputes' | 'inspector' | 'my-properties'>('dashboard');

  // Modal & Form State
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [location, setLocation] = useState("");
  const [area, setArea] = useState("");
  const [ipfsHash, setIpfsHash] = useState("");

  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [transferLandId, setTransferLandId] = useState<number | null>(null);
  const [transferBuyerAddress, setTransferBuyerAddress] = useState("");

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingLandId, setEditingLandId] = useState<number | null>(null);
  const [editLocation, setEditLocation] = useState("");
  const [editArea, setEditArea] = useState("");
  const [editIpfsHash, setEditIpfsHash] = useState("");

  // Transaction State
  const [txStatus, setTxStatus] = useState<'idle' | 'confirming' | 'mining' | 'success' | 'error'>('idle');
  const [txError, setTxError] = useState("");

  const [isVerifying, setIsVerifying] = useState(false);
  const [verifyingLandId, setVerifyingLandId] = useState<number | null>(null);

  const fetchDashboardStats = useCallback(async () => {
    if (!contract || !account) return;
    setIsLoadingLands(true);
    try {
      const total = await contract.totalLands();
      const myLandIds: bigint[] = await contract.getLandsByOwner(account);
      setTotalLands(Number(total));
      setMyLandsCount(myLandIds.length);

      // Fetch all transfers and frozen lands
      const totalNum = Number(total);
      const allTransfers = [];
      const frozen: LandProperty[] = [];
      
      // Check admin role
      const adminRole = ethers.ZeroHash;
      const isUserAdmin = await contract.hasRole(adminRole, account);
      setIsAdmin(isUserAdmin);

      // Check inspector role
      const inspectorRole = ethers.id("INSPECTOR_ROLE");
      const isUserInspector = await contract.hasRole(inspectorRole, account);
      setIsInspector(isUserInspector);

      const unverified: LandProperty[] = [];

      for (let i = 1; i <= totalNum; i++) {
        const req = await contract.getTransferRequest(i);
        if (req.active && (req.from.toLowerCase() === account.toLowerCase() || req.to.toLowerCase() === account.toLowerCase())) {
          allTransfers.push({ id: i, req });
        }
        
        const land = await contract.getLand(i);
        if (Number(land.status) === 2) {
          frozen.push({
            id: Number(land.id),
            location: land.location,
            area: Number(land.area),
            ipfsHash: land.ipfsHash,
            status: Number(land.status),
            hasActiveTransfer: req.active,
          });
        }
        
        if (Number(land.status) === 0) {
          unverified.push({
            id: Number(land.id),
            location: land.location,
            area: Number(land.area),
            ipfsHash: land.ipfsHash,
            status: Number(land.status),
          });
        }
      }
      setFrozenLands(frozen);
      setUnverifiedLands(unverified);

      // Fetch full details for each owned land
      const lands: LandProperty[] = await Promise.all(
        myLandIds.map(async (id) => {
          const land = await contract.getLand(id);
          const req = await contract.getTransferRequest(id);
          return {
            id: Number(land.id),
            location: land.location,
            area: Number(land.area),
            ipfsHash: land.ipfsHash,
            status: Number(land.status),
            hasActiveTransfer: req.active,
          };
        })
      );
      setMyLands(lands);

      // Fetch land details for the pending transfers
      const enrichedTransfers: EnrichedTransfer[] = await Promise.all(
        allTransfers.map(async ({ id, req }) => {
          const land = await contract.getLand(id);
          return {
            landId: id,
            from: req.from,
            to: req.to,
            sellerConfirmed: req.sellerConfirmed,
            buyerConfirmed: req.buyerConfirmed,
            active: req.active,
            land: {
              id: Number(land.id),
              location: land.location,
              area: Number(land.area),
              ipfsHash: land.ipfsHash,
              status: Number(land.status),
            }
          };
        })
      );
      setPendingTransfers(enrichedTransfers);
    } catch (err) {
      console.error("Error fetching stats:", err);
    } finally {
      setIsLoadingLands(false);
    }
  }, [contract, account]);

  useEffect(() => {
    fetchDashboardStats();
  }, [fetchDashboardStats]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contract) return;

    try {
      setTxStatus('confirming');
      setTxError("");
      
      const areaNum = Number(area);
      if (isNaN(areaNum) || areaNum <= 0) {
        throw new Error("Area must be a positive number.");
      }

      // Call the contract
      const tx = await contract.registerLand(location, areaNum, ipfsHash);
      
      setTxStatus('mining');
      await tx.wait(); // Wait for transaction to be mined

      setTxStatus('success');
      // Refresh stats
      fetchDashboardStats();
      
      // Close modal after a short delay
      setTimeout(() => {
        setIsRegisterModalOpen(false);
        setTxStatus('idle');
        setLocation("");
        setArea("");
        setIpfsHash("");
      }, 2000);
    } catch (err: any) {
      console.error(err);
      setTxStatus('error');
      // Gracefully handle error messages
      if (err.info?.error?.message) {
        setTxError(err.info.error.message);
      } else if (err.reason) {
        setTxError(err.reason);
      } else {
        setTxError(err.message || "An unknown error occurred.");
      }
    }
  };

  const handleUpdateLand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contract || editingLandId === null) return;

    try {
      setTxStatus('confirming');
      setTxError("");
      
      const areaNum = Number(editArea);
      if (isNaN(areaNum) || areaNum <= 0) {
        throw new Error("Area must be a positive number.");
      }

      // Call the contract
      const tx = await contract.updateLandDetails(editingLandId, editLocation, areaNum, editIpfsHash);
      
      setTxStatus('mining');
      await tx.wait(); // Wait for transaction to be mined

      setTxStatus('success');
      // Refresh stats
      fetchDashboardStats();
      
      // Close modal after a short delay
      setTimeout(() => {
        setIsEditModalOpen(false);
        setTxStatus('idle');
        setEditingLandId(null);
        setEditLocation("");
        setEditArea("");
        setEditIpfsHash("");
      }, 2000);
    } catch (err: any) {
      console.error(err);
      setTxStatus('error');
      // Gracefully handle error messages
      if (err.info?.error?.message) {
        setTxError(err.info.error.message);
      } else if (err.reason) {
        setTxError(err.reason);
      } else {
        setTxError(err.message || "An unknown error occurred.");
      }
    }
  };

  const handleInitiateTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contract || transferLandId === null) return;

    try {
      setTxStatus('confirming');
      setTxError("");
      
      const tx = await contract.initiateTransfer(transferLandId, transferBuyerAddress);
      
      setTxStatus('mining');
      await tx.wait();

      setTxStatus('success');
      fetchDashboardStats();
      
      setTimeout(() => {
        setIsTransferModalOpen(false);
        setTxStatus('idle');
        setTransferLandId(null);
        setTransferBuyerAddress("");
      }, 2000);
    } catch (err: any) {
      console.error(err);
      setTxStatus('error');
      if (err.info?.error?.message) {
        setTxError(err.info.error.message);
      } else if (err.reason) {
        setTxError(err.reason);
      } else {
        setTxError(err.message || "An unknown error occurred.");
      }
    }
  };

  const handleConfirmTransfer = async (landId: number) => {
    if (!contract) return;
    try {
      setTxStatus('confirming');
      const tx = await contract.confirmTransfer(landId);
      setTxStatus('mining');
      await tx.wait();
      setTxStatus('success');
      fetchDashboardStats();
      setTimeout(() => setTxStatus('idle'), 2000);
    } catch (err: any) {
      console.error(err);
      alert(err.reason || err.message || "Failed to confirm transfer");
      setTxStatus('idle');
    }
  };

  const handleCancelTransfer = async (landId: number) => {
    if (!contract) return;
    try {
      setTxStatus('confirming');
      const tx = await contract.cancelTransfer(landId);
      setTxStatus('mining');
      await tx.wait();
      setTxStatus('success');
      fetchDashboardStats();
      setTimeout(() => setTxStatus('idle'), 2000);
    } catch (err: any) {
      console.error(err);
      alert(err.reason || err.message || "Failed to cancel transfer");
      setTxStatus('idle');
    }
  };

  const handleFreezeLand = async (landId: number, reason: string) => {
    if (!contract) return;
    try {
      setTxStatus('confirming');
      const tx = await contract.disputeLand(landId, reason);
      setTxStatus('mining');
      await tx.wait();
      setTxStatus('success');
      fetchDashboardStats();
      setTimeout(() => setTxStatus('idle'), 2000);
    } catch (err: any) {
      console.error(err);
      alert(err.reason || err.message || "Failed to freeze land");
      setTxStatus('idle');
    }
  };

  const handleVerifyLand = async (landId: number) => {
    if (!contract) return;
    try {
      setIsVerifying(true);
      setVerifyingLandId(landId);
      const tx = await contract.verifyLand(landId);
      await tx.wait();
      fetchDashboardStats();
    } catch (err: any) {
      console.error(err);
      alert(err.reason || err.message || "Failed to verify land");
    } finally {
      setIsVerifying(false);
      setVerifyingLandId(null);
    }
  };

  const handleUnfreezeLand = async (landId: number) => {
    if (!contract) return;
    try {
      setTxStatus('confirming');
      const tx = await contract.unfreezeLand(landId);
      setTxStatus('mining');
      await tx.wait();
      setTxStatus('success');
      fetchDashboardStats();
      setTimeout(() => setTxStatus('idle'), 2000);
    } catch (err: any) {
      console.error(err);
      alert(err.reason || err.message || "Failed to unfreeze land");
      setTxStatus('idle');
    }
  };

  // 1. Landing Page (Disconnected)
  if (!account) {
    return (
      <ConstellationGrid>
        {landingView === 'home' ? (
          <div className="flex flex-col items-center justify-center pointer-events-none p-6">
            <h1 className="text-5xl md:text-7xl font-display font-black text-white tracking-tight text-center mb-6 drop-shadow-2xl">
              <TextScramble as="span" duration={1.0} speed={0.04}>
                Land Registry
              </TextScramble>{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-cyan-400">
                <TextScramble as="span" duration={1.0} speed={0.04}>
                  DApp
                </TextScramble>
              </span>
            </h1>
            <p className="max-w-2xl text-center text-slate-300 text-lg md:text-xl mb-10 drop-shadow-md">
              Secure, immutable, and transparent real estate ownership powered by the blockchain.
            </p>
            
            <div className="flex flex-col items-center gap-4 pointer-events-auto">
              <div className="flex flex-col sm:flex-row gap-4">
                <button 
                  onClick={connectMetaMask}
                  disabled={isConnecting}
                  className="px-8 py-4 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-full shadow-[0_0_40px_-10px_rgba(37,99,235,0.5)] hover:shadow-[0_0_60px_-15px_rgba(37,99,235,0.7)] transition-all duration-300 transform hover:scale-105"
                >
                  {isConnecting ? "Connecting..." : "Connect MetaMask"}
                </button>
              </div>

              <button
                onClick={() => setLandingView('verify')}
                className="text-slate-400 hover:text-white underline underline-offset-4 text-sm mt-2 transition-colors"
              >
                Or Verify a Land Record (Public Lookup)
              </button>
            </div>

            <div className="mt-10 opacity-60 pointer-events-none">
              <TextMarquee
                prefix={<span className="text-sm font-semibold text-slate-500 mr-1">Features /</span>}
                height={90}
                speed={1.2}
                className="text-sm font-bold text-slate-300"
              >
                <span>Secure Ownership</span>
                <span>Immutable Records</span>
                <span>Dual-Consent Transfers</span>
                <span>Instant Verification</span>
              </TextMarquee>
            </div>

            {error && (
              <div className="mt-6 pointer-events-auto max-w-md bg-red-500/10 border border-red-500/20 text-red-400 px-6 py-4 rounded-xl text-center backdrop-blur-sm">
                {error === 'NO_WALLET' ? (
                  <>
                    <p className="font-semibold mb-2">No wallet detected</p>
                    <p className="text-sm text-red-300">
                      You need MetaMask to use this app.{" "}
                      <a
                        href="https://metamask.io/download"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline underline-offset-2 text-red-200 hover:text-white transition-colors"
                      >
                        Install MetaMask →
                      </a>
                    </p>
                  </>
                ) : (
                  error
                )}
              </div>
            )}
          </div>
        ) : (
          <VerifyLand onBack={() => setLandingView('home')} />
        )}
      </ConstellationGrid>
    );
  }

  // 2. Dashboard View (Connected)
  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col">
      <DashboardHeader
        account={account}
        network={network}
        totalLands={totalLands}
        myLandsCount={myLandsCount}
        pendingTransfers={pendingTransfers.length}
        currentTab={currentTab}
        onTabChange={setCurrentTab}
        onRegisterClick={() => setIsRegisterModalOpen(true)}
        onDisconnect={disconnect}
        isAdmin={isAdmin}
        isInspector={isInspector}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 py-8 relative">
        {(txStatus === 'confirming' || txStatus === 'mining') && (
          <div className="absolute top-0 left-0 right-0 z-50 flex justify-center mt-8 pointer-events-none">
            <div className="bg-blue-900/40 border border-blue-500/30 text-blue-200 px-6 py-3 rounded-full shadow-[0_0_30px_-5px_rgba(59,130,246,0.3)] font-medium animate-pulse backdrop-blur-md flex items-center gap-3">
              <div className="w-4 h-4 rounded-full border-2 border-blue-400 border-t-transparent animate-spin" />
              {txStatus === 'confirming' ? 'Please confirm in MetaMask...' : 'Transaction mining...'}
            </div>
          </div>
        )}

        {currentTab === 'dashboard' ? (
          <div className="flex flex-col gap-12">
            <PendingTransfers 
              transfers={pendingTransfers}
              account={account}
              onAccept={handleConfirmTransfer}
              onCancel={handleCancelTransfer}
            />

            <PropertyList 
              properties={myLands} 
              isLoading={isLoadingLands}
              onRegisterClick={() => setIsRegisterModalOpen(true)}
              onRefresh={fetchDashboardStats}
              onTransferClick={(id) => {
                setTransferLandId(id);
                setIsTransferModalOpen(true);
                setTxStatus('idle');
                setTxError("");
              }}
              onEditClick={(land) => {
                setEditingLandId(land.id);
                setEditLocation(land.location);
                setEditArea(land.area.toString());
                setEditIpfsHash(land.ipfsHash);
                setIsEditModalOpen(true);
                setTxStatus('idle');
                setTxError("");
              }}
            />
          </div>
        ) : currentTab === 'disputes' ? (
          <DisputesView 
            isAdmin={isAdmin}
            frozenLands={frozenLands}
            onFreezeLand={handleFreezeLand}
            onUnfreezeLand={handleUnfreezeLand}
            isProcessing={txStatus === 'confirming' || txStatus === 'mining'}
          />
        ) : (
          <InspectorView 
            isInspector={isInspector}
            unverifiedLands={unverifiedLands}
            onVerifyLand={handleVerifyLand}
            isVerifying={isVerifying}
            verifyingLandId={verifyingLandId}
          />
        )}

        {isEditModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
            <div className="bg-slate-900/90 border border-slate-800/50 rounded-3xl w-full max-w-md overflow-hidden shadow-[0_0_50px_-12px_rgba(0,0,0,0.5)] backdrop-blur-xl">
              <div className="p-6 border-b border-white/5 flex justify-between items-center bg-slate-900/50">
                <h3 className="text-xl font-bold text-white">Edit Land Details</h3>
                <button 
                  onClick={() => setIsEditModalOpen(false)}
                  disabled={txStatus === 'confirming' || txStatus === 'mining'}
                  className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-800/50 text-slate-400 hover:text-white hover:bg-slate-700 disabled:opacity-50 transition-all"
                >
                  ✕
                </button>
              </div>
              
              <form onSubmit={handleUpdateLand} className="p-8 flex flex-col gap-5">
                {txStatus === 'success' ? (
                  <div className="p-6 bg-green-500/10 border border-green-500/20 text-green-400 rounded-2xl text-center shadow-[0_0_30px_-10px_rgba(34,197,94,0.2)]">
                    <div className="text-4xl mb-3">✨</div>
                    <div className="font-bold text-lg mb-1">Success!</div>
                    <div>Land updated successfully.</div>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-col gap-1.5">
                      <label className="text-sm font-semibold text-slate-300">Location / Description</label>
                      <input 
                        required
                        type="text" 
                        value={editLocation}
                        onChange={e => setEditLocation(e.target.value)}
                        disabled={txStatus !== 'idle' && txStatus !== 'error'}
                        placeholder="e.g. 123 Blockchain Ave"
                        className="w-full bg-slate-950/50 border border-slate-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50 transition-all placeholder:text-slate-600"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label className="text-sm font-semibold text-slate-300">Area (sq meters)</label>
                      <input 
                        required
                        type="number" 
                        min="1"
                        value={editArea}
                        onChange={e => setEditArea(e.target.value)}
                        disabled={txStatus !== 'idle' && txStatus !== 'error'}
                        placeholder="e.g. 500"
                        className="w-full bg-slate-950/50 border border-slate-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50 transition-all placeholder:text-slate-600"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label className="text-sm font-semibold text-slate-300">IPFS Hash (Documents)</label>
                      <input 
                        required
                        type="text" 
                        value={editIpfsHash}
                        onChange={e => setEditIpfsHash(e.target.value)}
                        disabled={txStatus !== 'idle' && txStatus !== 'error'}
                        placeholder="Qm..."
                        className="w-full font-mono bg-slate-950/50 border border-slate-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50 transition-all placeholder:text-slate-600"
                      />
                    </div>
                    
                    {txStatus === 'error' && (
                      <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl text-sm break-words">
                        {txError}
                      </div>
                    )}

                    <button 
                      type="submit"
                      disabled={txStatus === 'confirming' || txStatus === 'mining'}
                      className="mt-4 w-full h-12 bg-white hover:bg-slate-200 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-slate-950 font-bold rounded-xl transition-all shadow-[0_0_20px_-5px_rgba(255,255,255,0.3)] hover:shadow-[0_0_30px_-5px_rgba(255,255,255,0.5)] disabled:shadow-none flex justify-center items-center"
                    >
                      {txStatus === 'idle' || txStatus === 'error' ? 'Submit Update' : 
                       txStatus === 'confirming' ? 'Confirm in MetaMask...' : 
                       'Mining Transaction...'}
                    </button>
                  </>
                )}
              </form>
            </div>
          </div>
        )}

        {isRegisterModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
            <div className="bg-slate-900/90 border border-slate-800/50 rounded-3xl w-full max-w-md overflow-hidden shadow-[0_0_50px_-12px_rgba(0,0,0,0.5)] backdrop-blur-xl">
              <div className="p-6 border-b border-white/5 flex justify-between items-center bg-slate-900/50">
                <h3 className="text-xl font-bold text-white">Register New Land</h3>
                <button 
                  onClick={() => setIsRegisterModalOpen(false)}
                  disabled={txStatus === 'confirming' || txStatus === 'mining'}
                  className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-800/50 text-slate-400 hover:text-white hover:bg-slate-700 disabled:opacity-50 transition-all"
                >
                  ✕
                </button>
              </div>
              
              <form onSubmit={handleRegister} className="p-8 flex flex-col gap-5">
                {txStatus === 'success' ? (
                  <div className="p-6 bg-green-500/10 border border-green-500/20 text-green-400 rounded-2xl text-center shadow-[0_0_30px_-10px_rgba(34,197,94,0.2)]">
                    <div className="text-4xl mb-3">✨</div>
                    <div className="font-bold text-lg mb-1">Success!</div>
                    <div>Land registered successfully.</div>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-col gap-1.5">
                      <label className="text-sm font-semibold text-slate-300">Location / Description</label>
                      <input 
                        required
                        type="text" 
                        value={location}
                        onChange={e => setLocation(e.target.value)}
                        disabled={txStatus !== 'idle' && txStatus !== 'error'}
                        placeholder="e.g. 123 Blockchain Ave"
                        className="w-full bg-slate-950/50 border border-slate-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50 transition-all placeholder:text-slate-600"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label className="text-sm font-semibold text-slate-300">Area (sq meters)</label>
                      <input 
                        required
                        type="number" 
                        min="1"
                        value={area}
                        onChange={e => setArea(e.target.value)}
                        disabled={txStatus !== 'idle' && txStatus !== 'error'}
                        placeholder="e.g. 500"
                        className="w-full bg-slate-950/50 border border-slate-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50 transition-all placeholder:text-slate-600"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label className="text-sm font-semibold text-slate-300">IPFS Hash (Documents)</label>
                      <input 
                        required
                        type="text" 
                        value={ipfsHash}
                        onChange={e => setIpfsHash(e.target.value)}
                        disabled={txStatus !== 'idle' && txStatus !== 'error'}
                        placeholder="Qm..."
                        className="w-full font-mono bg-slate-950/50 border border-slate-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50 transition-all placeholder:text-slate-600"
                      />
                    </div>
                    
                    {txStatus === 'error' && (
                      <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl text-sm break-words">
                        {txError}
                      </div>
                    )}

                    <button 
                      type="submit"
                      disabled={txStatus === 'confirming' || txStatus === 'mining'}
                      className="mt-4 w-full h-12 bg-white hover:bg-slate-200 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-slate-950 font-bold rounded-xl transition-all shadow-[0_0_20px_-5px_rgba(255,255,255,0.3)] hover:shadow-[0_0_30px_-5px_rgba(255,255,255,0.5)] disabled:shadow-none flex justify-center items-center"
                    >
                      {txStatus === 'idle' || txStatus === 'error' ? 'Submit Registration' : 
                       txStatus === 'confirming' ? 'Confirm in MetaMask...' : 
                       'Mining Transaction...'}
                    </button>
                  </>
                )}
              </form>
            </div>
          </div>
        )}

        {isTransferModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
            <div className="bg-slate-900/90 border border-slate-800/50 rounded-3xl w-full max-w-md overflow-hidden shadow-[0_0_50px_-12px_rgba(0,0,0,0.5)] backdrop-blur-xl">
              <div className="p-6 border-b border-white/5 flex justify-between items-center bg-slate-900/50">
                <h3 className="text-xl font-bold text-white">Transfer Property</h3>
                <button 
                  onClick={() => setIsTransferModalOpen(false)}
                  disabled={txStatus === 'confirming' || txStatus === 'mining'}
                  className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-800/50 text-slate-400 hover:text-white hover:bg-slate-700 disabled:opacity-50 transition-all"
                >
                  ✕
                </button>
              </div>
              
              <form onSubmit={handleInitiateTransfer} className="p-8 flex flex-col gap-5">
                {txStatus === 'success' ? (
                  <div className="p-6 bg-green-500/10 border border-green-500/20 text-green-400 rounded-2xl text-center shadow-[0_0_30px_-10px_rgba(34,197,94,0.2)]">
                    <div className="text-4xl mb-3">✨</div>
                    <div className="font-bold text-lg mb-1">Transfer Initiated!</div>
                    <div>The buyer will need to confirm this transfer.</div>
                  </div>
                ) : (
                  <>
                    <div className="text-sm text-slate-300 mb-2 p-4 bg-blue-500/10 border border-blue-500/20 rounded-xl leading-relaxed">
                      Initiating transfer for Land ID <span className="font-mono font-bold text-white">#{transferLandId}</span>. The buyer will need to confirm this transfer.
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label className="text-sm font-semibold text-slate-300">Buyer Wallet Address</label>
                      <input 
                        required
                        type="text" 
                        value={transferBuyerAddress}
                        onChange={e => setTransferBuyerAddress(e.target.value)}
                        disabled={txStatus !== 'idle' && txStatus !== 'error'}
                        placeholder="0x..."
                        className="w-full font-mono bg-slate-950/50 border border-slate-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50 transition-all placeholder:text-slate-600"
                      />
                    </div>
                    
                    {txStatus === 'error' && (
                      <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl text-sm break-words">
                        {txError}
                      </div>
                    )}

                    <button 
                      type="submit"
                      disabled={txStatus === 'confirming' || txStatus === 'mining'}
                      className="mt-4 w-full h-12 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-white font-bold rounded-xl transition-all shadow-[0_0_20px_-5px_rgba(37,99,235,0.4)] disabled:shadow-none flex justify-center items-center"
                    >
                      {txStatus === 'idle' || txStatus === 'error' ? 'Initiate Transfer' : 
                       txStatus === 'confirming' ? 'Confirm in MetaMask...' : 
                       'Mining Transaction...'}
                    </button>
                  </>
                )}
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
