import React, { useState } from "react";
import { ethers, Contract } from "ethers";
import { Button } from "@/components/ui/button";
import contractInfo from "../../contractInfo.json";
import type { LandProperty } from "./property-list";

interface VerifyLandProps {
  onBack: () => void;
}

const STATUS_CONFIG: Record<number, { label: string; className: string }> = {
  0: { label: "Registered (Awaiting Verification)", className: "bg-amber-500/10 text-amber-400 border-amber-500/20" },
  1: { label: "Verified / Clear", className: "bg-green-500/10 text-green-400 border-green-500/20" },
  2: { label: "Disputed / Frozen", className: "bg-red-500/10 text-red-400 border-red-500/20" },
};

function truncateHash(hash: string): string {
  if (hash.length <= 14) return hash;
  return `${hash.substring(0, 8)}...${hash.substring(hash.length - 4)}`;
}

export function VerifyLand({ onBack }: VerifyLandProps) {
  const [searchId, setSearchId] = useState("");
  const [searchStatus, setSearchStatus] = useState<'idle' | 'searching' | 'found' | 'not_found' | 'error'>('idle');
  const [landResult, setLandResult] = useState<LandProperty | null>(null);
  const [errorMessage, setErrorMessage] = useState("");

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchId.trim()) return;

    setSearchStatus('searching');
    setLandResult(null);

    try {
      // Use a public RPC endpoint for read-only actions, so users without MetaMask can still verify land
      const rpcUrl = import.meta.env.VITE_RPC_URL || "http://127.0.0.1:8545";
      const provider = new ethers.JsonRpcProvider(rpcUrl);
      const readOnlyContract = new Contract(contractInfo.address, contractInfo.abi, provider);

      const id = parseInt(searchId, 10);
      if (isNaN(id) || id <= 0) {
        setSearchStatus('error');
        setErrorMessage("Invalid Land ID. Please enter a valid number.");
        return;
      }

      const land = await readOnlyContract.getLand(id);
      
      setLandResult({
        id: Number(land.id),
        location: land.location,
        area: Number(land.area),
        ipfsHash: land.ipfsHash,
        status: Number(land.status),
      });
      setSearchStatus('found');
      
    } catch (err: any) {
      console.error("Lookup error:", err);
      // Check if it's the specific LandDoesNotExist custom error
      if (err.info?.error?.message?.includes("LandDoesNotExist") || err.message?.includes("LandDoesNotExist")) {
        setSearchStatus('not_found');
      } else {
        setSearchStatus('error');
        setErrorMessage("An error occurred while fetching the record. Make sure you are connected to the correct network.");
      }
    }
  };

  return (
    <div className="flex flex-col items-center justify-center pointer-events-auto p-6 w-full max-w-2xl mx-auto backdrop-blur-md bg-slate-950/60 rounded-3xl border border-slate-800/50 shadow-2xl relative z-10">
      <button 
        onClick={onBack}
        className="absolute top-6 left-6 text-slate-400 hover:text-white flex items-center gap-2 text-sm transition-colors"
      >
        <span>←</span> Back to Home
      </button>

      <div className="mt-8 mb-6 text-center w-full">
        <h2 className="text-3xl font-display font-bold text-white mb-2">Verify Land Record</h2>
        <p className="text-slate-400">Enter a Land ID to securely look up its immutable blockchain record.</p>
      </div>

      <form onSubmit={handleSearch} className="flex gap-2 w-full max-w-md mb-8">
        <input 
          type="number"
          placeholder="e.g. 1"
          value={searchId}
          onChange={(e) => setSearchId(e.target.value)}
          disabled={searchStatus === 'searching'}
          className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-blue-500"
        />
        <Button 
          type="submit" 
          disabled={searchStatus === 'searching' || !searchId.trim()}
          className="bg-blue-600 hover:bg-blue-500 px-6"
        >
          {searchStatus === 'searching' ? 'Searching...' : 'Lookup'}
        </Button>
      </form>

      <div className="w-full min-h-[200px] flex flex-col items-center justify-center">
        {searchStatus === 'idle' && (
          <div className="text-slate-500 text-center text-sm">
            Results will appear here
          </div>
        )}

        {searchStatus === 'not_found' && (
          <div className="p-6 bg-slate-900/50 border border-dashed border-slate-700 rounded-xl text-center w-full">
            <span className="text-4xl mb-3 block">🔍</span>
            <h3 className="text-lg font-semibold text-white mb-1">Land Not Found</h3>
            <p className="text-slate-400 text-sm">No record exists for Land ID #{searchId}.</p>
          </div>
        )}

        {searchStatus === 'error' && (
          <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl text-center w-full text-sm">
            {errorMessage}
          </div>
        )}

        {searchStatus === 'found' && landResult && (
          <div className="w-full rounded-2xl border border-slate-700 bg-slate-900/80 p-6 shadow-lg text-left">
            <div className="flex flex-col md:flex-row justify-between md:items-start gap-4 mb-6 pb-6 border-b border-slate-800">
              <div>
                <span className="text-xs font-mono font-medium text-slate-500 block mb-1">
                  LAND ID #{landResult.id}
                </span>
                <h3 className="text-xl font-bold text-slate-100">
                  {landResult.location}
                </h3>
              </div>
              <div className="shrink-0">
                <span className={`text-xs font-medium px-3 py-1.5 rounded-full border ${STATUS_CONFIG[landResult.status]?.className || STATUS_CONFIG[0].className}`}>
                  {STATUS_CONFIG[landResult.status]?.label || "Unknown"}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-4 gap-x-8 text-sm">
              <div className="flex flex-col gap-1">
                <span className="text-slate-500">Total Area</span>
                <span className="font-medium text-slate-300 tabular-nums">
                  {landResult.area.toLocaleString()} sq meters
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-slate-500">Documents (IPFS)</span>
                <code className="font-mono text-slate-300 bg-slate-950 px-2 py-0.5 rounded border border-slate-800 inline-block w-fit max-w-full overflow-hidden text-ellipsis">
                  {truncateHash(landResult.ipfsHash)}
                </code>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
