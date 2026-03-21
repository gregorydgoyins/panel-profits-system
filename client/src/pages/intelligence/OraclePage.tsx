import { useState, useEffect } from "react";
import { Eye, Activity, Database, Users } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { supabase } from "@/lib/supabaseClient";
import { OracleStatusStrip } from "@/components/oracle/OracleStatusStrip";
import { NightOwlOracleDisplay } from "@/components/oracle/NightOwlOracleDisplay";
import { OracleInterpretation, OracleNarrative } from "@/hooks/useOracleRead";
import { 
  OracleStatusWidget, 
  OracleAlertsWidget, 
  CreatorsWidget, 
  CanonicalPricesWidget 
} from "@/components/oracle/OracleCanonicalWidget";

interface OracleFeedItem {
  assetId: string;
  interpretation: OracleInterpretation;
  narrative: OracleNarrative | null;
}

export default function OraclePage() {
  const [feed, setFeed] = useState<OracleFeedItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());

  const fetchOracleFeed = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const { data: interpretations, error: interpError } = await supabase
        .from("oracle_interpretations")
        .select("*")
        .order("generated_at", { ascending: false })
        .limit(50);

      if (interpError) throw interpError;

      if (!interpretations || interpretations.length === 0) {
        setFeed([]);
        setIsLoading(false);
        return;
      }

      const assetIds = interpretations.map((i) => i.asset_id);
      const { data: narratives, error: narrError } = await supabase
        .from("oracle_narratives")
        .select("*")
        .in("asset_id", assetIds)
        .order("generated_at", { ascending: false });

      if (narrError) throw narrError;

      const narrativeMap = new Map<number, OracleNarrative>();
      narratives?.forEach((n) => {
        if (!narrativeMap.has(n.asset_id)) {
          narrativeMap.set(n.asset_id, n);
        }
      });

      const feedItems: OracleFeedItem[] = interpretations.map((interp) => ({
        assetId: String(interp.asset_id),
        interpretation: interp,
        narrative: narrativeMap.get(interp.asset_id) || null,
      }));

      setFeed(feedItems);
      setLastRefresh(new Date());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch Oracle feed");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchOracleFeed();
  }, []);

  const relativeTime = () => {
    const diff = Date.now() - lastRefresh.getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "now";
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  };

  return (
    <div className="min-h-screen bg-black p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between border-b border-white/5 pb-4">
          <div>
            <h1 className="text-xl font-semibold tracking-wide text-white/90">ORACLE</h1>
            <p className="text-xs text-white/40 mt-0.5">
              Interpreted market intelligence
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-white/30">
            <span>Updated {relativeTime()}</span>
            <span className="text-white/20">|</span>
            <span>v1</span>
          </div>
        </div>

        <div className="overflow-x-auto scrollbar-thin scrollbar-thumb-white/10">
          <div className="flex items-center gap-3 min-w-max py-2">
            {feed.length > 0 ? (
              feed.map((item) => (
                <OracleStatusStrip
                  key={item.assetId}
                  assetId={item.assetId}
                  sentiment={item.interpretation.sentiment}
                  confidenceScore={item.interpretation.confidence_score}
                  priceStability={item.interpretation.price_stability}
                  interpretationVersion={item.interpretation.interpretation_version}
                  generatedAt={item.interpretation.generated_at}
                />
              ))
            ) : (
              <div className="flex items-center gap-2 px-4 py-3 text-xs text-white/30 border border-white/5 rounded bg-black/20">
                <Activity className="w-3 h-3" />
                <span>Awaiting Oracle data...</span>
              </div>
            )}
          </div>
        </div>

        {error && (
          <Card className="border-red-500/30 bg-red-950/20">
            <CardContent className="py-4">
              <p className="text-red-400 text-sm">{error}</p>
            </CardContent>
          </Card>
        )}

        {/* Canon Alignment: Canonical Data from Supabase */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <OracleStatusWidget />
          <OracleAlertsWidget limit={5} />
          <CanonicalPricesWidget limit={8} />
        </div>

        {/* Creators Section */}
        <div className="pt-4">
          <CreatorsWidget limit={6} />
        </div>

        {!isLoading && feed.length === 0 && (
          <div className="py-16 text-center">
            <Eye className="w-10 h-10 text-white/10 mx-auto mb-3" />
            <p className="text-sm text-white/30 italic">Awaiting Oracle interpretation</p>
          </div>
        )}

        <div className="space-y-4">
          {feed.map((item) => (
            <NightOwlOracleDisplay
              key={item.assetId}
              assetId={item.assetId}
              interpretation={item.interpretation}
              narrative={item.narrative}
              isLoading={false}
            />
          ))}
        </div>

        <div className="pt-8 border-t border-white/5">
          <p className="text-xs text-white/20 text-center italic">
            Oracle outputs are probabilistic interpretations, not guarantees.
          </p>
        </div>
      </div>
    </div>
  );
}
