import React from "react";
import { OracleSignal } from "@/hooks/useOracleRead";
import { AlertTriangle, Zap, TrendingUp, Bell, Activity, Shield } from "lucide-react";

export interface PPIBSignalBadgeProps {
  signal: OracleSignal;
}

export interface PPIBSignalBadgeListProps {
  assetId: string;
  signals: OracleSignal[];
  maxDisplay?: number;
}

const truthTierConfig = {
  verified: {
    color: "text-emerald-400",
    bg: "bg-emerald-500/20",
    border: "border-emerald-500/40"
  },
  probable: {
    color: "text-amber-400",
    bg: "bg-amber-500/20",
    border: "border-amber-500/40"
  },
  speculative: {
    color: "text-purple-400",
    bg: "bg-purple-500/20",
    border: "border-purple-500/40"
  }
};

const signalTypeIcons: Record<string, typeof AlertTriangle> = {
  volatility_spike: Zap,
  price_surge: TrendingUp,
  alert: AlertTriangle,
  news_impact: Bell,
  momentum: Activity
};

function getSignalIcon(signalType?: string) {
  if (!signalType) return Shield;
  return signalTypeIcons[signalType] ?? Shield;
}

export function PPIBSignalBadge({ signal }: PPIBSignalBadgeProps) {
  const tier = signal.truth_tier ?? "speculative";
  const config = truthTierConfig[tier] ?? truthTierConfig.speculative;
  const Icon = getSignalIcon(signal.signal_type);

  const confidenceOpacity = signal.confidence 
    ? Math.max(0.5, signal.confidence / 100) 
    : 0.7;

  return (
    <div
      className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-md border ${config.border} ${config.bg}`}
      style={{ opacity: confidenceOpacity }}
    >
      <Icon className={`w-3.5 h-3.5 ${config.color}`} />
      <span className={`text-xs font-medium ${config.color}`}>
        {signal.signal_type?.replace(/_/g, " ") ?? "Signal"}
      </span>
      {signal.confidence !== undefined && (
        <span className="text-xs text-muted-foreground">
          {signal.confidence.toFixed(0)}%
        </span>
      )}
    </div>
  );
}

export function PPIBSignalBadgeList({ 
  assetId, 
  signals, 
  maxDisplay = 5 
}: PPIBSignalBadgeListProps) {
  if (!signals || signals.length === 0) {
    return null;
  }

  const displaySignals = signals.slice(0, maxDisplay);
  const remainingCount = signals.length - maxDisplay;

  return (
    <div className="flex flex-wrap gap-2">
      {displaySignals.map((signal) => (
        <React.Fragment key={signal.id}>
          <PPIBSignalBadge signal={signal} />
        </React.Fragment>
      ))}
      {remainingCount > 0 && (
        <div className="inline-flex items-center px-2.5 py-1.5 rounded-md bg-white/5 border border-white/10">
          <span className="text-xs text-muted-foreground">
            +{remainingCount} more
          </span>
        </div>
      )}
    </div>
  );
}
