import { useEffect, useState } from "react";
import { Zap, Lock } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { supabase } from "@/lib/supabaseClient";
import { OracleSignal } from "@/hooks/useOracleRead";
import { useTierAccess } from "@/hooks/useTierAccess";

/**
 * CANONICAL INTELLIGENCE RULE:
 * If no real data exists, render nothing.
 * No placeholders. No loading UI. No invention.
 */

const truthTierConfig: Record<
  string,
  { label: string; color: string; dotColor: string }
> = {
  canonical: { label: "CANONICAL", color: "text-cyan-400", dotColor: "bg-cyan-400" },
  verified: { label: "VERIFIED", color: "text-emerald-400", dotColor: "bg-emerald-400" },
  probable: { label: "PROBABLE", color: "text-amber-400", dotColor: "bg-amber-400" },
  speculative: { label: "SPECULATIVE", color: "text-red-400", dotColor: "bg-red-400" },
  unknown: { label: "UNKNOWN", color: "text-white/30", dotColor: "bg-white/30" },
};

export default function PPIBPage() {
  const [signals, setSignals] = useState<OracleSignal[]>([]);
  const [loaded, setLoaded] = useState(false);

  const { features, getAccessLevel } = useTierAccess();

  useEffect(() => {
    const run = async () => {
      const { data, error } = await supabase
        .from("oracle_signals")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(10);

      if (!error && data && data.length > 0) {
        setSignals(data);
      }

      setLoaded(true);
    };

    run();
  }, []);

  // 🔒 HARD GATE — no data, no UI
  if (!loaded || signals.length === 0) {
    return null;
  }

  const canSee = (tier: string): boolean => {
    if (tier === "speculative" || tier === "unknown") return true;
    if (tier === "probable") return features.ppibProbable;
    if (tier === "verified") return features.ppibVerified;
    if (tier === "canonical") {
      const access = getAccessLevel("ppibCanonical");
      return access === "full" || access === "preview";
    }
    return false;
  };

  const isPreview = (tier: string): boolean =>
    tier === "canonical" && getAccessLevel("ppibCanonical") === "preview";

  const visibleSignals = signals.filter(
    s => canSee(s.truth_tier || "unknown")
  );

  if (visibleSignals.length === 0) {
    return null;
  }

  return (
    <div className="min-h-screen bg-black p-6">
      <div className="max-w-5xl mx-auto space-y-4">
        {visibleSignals.map(signal => {
          const tier = signal.truth_tier || "unknown";
          const cfg = truthTierConfig[tier] ?? truthTierConfig.unknown;
          const preview = isPreview(tier);

          return (
            <Card
              key={signal.id}
              className={`bg-black/30 border border-white/5 ${
                preview ? "opacity-50" : ""
              }`}
            >
              <CardContent className="flex items-center gap-4 py-4 px-5">
                <div className={`w-2 h-2 rounded-full ${cfg.dotColor}`} />

                <div className="flex-1">
                  <div className="flex items-center gap-2 text-xs uppercase tracking-wide">
                    <span className={cfg.color}>{cfg.label}</span>
                    {preview && <Lock className="w-3 h-3 text-white/30" />}
                  </div>

                  <div className="text-sm text-white/80 mt-1">
                    {signal.signal_type}
                  </div>
                </div>

                <Zap className="w-4 h-4 text-white/20" />
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
