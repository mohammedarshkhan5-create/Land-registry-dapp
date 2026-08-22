import { Button } from "@/components/ui/button";
import { TextScramble } from "@/components/ui/text-scramble";
import { Wallet, LayoutDashboard, ShieldAlert, LogOut, Map, ArrowRightLeft, CheckCircle } from "lucide-react";

interface DashboardHeaderProps {
  account: string;
  network: string | null;
  totalLands: number;
  myLandsCount: number;
  pendingTransfers: number;
  currentTab: 'dashboard' | 'disputes' | 'inspector' | 'my-properties';
  onTabChange: (tab: 'dashboard' | 'disputes' | 'inspector' | 'my-properties') => void;
  onRegisterClick: () => void;
  onDisconnect: () => void;
  isAdmin?: boolean;
  isInspector?: boolean;
}

function formatAddress(address: string) {
  return `${address.substring(0, 6)}...${address.substring(address.length - 4)}`;
}

export function DashboardHeader({
  account,
  network,
  totalLands,
  myLandsCount,
  pendingTransfers,
  currentTab,
  onTabChange,
  onRegisterClick,
  onDisconnect,
  isAdmin,
  isInspector,
}: DashboardHeaderProps) {
  const stats = [
    { label: "Total Lands Registered", value: totalLands, icon: Map, color: "text-blue-400", bg: "bg-blue-500/10", border: "border-blue-500/20" },
    { label: "My Properties", value: myLandsCount, icon: Wallet, color: "text-emerald-400", bg: "bg-emerald-500/10", border: "border-emerald-500/20" },
    { label: "Pending Transfers", value: pendingTransfers, icon: ArrowRightLeft, color: "text-purple-400", bg: "bg-purple-500/10", border: "border-purple-500/20" },
  ];

  return (
    <section className="relative w-full border-b border-white/5 bg-slate-950 overflow-hidden">
      {/* Background glow effects */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-4xl h-[400px] opacity-30 pointer-events-none">
        <div className="absolute top-[-100px] left-1/4 w-[400px] h-[400px] bg-blue-600/30 blur-[100px] rounded-full mix-blend-screen" />
        <div className="absolute top-[-50px] right-1/4 w-[300px] h-[300px] bg-cyan-500/20 blur-[100px] rounded-full mix-blend-screen" />
      </div>

      <div className="relative mx-auto flex max-w-6xl flex-col items-center gap-8 px-4 py-16 text-center z-10">
        
        {/* Top Wallet Pill */}
        <div className="flex items-center gap-4 bg-slate-900/80 border border-slate-800 backdrop-blur-md pl-2 pr-4 py-2 rounded-full shadow-2xl">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-cyan-400 flex items-center justify-center shadow-inner">
            <Wallet className="w-4 h-4 text-white" />
          </div>
          <div className="flex flex-col items-start">
            <span className="text-[10px] font-bold tracking-widest text-slate-500 uppercase leading-none mb-1">
              {network || "Unknown Network"}
            </span>
            <code className="text-sm font-mono text-slate-200 leading-none">
              {formatAddress(account)}
            </code>
          </div>
          <div className="h-6 w-px bg-slate-800 mx-2" />
          <button 
            onClick={onDisconnect}
            className="text-slate-400 hover:text-red-400 transition-colors p-1"
            title="Disconnect"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>

        {/* Hero content */}
        <div className="flex flex-col items-center gap-6 mt-4">
          <h1 className="text-4xl font-display font-bold tracking-tight md:text-6xl text-transparent bg-clip-text bg-gradient-to-br from-white via-slate-200 to-slate-500">
            <TextScramble as="span" duration={0.8} speed={0.04}>
              Land Registry Portal
            </TextScramble>
          </h1>
          <p className="max-w-2xl text-slate-400 text-base md:text-lg">
            Manage your immutable real estate assets. Register new properties, transfer ownership, and view public records on the blockchain.
          </p>
          
          <Button 
            size="lg" 
            onClick={onRegisterClick}
            className="mt-2 bg-white text-slate-950 hover:bg-slate-200 font-semibold px-8 h-12 shadow-[0_0_40px_-10px_rgba(255,255,255,0.3)] hover:shadow-[0_0_60px_-15px_rgba(255,255,255,0.5)] transition-all"
          >
            Register New Land
          </Button>
        </div>

        {/* Stat cards row */}
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-4 w-full max-w-4xl">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className={`relative flex flex-col items-start rounded-2xl border ${stat.border} bg-slate-900/40 p-6 backdrop-blur-xl overflow-hidden group hover:bg-slate-900/60 transition-colors`}
            >
              <div className="absolute top-0 right-0 p-6 opacity-10 group-hover:opacity-20 transition-opacity">
                <stat.icon className={`w-16 h-16 ${stat.color}`} />
              </div>
              <div className={`p-2 rounded-lg ${stat.bg} ${stat.color} mb-4`}>
                <stat.icon className="w-5 h-5" />
              </div>
              <p className="text-4xl font-bold text-white tracking-tight tabular-nums mb-1">
                {stat.value}
              </p>
              <p className="text-sm font-medium text-slate-400">
                {stat.label}
              </p>
            </div>
          ))}
        </div>
      </div>
      
      {/* Navigation Tabs */}
      <div className="relative flex justify-center border-t border-white/5 bg-slate-950/50 backdrop-blur-sm z-10">
        <div className="flex w-full max-w-6xl px-4 gap-8">
          <button
            onClick={() => onTabChange('dashboard')}
            className={`flex items-center gap-2 py-4 px-2 text-sm font-semibold border-b-2 transition-all ${
              currentTab === 'dashboard' 
                ? 'border-white text-white' 
                : 'border-transparent text-slate-500 hover:text-slate-300'
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            Overview
          </button>
          <button
            onClick={() => onTabChange('my-properties')}
            className={`flex items-center gap-2 py-4 px-2 text-sm font-semibold border-b-2 transition-all ${
              currentTab === 'my-properties' 
                ? 'border-white text-white' 
                : 'border-transparent text-slate-500 hover:text-slate-300'
            }`}
          >
            <Wallet className="w-4 h-4" />
            My Properties
          </button>
          {isAdmin && (
            <button
              onClick={() => onTabChange('disputes')}
              className={`flex items-center gap-2 py-4 px-2 text-sm font-semibold border-b-2 transition-all ${
                currentTab === 'disputes' 
                  ? 'border-white text-white' 
                  : 'border-transparent text-slate-500 hover:text-slate-300'
              }`}
            >
              <ShieldAlert className="w-4 h-4" />
              Disputes
            </button>
          )}
          {isInspector && (
            <button
              onClick={() => onTabChange('inspector')}
              className={`flex items-center gap-2 py-4 px-2 text-sm font-semibold border-b-2 transition-all ${
                currentTab === 'inspector' 
                  ? 'border-white text-white' 
                  : 'border-transparent text-slate-500 hover:text-slate-300'
              }`}
            >
              <CheckCircle className="w-4 h-4" />
              Inspector
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
