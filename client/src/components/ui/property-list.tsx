import { Button } from "@/components/ui/button";
import { TextScramble } from "@/components/ui/text-scramble";
import { RefreshCw, MapPin, Maximize, FileCode, CheckCircle2, AlertCircle, Ban, Send, Edit } from "lucide-react";

export interface LandProperty {
  id: number;
  location: string;
  area: number;
  ipfsHash: string;
  status: number; // 0=Registered, 1=Verified, 2=Frozen
  hasActiveTransfer?: boolean;
}

interface PropertyListProps {
  properties: LandProperty[];
  isLoading: boolean;
  onRegisterClick: () => void;
  onRefresh: () => void;
  onTransferClick: (landId: number) => void;
  onEditClick: (land: LandProperty) => void;
}

const STATUS_CONFIG: Record<number, { label: string; className: string; icon: any }> = {
  0: { label: "Registered", className: "bg-amber-500/10 text-amber-400 border-amber-500/20", icon: AlertCircle },
  1: { label: "Verified", className: "bg-green-500/10 text-green-400 border-green-500/20 shadow-[0_0_15px_-3px_rgba(74,222,128,0.2)]", icon: CheckCircle2 },
  2: { label: "Frozen", className: "bg-red-500/10 text-red-400 border-red-500/20", icon: Ban },
};

function truncateHash(hash: string): string {
  if (hash.length <= 14) return hash;
  return `${hash.substring(0, 8)}...${hash.substring(hash.length - 4)}`;
}

export function PropertyList({
  properties,
  isLoading,
  onRegisterClick,
  onRefresh,
  onTransferClick,
  onEditClick,
}: PropertyListProps) {
  return (
    <section className="mt-8">
      {/* Section header */}
      <div className="flex items-center justify-between mb-8 pb-4 border-b border-white/5">
        <h2 className="text-3xl font-display font-bold tracking-tight text-white flex items-center gap-3">
          My Properties
          <span className="flex items-center justify-center bg-blue-500/10 text-blue-400 text-sm font-semibold rounded-full w-8 h-8">
            {properties.length}
          </span>
        </h2>
        <Button 
          variant="outline" 
          size="sm" 
          onClick={onRefresh} 
          disabled={isLoading}
          className="border-slate-800 text-slate-300 hover:text-white hover:bg-slate-800"
        >
          <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
          {isLoading ? "Refreshing..." : "Refresh"}
        </Button>
      </div>

      {/* Loading state */}
      {isLoading && properties.length === 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="rounded-2xl border border-slate-800/50 bg-slate-900/40 p-6 animate-pulse backdrop-blur-sm"
            >
              <div className="flex justify-between items-center mb-6">
                <div className="h-5 w-20 bg-slate-800/80 rounded-full" />
                <div className="h-6 w-24 bg-slate-800/80 rounded-full" />
              </div>
              <div className="h-7 w-3/4 bg-slate-800/80 rounded mb-6" />
              <div className="space-y-4">
                <div className="h-4 w-full bg-slate-800/50 rounded" />
                <div className="h-4 w-5/6 bg-slate-800/50 rounded" />
              </div>
              <div className="h-10 w-full bg-slate-800/80 rounded-lg mt-8" />
            </div>
          ))}
        </div>
      )}

      {/* Empty state */}
      {!isLoading && properties.length === 0 && (
        <div className="relative overflow-hidden p-12 rounded-3xl bg-slate-900/30 border border-slate-800/50 text-center flex flex-col items-center justify-center min-h-[400px]">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-blue-500/10 blur-[80px] rounded-full pointer-events-none" />
          <div className="relative z-10 w-20 h-20 bg-slate-900 border border-slate-800 rounded-full flex items-center justify-center mb-6 shadow-2xl">
            <MapPin className="w-10 h-10 text-slate-400" />
          </div>
          <h3 className="text-2xl font-bold text-white mb-2 relative z-10">No properties found</h3>
          <p className="text-slate-400 mb-8 max-w-md relative z-10">
            You don't own any land records on this network yet. Register a new property to get started.
          </p>
          <Button 
            size="lg"
            onClick={onRegisterClick}
            className="relative z-10 bg-white text-slate-950 hover:bg-slate-200 font-semibold shadow-[0_0_30px_-5px_rgba(255,255,255,0.2)] hover:shadow-[0_0_40px_-5px_rgba(255,255,255,0.4)] transition-all"
          >
            Register New Land
          </Button>
        </div>
      )}

      {/* Property cards */}
      {properties.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {properties.map((land) => {
            const status = STATUS_CONFIG[land.status] ?? STATUS_CONFIG[0];
            const StatusIcon = status.icon;
            
            return (
              <div
                key={land.id}
                className="group relative rounded-2xl border border-slate-800 bg-slate-900/40 p-6 flex flex-col hover:bg-slate-900/80 transition-all duration-300 backdrop-blur-xl overflow-hidden hover:border-slate-600 hover:shadow-[0_0_30px_-10px_rgba(59,130,246,0.15)]"
              >
                {/* Glow effect on hover */}
                <div className="absolute -inset-0.5 bg-gradient-to-br from-blue-500/10 to-purple-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none rounded-2xl" />

                {/* Top row: ID + Status */}
                <div className="relative z-10 flex items-center justify-between mb-5">
                  <span className="text-sm font-mono font-bold text-slate-400 tracking-wider">
                    ID #{land.id}
                  </span>
                  <span
                    className={`flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border backdrop-blur-sm ${status.className}`}
                  >
                    <StatusIcon className="w-3.5 h-3.5" />
                    <TextScramble as="span" duration={0.5} speed={0.03} key={`${land.id}-status-${land.status}`}>
                      {status.label}
                    </TextScramble>
                  </span>
                </div>

                {/* Location */}
                <h3 className="relative z-10 text-xl font-semibold text-slate-100 leading-tight mb-6 group-hover:text-white transition-colors">
                  {land.location}
                </h3>

                {/* Details */}
                <div className="relative z-10 flex flex-col gap-3 text-sm text-slate-400 mb-6 bg-slate-950/50 p-4 rounded-xl border border-white/5">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2"><Maximize className="w-4 h-4 text-slate-500" /> Area</span>
                    <span className="font-medium text-slate-200 tabular-nums">
                      {land.area.toLocaleString()} sq m
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2"><FileCode className="w-4 h-4 text-slate-500" /> IPFS</span>
                    <code className="text-xs font-mono text-slate-400 bg-slate-900 px-2 py-1 rounded border border-slate-800">
                      {truncateHash(land.ipfsHash)}
                    </code>
                  </div>
                </div>

                {/* Actions */}
                <div className="relative z-10 mt-auto pt-2 flex flex-col gap-2">
                  <div className="flex gap-2 w-full">
                    <Button 
                      variant="outline" 
                      className={`flex-1 h-11 rounded-xl transition-all ${
                        land.status === 2 || land.hasActiveTransfer
                          ? "bg-slate-950/50 border-slate-800/50 text-slate-600 cursor-not-allowed"
                          : "bg-transparent border-slate-700 hover:border-slate-500 hover:bg-slate-800 text-slate-300 hover:text-white"
                      }`}
                      onClick={() => onEditClick(land)}
                      disabled={land.status === 2 || land.hasActiveTransfer}
                      title={
                        land.status === 2 ? "Cannot edit while property is frozen/disputed." :
                        land.hasActiveTransfer ? "Cannot edit while a transfer is pending." :
                        "Edit Land Details"
                      }
                    >
                      <Edit className="w-4 h-4 mr-2" />
                      Edit
                    </Button>
                  </div>
                  
                  {land.hasActiveTransfer ? (
                    <div className="flex items-center justify-center gap-2 text-sm font-medium py-3 px-4 bg-blue-500/10 text-blue-400 rounded-xl border border-blue-500/20 backdrop-blur-sm shadow-[0_0_15px_-3px_rgba(59,130,246,0.2)]">
                      <Send className="w-4 h-4 animate-pulse" />
                      <TextScramble as="span" duration={0.5} speed={0.03}>
                        Transfer Pending
                      </TextScramble>
                    </div>
                  ) : land.status === 1 ? (
                    <Button 
                      variant="outline" 
                      className="w-full bg-transparent border-slate-700 hover:border-slate-500 hover:bg-slate-800 text-slate-300 hover:text-white h-11 rounded-xl transition-all"
                      onClick={() => onTransferClick(land.id)}
                    >
                      Transfer Property
                    </Button>
                  ) : (
                    <Button 
                      variant="outline" 
                      className="w-full bg-slate-950/50 border-slate-800/50 text-slate-600 h-11 rounded-xl cursor-not-allowed"
                      disabled
                    >
                      Not Eligible for Transfer
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
