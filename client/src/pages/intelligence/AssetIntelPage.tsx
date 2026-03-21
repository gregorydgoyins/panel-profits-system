import React, { useState } from "react";
import { useRoute } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Eye, TrendingUp, TrendingDown, Building2, Newspaper, ToggleLeft, ToggleRight, ArrowLeft } from "lucide-react";
import { Link } from "wouter";
import { IntelligenceLayout } from "@/layouts/IntelligenceLayout";
import { IntelligenceGate } from "@/components/intelligence/IntelligenceGate";
import { CAREER_LEVELS } from "@/hooks/useCareerAccess";

interface NetDemandAsset {
  asset_id: string;
  buy_volume: string;
  sell_volume: string;
  net_demand: string;
  order_count: string;
  unique_npcs: string;
  pressure_direction: "bullish" | "bearish" | "neutral";
}

interface HouseAttribution {
  house_id: string;
  attribution_pct: number;
  order_count?: number;
}

interface StoryAttribution {
  story_id: string;
  headline?: string;
  attribution_pct: number;
}

interface AssetExplanation {
  attributions: StoryAttribution[];
  house_breakdown?: HouseAttribution[];
  forensic_integrity?: boolean;
  linkage_method?: string;
}

function AssetIntelContent() {
  const [match, params] = useRoute("/intelligence/asset/:assetId");
  const assetId = params?.assetId ?? "unknown";
  const [counterfactualEnabled, setCounterfactualEnabled] = useState(false);
  const [excludedStory, setExcludedStory] = useState<string | null>(null);

  const { data: netDemandResponse, isLoading: netDemandLoading, error: netDemandError } = useQuery({
    queryKey: ["intelligence", "net-demand", assetId],
    queryFn: async () => {
      const res = await fetch("/api/npc/debug/shadow-orders/aggregate/net-demand");
      if (!res.ok) throw new Error("Failed to fetch net demand");
      return res.json();
    },
    refetchInterval: 30000,
  });

  const explainUrl = excludedStory 
    ? `/api/explain/asset/${assetId}?exclude_story=${excludedStory}`
    : `/api/explain/asset/${assetId}`;

  const { data: explainResponse, isLoading: explainLoading, error: explainError } = useQuery({
    queryKey: ["intelligence", "explain-asset", assetId, excludedStory],
    queryFn: async () => {
      const res = await fetch(explainUrl);
      if (!res.ok) throw new Error("Failed to fetch asset explanation");
      return res.json();
    },
    refetchInterval: 30000,
  });

  const netDemandData: NetDemandAsset[] = netDemandResponse?.data || [];
  const assetData = netDemandData.find(a => a.asset_id === assetId);
  const explainData: AssetExplanation | null = explainResponse?.data || null;
  const storyAttributions = explainData?.attributions || [];

  return (
    <IntelligenceLayout>
      <div className="max-w-6xl mx-auto space-y-6 font-light">
        <Link href="/intelligence" className="text-indigo-400 hover:text-indigo-300 text-sm flex items-center gap-1 tracking-wide">
          <ArrowLeft className="w-4 h-4" /> Back to Intelligence Bureau
        </Link>
        
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg">
            <Eye className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl text-white tracking-wide">Asset Intelligence</h1>
            <p className="text-gray-500 font-mono text-sm">{assetId}</p>
          </div>
        </div>

        <div className="bg-[#D97706]/20 border border-[#D97706]/50 rounded px-4 py-3">
          <p className="text-[#D97706] text-sm tracking-wide">
            <span className="uppercase tracking-widest">Read-Only</span> — This shows what NPCs think about this asset. 
            It is not a price prediction or trading recommendation.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <MetricCard
            title="Pressure Direction"
            value={assetData?.pressure_direction || "—"}
            subtitle="Net direction of NPC attention"
            icon={assetData?.pressure_direction === "bullish" ? <TrendingUp className="w-5 h-5" /> : 
                  assetData?.pressure_direction === "bearish" ? <TrendingDown className="w-5 h-5" /> :
                  <TrendingUp className="w-5 h-5" />}
            loading={netDemandLoading}
            error={!!netDemandError}
          />
          <MetricCard
            title="Buy Volume"
            value={assetData ? parseInt(assetData.buy_volume).toString() : "—"}
            subtitle="Shadow order buy pressure"
            icon={<TrendingUp className="w-5 h-5 text-gray-500" />}
            loading={netDemandLoading}
            error={!!netDemandError}
          />
          <MetricCard
            title="Sell Volume"
            value={assetData ? parseInt(assetData.sell_volume).toString() : "—"}
            subtitle="Shadow order sell pressure"
            icon={<TrendingDown className="w-5 h-5 text-gray-500" />}
            loading={netDemandLoading}
            error={!!netDemandError}
          />
        </div>

        <div className="bg-black/60 border border-indigo-900/40 rounded p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <Building2 className="w-5 h-5 text-indigo-400" />
              <h3 className="text-lg text-white tracking-wide">Asset Metrics</h3>
            </div>
            <p className="text-gray-600 text-sm tracking-wide">Raw values from NPC observation</p>
          </div>
          
          {netDemandLoading ? (
            <div className="text-gray-600 text-sm">Loading...</div>
          ) : netDemandError ? (
            <div className="text-gray-600 text-sm">Unable to load data</div>
          ) : !assetData ? (
            <div className="text-gray-600 text-sm italic">No data for this asset</div>
          ) : (
            <div className="space-y-3">
              <MetricRow label="Net Demand" value={parseInt(assetData.net_demand).toString()} />
              <MetricRow label="Order Count" value={assetData.order_count} />
              <MetricRow label="Unique NPCs" value={assetData.unique_npcs} />
            </div>
          )}
        </div>

        <div className="bg-black/60 border border-indigo-900/40 rounded p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <Newspaper className="w-5 h-5 text-indigo-400" />
              <h3 className="text-lg text-white tracking-wide">Story Attribution</h3>
            </div>
            <p className="text-gray-600 text-sm tracking-wide">Which stories shaped this attention</p>
          </div>
          
          {explainLoading ? (
            <div className="text-gray-600 text-sm">Loading...</div>
          ) : explainError ? (
            <div className="text-gray-600 text-sm">Unable to load data</div>
          ) : storyAttributions.length === 0 ? (
            <div className="text-gray-600 text-sm italic">No story attribution data</div>
          ) : (
            <div className="space-y-3">
              {storyAttributions.map((attr) => (
                <StoryAttributionRow 
                  key={attr.story_id}
                  storyId={attr.story_id} 
                  headline={attr.headline || attr.story_id.slice(0, 12)} 
                  percentage={attr.attribution_pct}
                  onExclude={() => counterfactualEnabled && setExcludedStory(excludedStory === attr.story_id ? null : attr.story_id)}
                  isExcluded={excludedStory === attr.story_id}
                  counterfactualEnabled={counterfactualEnabled}
                />
              ))}
            </div>
          )}
          {explainData?.forensic_integrity === true && (
            <div className="mt-4 text-xs text-gray-600 tracking-wide">
              ● Forensic integrity verified ({explainData.linkage_method})
            </div>
          )}
        </div>

        <div className="bg-black/60 border border-purple-900/40 rounded p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              {counterfactualEnabled ? (
                <ToggleRight className="w-6 h-6 text-purple-400 cursor-pointer" onClick={() => {
                  setCounterfactualEnabled(false);
                  setExcludedStory(null);
                }} />
              ) : (
                <ToggleLeft className="w-6 h-6 text-gray-500 cursor-pointer" onClick={() => setCounterfactualEnabled(true)} />
              )}
              <h3 className="text-lg text-white tracking-wide">Counterfactual Mode</h3>
            </div>
            <p className="text-gray-600 text-sm tracking-wide">What if a story never happened?</p>
          </div>
          
          {counterfactualEnabled ? (
            <div className="space-y-4">
              <p className="text-purple-300 text-sm tracking-wide">
                Click "Exclude" on any story above to see what attribution would look like without it.
              </p>
              {excludedStory && (
                <div className="bg-purple-900/20 border border-purple-700/30 rounded p-3">
                  <p className="text-purple-400 text-sm tracking-wide">
                    Excluding story: <span className="font-mono">{excludedStory.slice(0, 16)}...</span>
                  </p>
                  <p className="text-purple-300 text-xs mt-1 tracking-wide">
                    Attribution values above reflect this exclusion.
                  </p>
                  <button 
                    className="mt-2 text-xs text-purple-300 underline tracking-wide"
                    onClick={() => setExcludedStory(null)}
                  >
                    Clear exclusion
                  </button>
                </div>
              )}
            </div>
          ) : (
            <p className="text-gray-600 text-sm tracking-wide">
              Toggle on to explore subtractive counterfactuals.
            </p>
          )}
        </div>
      </div>
    </IntelligenceLayout>
  );
}

function MetricCard({ 
  title, 
  value, 
  subtitle, 
  icon,
  loading,
  error
}: { 
  title: string; 
  value: string; 
  subtitle: string; 
  icon: React.ReactNode;
  loading?: boolean;
  error?: boolean;
}) {
  return (
    <div className="bg-black/60 border border-indigo-900/40 rounded p-4">
      <div className="flex items-center gap-3 mb-2">
        <div className="text-indigo-400">{icon}</div>
        <h3 className="text-white text-sm tracking-wide">{title}</h3>
      </div>
      <p className="text-2xl text-white mb-1 capitalize tracking-wide">
        {loading ? "..." : error ? "—" : value}
      </p>
      <p className="text-gray-600 text-xs tracking-wide">{subtitle}</p>
    </div>
  );
}

function MetricRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-indigo-900/30 last:border-0">
      <span className="text-gray-500 text-sm tracking-wide">{label}</span>
      <span className="text-white text-sm tracking-wide">{value}</span>
    </div>
  );
}

function StoryAttributionRow({ 
  storyId,
  headline, 
  percentage,
  onExclude,
  isExcluded,
  counterfactualEnabled
}: { 
  storyId: string;
  headline: string; 
  percentage: number;
  onExclude: () => void;
  isExcluded: boolean;
  counterfactualEnabled: boolean;
}) {
  return (
    <div className={`flex items-center justify-between py-2 border-b border-indigo-900/30 last:border-0 ${isExcluded ? "opacity-50 line-through" : ""}`}>
      <div className="flex items-center gap-3">
        <Newspaper className={`w-4 h-4 ${isExcluded ? "text-gray-600" : "text-indigo-400"}`} />
        <span className={`text-sm truncate max-w-[300px] tracking-wide ${isExcluded ? "text-gray-600" : "text-gray-300"}`}>{headline}</span>
      </div>
      <div className="flex items-center gap-3">
        <span className="text-gray-500 text-sm tracking-wide">
          {percentage > 0 ? `${percentage}%` : "—"}
        </span>
        {counterfactualEnabled && (
          <button 
            className={`text-xs tracking-wide ${isExcluded ? "text-purple-300 hover:text-purple-200" : "text-purple-400 hover:text-purple-300"}`}
            onClick={onExclude}
          >
            {isExcluded ? "Include" : "Exclude"}
          </button>
        )}
      </div>
    </div>
  );
}

export default function AssetIntelPage() {
  return (
    <IntelligenceGate requiredLevel={CAREER_LEVELS.BROKER} feature="bureauVisible">
      <AssetIntelContent />
    </IntelligenceGate>
  );
}
