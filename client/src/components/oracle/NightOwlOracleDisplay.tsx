import { OracleInterpretation, OracleNarrative } from "@/hooks/useOracleRead";
import { Eye, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { useTierAccess } from "@/hooks/useTierAccess";

export interface NightOwlOracleDisplayProps {
  assetId: string;
  interpretation: OracleInterpretation | null;
  narrative: OracleNarrative | null;
  isLoading?: boolean;
}

const sentimentConfig = {
  bullish: {
    icon: TrendingUp,
    color: "text-emerald-400",
    label: "Bullish"
  },
  neutral: {
    icon: Minus,
    color: "text-white/50",
    label: "Neutral"
  },
  bearish: {
    icon: TrendingDown,
    color: "text-red-400",
    label: "Bearish"
  }
};

export function NightOwlOracleDisplay({
  assetId,
  interpretation,
  narrative,
  isLoading
}: NightOwlOracleDisplayProps) {
  const { features, getAccessLevel } = useTierAccess();
  const narrativeAccess = getAccessLevel('oracleNarrative');

  if (isLoading) {
    return (
      <div className="rounded border border-white/5 bg-black/30 p-5">
        <div className="flex items-center gap-2 mb-4">
          <Eye className="w-4 h-4 text-indigo-400/50 animate-pulse" />
          <span className="text-xs text-white/30">Loading...</span>
        </div>
        <div className="space-y-2">
          <div className="h-3 bg-white/5 rounded w-3/4" />
          <div className="h-3 bg-white/5 rounded w-1/2" />
        </div>
      </div>
    );
  }

  if (!interpretation && !narrative) {
    return (
      <div className="rounded border border-white/5 bg-black/30 p-5">
        <div className="flex items-center gap-2">
          <Eye className="w-4 h-4 text-white/20" />
          <span className="text-xs text-white/30 italic">Awaiting Oracle interpretation</span>
        </div>
      </div>
    );
  }

  const sentiment = interpretation?.sentiment ?? "neutral";
  const config = sentimentConfig[sentiment];
  const SentimentIcon = config.icon;

  const formatTimestamp = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  };

  const renderNarrative = () => {
    if (!narrative?.narrative_text) return null;
    
    const text = narrative.narrative_text;
    
    if (narrativeAccess === 'full') {
      return (
        <p className="text-sm text-white/70 leading-relaxed font-light">
          {text}
        </p>
      );
    }
    
    if (narrativeAccess === 'partial') {
      const partialText = text.slice(0, 200);
      return (
        <div>
          <p className="text-sm text-white/70 leading-relaxed font-light">
            {partialText}...
          </p>
          <span className="text-xs text-amber-400/60 mt-2 block">
            Full narrative at Architect →
          </span>
        </div>
      );
    }
    
    if (narrativeAccess === 'preview') {
      const previewText = text.slice(0, 100);
      return (
        <div>
          <p className="text-sm text-white/50 leading-relaxed font-light opacity-70">
            {previewText}...
          </p>
          <span className="text-xs text-amber-400/60 mt-2 block">
            Expand narrative in Strategist →
          </span>
        </div>
      );
    }
    
    return (
      <p className="text-sm text-white/30 italic">
        Narrative available in Analyst →
      </p>
    );
  };

  return (
    <div className="rounded border border-white/5 bg-black/30">
      <div className="px-5 py-3 border-b border-white/5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Eye className="w-4 h-4 text-indigo-400/60" />
            <span className="text-xs text-white/50 font-medium">Night Owl</span>
            <span className="text-[10px] text-white/30 uppercase tracking-wider">
              {assetId.slice(0, 8)}
            </span>
            {interpretation && (
              <div className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-black/40 border border-white/10`}>
                <SentimentIcon className={`w-3 h-3 ${config.color}`} />
                <span className={`text-[10px] ${config.color} uppercase tracking-wide`}>
                  {config.label}
                </span>
              </div>
            )}
          </div>
          {interpretation && features.oracleConfidence && (
            <div className="h-1.5 w-24 bg-black/40 rounded-full overflow-hidden">
              <div 
                className="h-full bg-indigo-500/60 rounded-full"
                style={{ width: `${interpretation.confidence_score}%` }}
              />
            </div>
          )}
          {interpretation && !features.oracleConfidence && (
            <div className="h-1.5 w-24 bg-black/20 rounded-full opacity-30" title="Confidence in Scout tier →" />
          )}
        </div>
      </div>

      {narrative && (
        <div className="px-5 py-4">
          {renderNarrative()}
        </div>
      )}

      <div className="px-5 py-2 border-t border-white/5 flex items-center gap-4 text-[10px] text-white/20">
        {interpretation && (
          <>
            {features.oracleStability ? (
              <span>Stability: {interpretation.price_stability}</span>
            ) : (
              <span className="opacity-30">Stability: —</span>
            )}
            {features.oracleVersioning ? (
              <span>v{interpretation.interpretation_version}</span>
            ) : (
              <span className="opacity-30">v—</span>
            )}
            <span>{formatTimestamp(interpretation.generated_at)}</span>
          </>
        )}
        {narrative && narrative.model_used && (
          <span className="ml-auto text-white/15">via {narrative.model_used}</span>
        )}
      </div>
    </div>
  );
}
