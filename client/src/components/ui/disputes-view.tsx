import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import type { LandProperty } from "./property-list";
import { AlertOctagon, ShieldAlert, Ban, Unlock, FileQuestion, SearchX, MapPin, Maximize } from "lucide-react";

interface DisputesViewProps {
  isAdmin: boolean;
  frozenLands: LandProperty[];
  onFreezeLand: (landId: number, reason: string) => void;
  onUnfreezeLand: (landId: number) => void;
  isProcessing: boolean;
}

export function DisputesView({
  isAdmin,
  frozenLands,
  onFreezeLand,
  onUnfreezeLand,
  isProcessing
}: DisputesViewProps) {
  const [freezeLandId, setFreezeLandId] = useState("");
  const [freezeReason, setFreezeReason] = useState("");

  const handleFreezeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!freezeLandId || !freezeReason) return;
    onFreezeLand(Number(freezeLandId), freezeReason);
  };

  return (
    <div className="w-full max-w-6xl mx-auto py-12 px-4 flex flex-col gap-12 relative">
      
      {/* Background glow specific to disputes */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-red-600/10 blur-[120px] rounded-full pointer-events-none" />

      {!isAdmin && (
        <div className="bg-amber-500/10 border border-amber-500/20 text-amber-400 p-6 rounded-2xl flex items-center gap-4 backdrop-blur-sm shadow-[0_0_30px_-10px_rgba(245,158,11,0.2)]">
          <AlertOctagon className="w-8 h-8 flex-shrink-0" />
          <div>
            <h3 className="font-bold text-amber-500 mb-1">Read-Only Mode</h3>
            <p className="text-sm font-medium opacity-90">You are in read-only mode. Only administrators can freeze or unfreeze lands.</p>
          </div>
        </div>
      )}

      {isAdmin && (
        <section className="relative group bg-slate-900/60 border border-slate-800 rounded-3xl p-8 backdrop-blur-xl overflow-hidden hover:border-red-900/50 transition-colors">
          <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none group-hover:opacity-10 transition-opacity">
            <ShieldAlert className="w-48 h-48 text-red-500" />
          </div>

          <div className="relative z-10 flex items-center gap-4 mb-3">
            <div className="p-3 bg-red-500/10 rounded-xl border border-red-500/20">
              <Ban className="w-6 h-6 text-red-500" />
            </div>
            <div>
              <h2 className="text-2xl font-display font-bold text-white">Freeze Property</h2>
              <p className="text-slate-400 text-sm mt-1">
                Dispute and freeze a property to prevent any transfers until the dispute is resolved.
              </p>
            </div>
          </div>

          <form onSubmit={handleFreezeSubmit} className="relative z-10 mt-8 flex flex-col sm:flex-row gap-6 items-end">
            <div className="flex-1 w-full flex flex-col gap-2">
              <label className="text-sm font-semibold text-slate-300">Land ID</label>
              <div className="relative">
                <FileQuestion className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                <input
                  type="number"
                  min="1"
                  placeholder="e.g. 1"
                  value={freezeLandId}
                  onChange={(e) => setFreezeLandId(e.target.value)}
                  disabled={isProcessing}
                  className="w-full bg-slate-950/50 border border-slate-800 rounded-xl pl-12 pr-4 py-3 text-white focus:outline-none focus:border-red-500/50 focus:ring-1 focus:ring-red-500/50 transition-all placeholder:text-slate-600"
                />
              </div>
            </div>
            
            <div className="flex-[2] w-full flex flex-col gap-2">
              <label className="text-sm font-semibold text-slate-300">Reason</label>
              <input
                type="text"
                placeholder="e.g. Fraudulent transfer attempt"
                value={freezeReason}
                onChange={(e) => setFreezeReason(e.target.value)}
                disabled={isProcessing}
                className="w-full bg-slate-950/50 border border-slate-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-red-500/50 focus:ring-1 focus:ring-red-500/50 transition-all placeholder:text-slate-600"
              />
            </div>

            <Button
              type="submit"
              disabled={isProcessing || !freezeLandId || !freezeReason}
              className="bg-red-600 hover:bg-red-500 text-white w-full sm:w-auto h-12 px-8 rounded-xl font-bold shadow-[0_0_20px_-5px_rgba(220,38,38,0.4)] disabled:opacity-50 transition-all mt-4 sm:mt-0"
            >
              Freeze Property
            </Button>
          </form>
        </section>
      )}

      <section className="relative z-10">
        <div className="flex items-center justify-between mb-8 pb-4 border-b border-white/5">
          <h2 className="text-3xl font-display font-bold tracking-tight text-white flex items-center gap-3">
            Frozen Properties
            <span className="flex items-center justify-center bg-red-500/10 text-red-400 text-sm font-semibold rounded-full w-8 h-8">
              {frozenLands.length}
            </span>
          </h2>
        </div>
        
        {frozenLands.length === 0 ? (
          <div className="relative overflow-hidden p-12 rounded-3xl bg-slate-900/30 border border-slate-800/50 text-center flex flex-col items-center justify-center min-h-[300px]">
            <div className="relative z-10 w-20 h-20 bg-slate-900 border border-slate-800 rounded-full flex items-center justify-center mb-6 shadow-2xl">
              <SearchX className="w-10 h-10 text-slate-500" />
            </div>
            <h3 className="text-2xl font-bold text-white mb-2 relative z-10">No Disputes</h3>
            <p className="text-slate-400 max-w-md relative z-10">
              There are currently no frozen or disputed properties on the network.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {frozenLands.map((land) => (
              <div key={land.id} className="group rounded-2xl border border-red-500/30 bg-red-950/10 p-6 flex flex-col gap-4 relative overflow-hidden backdrop-blur-sm hover:bg-red-950/20 hover:border-red-500/50 transition-all duration-300">
                <div className="absolute top-0 left-0 w-1.5 h-full bg-red-500 shadow-[0_0_10px_rgba(239,68,68,1)]"></div>
                
                <div className="flex justify-between items-start mb-2">
                  <div className="pl-2">
                    <span className="text-sm font-mono font-bold text-red-300 block mb-2">
                      ID #{land.id}
                    </span>
                    <h3 className="text-xl font-bold text-white leading-tight flex items-start gap-2">
                      <MapPin className="w-5 h-5 text-red-400 mt-0.5 flex-shrink-0" />
                      {land.location}
                    </h3>
                  </div>
                </div>

                <div className="pl-2 flex flex-col gap-3 text-sm text-slate-300 bg-slate-950/40 p-4 rounded-xl border border-red-500/10 mt-2">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-slate-400"><Maximize className="w-4 h-4" /> Area</span>
                    <span className="font-medium text-white tabular-nums">
                      {land.area.toLocaleString()} sq m
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-slate-400"><Ban className="w-4 h-4 text-red-400" /> Status</span>
                    <span className="font-bold text-red-400">
                      FROZEN
                    </span>
                  </div>
                </div>

                {isAdmin && (
                  <div className="mt-4 pt-4 border-t border-red-500/10 pl-2">
                    <Button 
                      variant="outline"
                      className="w-full bg-transparent border-green-500/30 text-green-400 hover:bg-green-500/10 hover:text-green-300 hover:border-green-500/50 h-11 rounded-xl transition-all"
                      onClick={() => onUnfreezeLand(land.id)}
                      disabled={isProcessing}
                    >
                      <Unlock className="w-4 h-4 mr-2" />
                      Unfreeze Property
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

    </div>
  );
}
