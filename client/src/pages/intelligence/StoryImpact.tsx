import { useQuery } from "@tanstack/react-query";
import { Newspaper, TrendingUp, Eye, EyeOff } from "lucide-react";

interface StoryAttribution {
  story_id: string;
  headline?: string;
  attribution_pct: number;
  house_count?: number;
}

interface AggregationData {
  attributions: StoryAttribution[];
  total_orders?: number;
  forensic_integrity?: boolean;
}

export default function StoryImpact() {
  const { data: netDemandResponse, isLoading: netDemandLoading } = useQuery({
    queryKey: ["intelligence", "net-demand"],
    queryFn: async () => {
      const res = await fetch("/api/npc/debug/shadow-orders/aggregate/net-demand");
      if (!res.ok) throw new Error("Failed to fetch net demand");
      return res.json();
    },
    refetchInterval: 30000,
  });

  const topAssetId = netDemandResponse?.data?.[0]?.asset_id;

  const { data: aggregationResponse, isLoading: aggregationLoading, error: aggregationError } = useQuery({
    queryKey: ["intelligence", "aggregation", topAssetId],
    queryFn: async () => {
      if (!topAssetId) return null;
      const res = await fetch(`/api/explain/aggregation/${topAssetId}`);
      if (!res.ok) throw new Error("Failed to fetch aggregation");
      return res.json();
    },
    enabled: !!topAssetId,
    refetchInterval: 30000,
  });

  const aggregationData: AggregationData | null = aggregationResponse?.data || null;
  const attributions = aggregationData?.attributions || [];
  const isLoading = netDemandLoading || aggregationLoading;

  return (
    <div className="space-y-6 font-light">
      <div className="bg-[#D97706]/15 border border-[#D97706]/40 rounded px-4 py-3">
        <p className="text-[#D97706] text-sm tracking-wide">
          Stories influence NPC thinking, not prices. This view shows which stories 
          shaped attention, not which ones "moved the market."
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-black/60 border border-indigo-900/40 rounded p-6">
          <div className="flex items-center gap-3 mb-4">
            <TrendingUp className="w-5 h-5 text-indigo-400" />
            <h3 className="text-lg text-white tracking-wide">High-Impact Stories</h3>
          </div>
          <p className="text-gray-500 text-sm mb-4 tracking-wide">
            Stories that shaped the most NPC attention.
          </p>
          <div className="space-y-2">
            {isLoading ? (
              <div className="text-gray-600 text-sm">Loading...</div>
            ) : aggregationError ? (
              <div className="text-gray-600 text-sm">Unable to load data</div>
            ) : attributions.length === 0 ? (
              <div className="text-gray-600 text-sm italic">No story data available</div>
            ) : (
              attributions
                .filter(a => a.attribution_pct > 10)
                .slice(0, 5)
                .map((attr) => (
                  <StoryRow 
                    key={attr.story_id}
                    headline={attr.headline || attr.story_id.slice(0, 8)}
                    attribution={attr.attribution_pct}
                    housesAttending={attr.house_count || 0}
                  />
                ))
            )}
          </div>
          {!isLoading && !aggregationError && attributions.filter(a => a.attribution_pct > 10).length === 0 && attributions.length > 0 && (
            <div className="mt-4 text-gray-600 text-sm italic">
              No high-impact stories (attribution &gt;10%)
            </div>
          )}
        </div>

        <div className="bg-black/60 border border-indigo-900/40 rounded p-6">
          <div className="flex items-center gap-3 mb-4">
            <EyeOff className="w-5 h-5 text-gray-500" />
            <h3 className="text-lg text-white tracking-wide">Low-Impact Stories</h3>
          </div>
          <p className="text-gray-500 text-sm mb-4 tracking-wide">
            Stories that received minimal NPC attention.
          </p>
          <div className="space-y-2">
            {isLoading ? (
              <div className="text-gray-600 text-sm">Loading...</div>
            ) : aggregationError ? (
              <div className="text-gray-600 text-sm">Unable to load data</div>
            ) : attributions.length === 0 ? (
              <div className="text-gray-600 text-sm italic">No story data available</div>
            ) : (
              attributions
                .filter(a => a.attribution_pct <= 10)
                .slice(0, 5)
                .map((attr) => (
                  <StoryRow 
                    key={attr.story_id}
                    headline={attr.headline || attr.story_id.slice(0, 8)}
                    attribution={attr.attribution_pct}
                    housesAttending={attr.house_count || 0}
                    ignored
                  />
                ))
            )}
          </div>
        </div>
      </div>

      <div className="bg-black/60 border border-indigo-900/40 rounded p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <Eye className="w-5 h-5 text-indigo-400" />
            <h3 className="text-lg text-white tracking-wide">Story Attribution Breakdown</h3>
          </div>
          <span className="text-xs text-[#D97706] uppercase tracking-widest">Read-Only</span>
        </div>
        <p className="text-gray-500 text-sm mb-4 tracking-wide">
          Attribution percentages for asset: <span className="font-mono text-gray-400">{topAssetId || "—"}</span>
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-indigo-900/40">
                <th className="text-left text-gray-500 py-2 tracking-wide">Story ID</th>
                <th className="text-right text-gray-500 py-2 tracking-wide">Attribution</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={2} className="text-gray-600 py-3">Loading...</td>
                </tr>
              ) : aggregationError ? (
                <tr>
                  <td colSpan={2} className="text-gray-600 py-3">Unable to load data</td>
                </tr>
              ) : attributions.length === 0 ? (
                <tr>
                  <td colSpan={2} className="text-gray-600 py-3 italic">No attribution data</td>
                </tr>
              ) : (
                attributions.map((attr) => (
                  <tr key={attr.story_id} className="border-b border-indigo-900/30">
                    <td className="text-gray-400 py-3 font-mono text-xs tracking-wide">{attr.story_id}</td>
                    <td className="text-right text-gray-300 py-3 tracking-wide">{attr.attribution_pct}%</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {aggregationData?.forensic_integrity === true && (
          <div className="mt-4 text-xs text-gray-600 tracking-wide">
            ● Forensic integrity verified
          </div>
        )}
      </div>
    </div>
  );
}

function StoryRow({ 
  headline, 
  attribution, 
  housesAttending,
  ignored = false
}: { 
  headline: string; 
  attribution: number; 
  housesAttending: number;
  ignored?: boolean;
}) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-indigo-900/30 last:border-0">
      <div className="flex items-center gap-3">
        <Newspaper className={`w-4 h-4 ${ignored ? "text-gray-600" : "text-indigo-400"}`} />
        <span className={`${ignored ? "text-gray-600" : "text-gray-300"} text-sm truncate max-w-[200px] tracking-wide`}>
          {headline}
        </span>
      </div>
      <div className="flex items-center gap-4 text-xs tracking-wide">
        <span className="text-gray-500">
          {attribution > 0 ? `${attribution}%` : "—"}
        </span>
        <span className="text-gray-600">
          {housesAttending > 0 ? `${housesAttending} Houses` : "—"}
        </span>
      </div>
    </div>
  );
}
