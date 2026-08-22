import { Button } from "@/components/ui/button";
import { TextScramble } from "@/components/ui/text-scramble";
import type { LandProperty } from "./property-list";
import { ArrowRightLeft, User, MapPin, Maximize, AlertCircle, CheckCircle2, XCircle } from "lucide-react";

export interface EnrichedTransfer {
  landId: number;
  from: string;
  to: string;
  sellerConfirmed: boolean;
  buyerConfirmed: boolean;
  active: boolean;
  land: LandProperty;
}

interface PendingTransfersProps {
  transfers: EnrichedTransfer[];
  account: string;
  onAccept: (landId: number) => void;
  onCancel: (landId: number) => void;
}

function truncateAddress(address: string): string {
  if (address.length <= 12) return address;
  return `${address.substring(0, 6)}...${address.substring(address.length - 4)}`;
}

export function PendingTransfers({
  transfers,
  account,
  onAccept,
  onCancel,
}: PendingTransfersProps) {
  if (transfers.length === 0) {
    return null; // Don't render the section if there are no pending transfers
  }

  return (
    <section className="mt-12">
      <div className="flex items-center justify-between mb-8 pb-4 border-b border-white/5">
        <h2 className="text-3xl font-display font-bold tracking-tight text-white flex items-center gap-3">
          Pending Transfers
          <span className="flex items-center justify-center bg-purple-500/10 text-purple-400 text-sm font-semibold rounded-full w-8 h-8">
            {transfers.length}
          </span>
        </h2>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {transfers.map((transfer) => {
          const isBuyer = transfer.to.toLowerCase() === account.toLowerCase();
          
          return (
            <div
              key={transfer.landId}
              className="group relative rounded-2xl border border-purple-500/30 bg-purple-950/10 p-6 flex flex-col hover:bg-purple-950/20 transition-all duration-300 backdrop-blur-xl overflow-hidden hover:border-purple-400/50 hover:shadow-[0_0_40px_-10px_rgba(168,85,247,0.2)]"
            >
              {/* Subtle background glow */}
              <div className="absolute -top-10 -right-10 w-40 h-40 bg-purple-500/20 blur-[60px] rounded-full pointer-events-none group-hover:bg-purple-500/30 transition-colors duration-500" />
              <div className="absolute -inset-0.5 bg-gradient-to-br from-purple-500/20 to-blue-500/20 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none rounded-2xl" />

              {/* Header */}
              <div className="relative z-10 flex items-center justify-between mb-6">
                <span className="text-sm font-mono font-bold text-purple-300 tracking-wider flex items-center gap-2">
                  <ArrowRightLeft className="w-4 h-4" />
                  ID #{transfer.landId}
                </span>
                <span className="flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border bg-purple-500/10 text-purple-300 border-purple-500/20 backdrop-blur-sm shadow-[0_0_15px_-3px_rgba(168,85,247,0.2)]">
                  {isBuyer ? <AlertCircle className="w-3.5 h-3.5" /> : <RefreshCwIcon />}
                  <TextScramble as="span" duration={0.5} speed={0.03} key={`transfer-${transfer.landId}-${isBuyer}`}>
                    {isBuyer ? "Awaiting Your Confirmation" : "Awaiting Buyer"}
                  </TextScramble>
                </span>
              </div>

              {/* Details */}
              <div className="relative z-10 flex-1">
                <h3 className="text-xl font-semibold text-white leading-tight mb-5 flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-purple-400" />
                  {transfer.land.location}
                </h3>
                
                <div className="flex flex-col gap-3 text-sm text-slate-300 bg-slate-950/40 p-4 rounded-xl border border-white/5">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-slate-400"><User className="w-4 h-4" /> {isBuyer ? "From (Seller)" : "To (Buyer)"}</span>
                    <span className="font-mono text-purple-200 bg-purple-500/10 px-2 py-1 rounded border border-purple-500/20" title={isBuyer ? transfer.from : transfer.to}>
                      {truncateAddress(isBuyer ? transfer.from : transfer.to)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-slate-400"><Maximize className="w-4 h-4" /> Area</span>
                    <span className="font-medium text-white tabular-nums">
                      {transfer.land.area.toLocaleString()} sq m
                    </span>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="relative z-10 mt-6 flex gap-3">
                {isBuyer && (
                  <Button 
                    className="flex-1 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white border-0 shadow-[0_0_20px_-5px_rgba(168,85,247,0.5)] transition-all h-11 rounded-xl"
                    onClick={() => onAccept(transfer.landId)}
                  >
                    <CheckCircle2 className="w-4 h-4 mr-2" />
                    Accept Transfer
                  </Button>
                )}
                <Button 
                  variant="outline" 
                  className={`flex-1 border-red-500/30 text-red-400 hover:bg-red-500/10 hover:text-red-300 hover:border-red-500/50 h-11 rounded-xl transition-all ${!isBuyer ? 'w-full' : ''}`}
                  onClick={() => onCancel(transfer.landId)}
                >
                  <XCircle className="w-4 h-4 mr-2" />
                  Cancel
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

// Inline component to avoid importing RefreshCw if not strictly needed elsewhere in this file
function RefreshCwIcon(props: any) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="w-3.5 h-3.5 animate-spin-slow"
    >
      <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
    </svg>
  )
}
