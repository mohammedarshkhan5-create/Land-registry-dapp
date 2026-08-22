import { ShieldAlert, CheckCircle, MapPin, Loader2 } from "lucide-react";

export interface LandProperty {
  id: number;
  location: string;
  area: number;
  ipfsHash: string;
  status: number;
  hasActiveTransfer?: boolean;
}

interface InspectorViewProps {
  isInspector: boolean;
  unverifiedLands: LandProperty[];
  onVerifyLand: (landId: number) => Promise<void>;
  isVerifying: boolean;
  verifyingLandId: number | null;
}

export function InspectorView({
  isInspector,
  unverifiedLands,
  onVerifyLand,
  isVerifying,
  verifyingLandId,
}: InspectorViewProps) {
  if (!isInspector) {
    return (
      <div className="flex flex-col items-center justify-center p-12 mt-8 border border-white/5 bg-slate-900/40 rounded-3xl backdrop-blur-xl shadow-2xl">
        <div className="p-6 rounded-full bg-slate-800/50 mb-6 shadow-inner">
          <ShieldAlert className="w-12 h-12 text-slate-500" />
        </div>
        <h3 className="text-2xl font-bold text-white mb-2">Read-Only Mode</h3>
        <p className="text-slate-400 text-center max-w-md">
          Your connected wallet does not have the <code className="text-cyan-400">INSPECTOR_ROLE</code>. You cannot verify land records.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8 w-full max-w-6xl mx-auto py-8">
      <div className="flex flex-col gap-2">
        <h2 className="text-2xl font-display font-bold text-white flex items-center gap-2">
          <CheckCircle className="w-6 h-6 text-cyan-400" />
          Pending Verification
        </h2>
        <p className="text-slate-400">
          Review and verify newly registered properties. Verified properties are eligible for transfer.
        </p>
      </div>

      {unverifiedLands.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 border border-white/5 bg-slate-900/20 rounded-3xl backdrop-blur-md">
          <CheckCircle className="w-12 h-12 text-slate-600 mb-4" />
          <h3 className="text-xl font-medium text-slate-300">All caught up!</h3>
          <p className="text-slate-500">There are no lands pending verification.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {unverifiedLands.map((land) => (
            <div
              key={land.id}
              className="group relative flex flex-col rounded-2xl bg-slate-900/60 border border-slate-800 backdrop-blur-xl overflow-hidden shadow-xl hover:shadow-[0_0_30px_-5px_rgba(34,211,238,0.2)] transition-all duration-300"
            >
              {/* Gradient border hover effect */}
              <div className="absolute inset-0 bg-gradient-to-br from-cyan-500/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
              
              <div className="p-6 relative z-10 flex flex-col flex-1">
                <div className="flex justify-between items-start mb-4">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold px-2 py-1 rounded bg-slate-800 text-slate-300">
                      ID: #{land.id}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded bg-yellow-500/10 text-yellow-500 border border-yellow-500/20">
                      Unverified
                    </span>
                  </div>
                </div>

                <div className="flex-1 flex flex-col gap-4">
                  <div>
                    <div className="flex items-center gap-1.5 text-slate-500 mb-1">
                      <MapPin className="w-4 h-4" />
                      <span className="text-xs font-semibold uppercase tracking-wider">Location</span>
                    </div>
                    <p className="text-slate-200 font-medium">{land.location}</p>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 block mb-1">
                        Area
                      </span>
                      <p className="text-slate-300 tabular-nums">
                        {land.area} <span className="text-slate-500 text-sm">sqm</span>
                      </p>
                    </div>
                  </div>

                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 block mb-1">
                      IPFS Hash
                    </span>
                    <code className="text-xs text-slate-400 bg-slate-950/50 px-2 py-1 rounded block truncate border border-slate-800">
                      {land.ipfsHash}
                    </code>
                  </div>
                </div>

                <button
                  onClick={() => onVerifyLand(land.id)}
                  disabled={isVerifying && verifyingLandId === land.id}
                  className="mt-6 w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-semibold bg-gradient-to-r from-cyan-500 to-blue-500 text-white hover:from-cyan-400 hover:to-blue-400 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-[0_0_20px_-5px_rgba(6,182,212,0.4)] hover:shadow-[0_0_25px_-5px_rgba(6,182,212,0.6)]"
                >
                  {isVerifying && verifyingLandId === land.id ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Verifying...
                    </>
                  ) : (
                    <>
                      <CheckCircle className="w-5 h-5" />
                      Verify Land
                    </>
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
