import { useState, useEffect, useCallback } from "react";
import { useWallet } from "../hooks/useWallet";
import ConstellationGrid from "../components/ui/constellation-grid";
import { TextScramble } from "../components/ui/text-scramble";
import { DisputesView } from "../components/ui/disputes-view";
import { InspectorView } from "../components/ui/inspector-view";
import { ethers } from "ethers";
import type { LandProperty } from "../components/ui/property-list";
import { ShieldAlert } from "lucide-react";

export default function Admin() {
  const { account, contract, error, isConnecting, connectMetaMask, disconnect } = useWallet();

  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [frozenLands, setFrozenLands] = useState<LandProperty[]>([]);
  const [unverifiedLands, setUnverifiedLands] = useState<LandProperty[]>([]);
  
  const [txStatus, setTxStatus] = useState<'idle' | 'confirming' | 'mining' | 'error' | 'success'>('idle');
  const [txError, setTxError] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [verifyingLandId, setVerifyingLandId] = useState<number | null>(null);

  const [currentTab, setCurrentTab] = useState<'disputes' | 'inspector'>('disputes');

  const fetchAdminData = useCallback(async () => {
    if (!contract || !account) return;

    try {
      // Check admin role
      const adminRole = ethers.ZeroHash;
      const isUserAdmin = await contract.hasRole(adminRole, account);
      setIsAdmin(isUserAdmin);

      if (isUserAdmin) {
        const total = await contract.totalLands();
        const totalNum = Number(total);
        const frozen: LandProperty[] = [];
        const unverified: LandProperty[] = [];

        for (let i = 1; i <= totalNum; i++) {
          const req = await contract.getTransferRequest(i);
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
      }
    } catch (err) {
      console.error("Error fetching admin data:", err);
    }
  }, [contract, account]);

  useEffect(() => {
    fetchAdminData();
  }, [fetchAdminData]);

  // Handlers for Freeze/Unfreeze
  const handleFreezeLand = async (landId: number, reason: string) => {
    if (!contract) return;
    try {
      setTxStatus('confirming');
      setTxError("");
      const tx = await contract.disputeLand(landId, reason);
      setTxStatus('mining');
      await tx.wait();
      setTxStatus('success');
      fetchAdminData();
    } catch (err: any) {
      console.error(err);
      setTxStatus('error');
      setTxError(err.reason || err.message || "Transaction failed");
    }
  };

  const handleUnfreezeLand = async (landId: number) => {
    if (!contract) return;
    try {
      setTxStatus('confirming');
      setTxError("");
      const tx = await contract.unfreezeLand(landId);
      setTxStatus('mining');
      await tx.wait();
      setTxStatus('success');
      fetchAdminData();
    } catch (err: any) {
      console.error(err);
      setTxStatus('error');
      setTxError(err.reason || err.message || "Transaction failed");
    }
  };

  // Handler for Verify
  const handleVerifyLand = async (landId: number) => {
    if (!contract) return;
    try {
      setIsVerifying(true);
      setVerifyingLandId(landId);
      setTxError("");
      const tx = await contract.verifyLand(landId);
      await tx.wait();
      fetchAdminData();
    } catch (err: any) {
      console.error(err);
      setTxError(err.reason || err.message || "Verification failed");
    } finally {
      setIsVerifying(false);
      setVerifyingLandId(null);
    }
  };

  if (!account) {
    return (
      <ConstellationGrid>
        <div className="flex flex-col items-center justify-center p-6 w-full max-w-2xl mx-auto h-screen z-10 relative pointer-events-none">
          <h1 className="text-5xl md:text-6xl font-display font-black text-white tracking-tight text-center mb-6 drop-shadow-2xl">
            <TextScramble as="span" duration={0.8} speed={0.04}>
              Government Admin Portal
            </TextScramble>
          </h1>
          <p className="max-w-xl text-center text-slate-300 text-lg mb-10 drop-shadow-md">
            Authorized access only. Connect your administrative wallet to manage disputes and verify registry entries.
          </p>
          
          <div className="flex flex-col items-center gap-4 pointer-events-auto">
            <div className="flex flex-col sm:flex-row gap-4">
              <button 
                onClick={connectMetaMask}
                disabled={isConnecting}
                className="px-8 py-4 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-full shadow-[0_0_40px_-10px_rgba(37,99,235,0.5)] transition-all duration-300 transform hover:scale-105"
              >
                {isConnecting ? "Connecting..." : "Connect MetaMask"}
              </button>
            </div>
          </div>

          {error && (
            <div className="mt-6 pointer-events-auto max-w-md bg-red-500/10 border border-red-500/20 text-red-400 px-6 py-4 rounded-xl text-center backdrop-blur-sm">
              <p className="font-semibold mb-2">Connection Error</p>
              <p className="text-sm text-red-300">{error === 'NO_WALLET' ? 'No wallet detected' : error}</p>
            </div>
          )}
        </div>
      </ConstellationGrid>
    );
  }

  // Connected but role check is in progress
  if (isAdmin === null) {
    return (
      <ConstellationGrid>
        <div className="flex justify-center items-center h-screen z-10 relative">
          <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
        </div>
      </ConstellationGrid>
    );
  }

  // Not an admin
  if (isAdmin === false) {
    return (
      <ConstellationGrid>
        <div className="flex flex-col items-center justify-center p-6 w-full max-w-md mx-auto h-screen z-10 relative">
          <div className="bg-red-500/10 p-8 rounded-2xl border border-red-500/20 w-full backdrop-blur-xl shadow-2xl flex flex-col items-center">
            <ShieldAlert className="w-16 h-16 text-red-500 mb-6" />
            <h2 className="text-2xl font-display font-bold text-white mb-2">Access Denied</h2>
            <p className="text-slate-300 text-center mb-6">
              This wallet is not registered as an admin.
            </p>
            <button
              onClick={disconnect}
              className="px-6 py-3 w-full bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl border border-slate-700 transition-colors"
            >
              Disconnect Wallet
            </button>
          </div>
        </div>
      </ConstellationGrid>
    );
  }

  // Logged in as Admin
  return (
    <div className="min-h-screen bg-[#020617] text-slate-200">
      <div className="fixed inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-[#020617] to-[#020617] -z-10" />

      {/* Admin Header */}
      <header className="sticky top-0 z-50 border-b border-white/10 bg-slate-950/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-6 h-6 text-blue-500" />
            <span className="font-display font-bold text-lg text-white">Government Admin Portal</span>
          </div>
          <div className="flex items-center gap-4">
            <code className="text-sm font-mono text-slate-400 bg-slate-900 px-3 py-1.5 rounded-full border border-slate-800">
              {account.substring(0, 6)}...{account.substring(account.length - 4)}
            </code>
            <button
              onClick={disconnect}
              className="text-sm font-medium text-slate-400 hover:text-white transition-colors"
            >
              Disconnect
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="mb-8 flex border-b border-white/10">
          <button
            onClick={() => setCurrentTab('disputes')}
            className={`px-6 py-4 font-semibold text-sm transition-all relative ${
              currentTab === 'disputes' 
                ? 'text-white' 
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Disputes Management
            {currentTab === 'disputes' && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500" />
            )}
          </button>
          <button
            onClick={() => setCurrentTab('inspector')}
            className={`px-6 py-4 font-semibold text-sm transition-all relative ${
              currentTab === 'inspector' 
                ? 'text-white' 
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Inspector Tools
            {currentTab === 'inspector' && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-cyan-400" />
            )}
          </button>
        </div>

        {txError && (
          <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl">
            {txError}
          </div>
        )}

        {currentTab === 'disputes' ? (
          <DisputesView 
            isAdmin={true}
            frozenLands={frozenLands}
            onFreezeLand={handleFreezeLand}
            onUnfreezeLand={handleUnfreezeLand}
            isProcessing={txStatus === 'confirming' || txStatus === 'mining'}
          />
        ) : (
          <InspectorView 
            isInspector={true}
            unverifiedLands={unverifiedLands}
            onVerifyLand={handleVerifyLand}
            isVerifying={isVerifying}
            verifyingLandId={verifyingLandId}
          />
        )}
      </main>
    </div>
  );
}
