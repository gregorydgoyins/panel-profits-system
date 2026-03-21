import { TrendingUp, TrendingDown, Minus, Lock } from "lucide-react";
import { useTierAccess } from "@/hooks/useTierAccess";
import { UpgradeNudge } from "@/components/tier/UpgradeNudge";

export interface OracleStatusStripProps {
  assetId: string;
  sentiment: "bullish" | "neutral" | "bearish";
  confidenceScore: number;
  priceStability: string;
  interpretationVersion: number;
  generatedAt: string;
}

const sentimentConfig = {
  bullish: {
    icon: TrendingUp,
    color: "text-emerald-400",
    rim: "shadow-[0_0_8px_rgba(16,185,129,0.3)]",
    border: "border-emerald-500/30"
  },
  neutral: {
    icon: Minus,
    color: "text-white/50",
    rim: "shadow-[0_0_4px_rgba(255,255,255,0.1)]",
    border: "border-white/10"
  },
  bearish: {
    icon: TrendingDown,
    color: "text-red-400",
    rim: "shadow-[0_0_8px_rgba(239,68,68,0.3)]",
    border: "border-red-500/30"
  }
};

export function OracleStatusStrip({
  assetId,
  sentiment,
  confidenceScore,
  priceStability,
  interpretationVersion,
  generatedAt
}: OracleStatusStripProps) {
  const { features, isLocked } = useTierAccess();
  const config = sentimentConfig[sentiment];
  const SentimentIcon = config.icon;

  const stabilityLabel = 
    priceStability === "high" || priceStability === "stable" ? "High" :
    priceStability === "medium" || priceStability === "moderate" ? "Med" : "Low";

  const formatRelativeTime = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "now";
    if (mins < 60) return `${mins}m`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h`;
    return `${Math.floor(hrs / 24)}d`;
  };

  return (
    <div 
      className={`
        flex items-center gap-4 px-4 py-3 
        rounded bg-black/40 border ${config.border} ${config.rim}
        min-w-[220px] h-[64px]
      `}
    >
      <div className="flex items-center gap-2">
        <div className={`w-6 h-6 rounded-full flex items-center justify-center bg-black/60 ${config.border}`}>
          <SentimentIcon className={`w-3.5 h-3.5 ${config.color}`} />
        </div>
        <span className="text-[10px] text-white/40 uppercase tracking-wider font-medium">
          {assetId.slice(0, 8)}
        </span>
      </div>

      <div className="flex items-center gap-3 text-xs">
        {features.oracleConfidence ? (
          <div className="text-center">
            <div className="text-white font-mono text-sm">{Math.round(confidenceScore)}%</div>
            <div className="text-[9px] text-white/30 uppercase">Conf</div>
          </div>
        ) : (
          <div className="text-center opacity-30 cursor-help group relative">
            <div className="text-white/50 font-mono text-sm">—</div>
            <div className="text-[9px] text-white/20 uppercase">Conf</div>
            <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity">
              <span className="text-[9px] text-amber-400/70 whitespace-nowrap">Scout tier →</span>
            </div>
          </div>
        )}
        
        <div className="w-px h-6 bg-white/10" />
        
        {features.oracleStability ? (
          <div className="text-center">
            <div className="text-white font-mono text-sm">{stabilityLabel}</div>
            <div className="text-[9px] text-white/30 uppercase">Stab</div>
          </div>
        ) : (
          <div className="text-center opacity-30 cursor-help group relative">
            <div className="text-white/50 font-mono text-sm">—</div>
            <div className="text-[9px] text-white/20 uppercase">Stab</div>
            <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity">
              <span className="text-[9px] text-amber-400/70 whitespace-nowrap">Analyst tier →</span>
            </div>
          </div>
        )}
      </div>

      <div className="text-[9px] text-white/20 ml-auto flex items-center gap-2">
        {features.oracleVersioning ? (
          <span>v{interpretationVersion}</span>
        ) : (
          <span className="opacity-30">v—</span>
        )}
        <span className="text-white/10">|</span>
        <span>{formatRelativeTime(generatedAt)}</span>
      </div>
    </div>
  );
}
