import React from "react";
import { useQuery } from "@tanstack/react-query";
import { TrendingUp, TrendingDown, AlertTriangle, Users } from "lucide-react";

interface NetDemandAsset {
  asset_id: string;
  buy_volume: string;
  sell_volume: string;
  net_demand: string;
  order_count: string;
  unique_npcs: string;
  pressure_direction: "bullish" | "bearish" | "neutral";
}

interface ImbalanceData {
  total_orders: string;
  buy_count: string;
  sell_count: string;
  total_buy_volume: string;
  total_sell_volume: string;
  net_volume: string;
  buy_volume_pct: string;
  sell_volume_pct: string;
  unique_assets: string;
  unique_npcs: string;
  unique_houses: string;
  imbalance_ratio: number;
  imbalance_label: "buy_heavy" | "sell_heavy" | "balanced";
}

interface HouseData {
  house_id: string;
  net_pressure: string;
  order_count: string;
  avg_size: string;
  direction_sign: string;
}

interface DivergenceData {
  houses: HouseData[];
  divergence_index: number;
  divergence_label: "high_conflict" | "moderate_divergence" | "consensus";
  summary: {
    bullish_houses: string[];
    bearish_houses: string[];
    neutral_houses: string[];
  };
}

export default function MarketPulse() {
  const { data: netDemandResponse, isLoading: netDemandLoading, error: netDemandError } = useQuery({
    queryKey: ["intelligence", "net-demand"],
    queryFn: async () => {
      const res = await fetch("/api/npc/debug/shadow-orders/aggregate/net-demand");
      if (!res.ok) throw new Error("Failed to fetch net demand");
      return res.json();
    },
    refetchInterval: 30000,
  });

  const { data: imbalanceResponse, isLoading: imbalanceLoading, error: imbalanceError } = useQuery({
    queryKey: ["intelligence", "imbalance"],
    queryFn: async () => {
      const res = await fetch("/api/npc/debug/shadow-orders/aggregate/imbalance");
      if (!res.ok) throw new Error("Failed to fetch imbalance");
      return res.json();
    },
    refetchInterval: 30000,
  });

  const { data: divergenceResponse, isLoading: divergenceLoading, error: divergenceError } = useQuery({
    queryKey: ["intelligence", "house-divergence"],
    queryFn: async () => {
      const res = await fetch("/api/npc/debug/shadow-orders/aggregate/house-divergence");
      if (!res.ok) throw new Error("Failed to fetch house divergence");
      return res.json();
    },
    refetchInterval: 30000,
  });

  const netDemandData: NetDemandAsset[] = netDemandResponse?.data || [];
  const netDemandCount: number = netDemandResponse?.count ?? 0;
  const imbalanceData: ImbalanceData | null = imbalanceResponse?.data || null;
  const divergenceData: DivergenceData | null = divergenceResponse?.data || null;

  return (
    <div className="space-y-6 font-light">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <PulseCard
          title="Net Demand"
          description="Assets with building buy/sell pressure"
          icon={<TrendingUp className="w-5 h-5" />}
          status={netDemandLoading ? "loading" : netDemandError ? "error" : "ready"}
          value={netDemandCount > 0 ? `${netDemandCount} assets` : undefined}
        />
        <PulseCard
          title="Market Imbalance"
          description="Overall buy/sell skew across all assets"
          icon={<AlertTriangle className="w-5 h-5" />}
          status={imbalanceLoading ? "loading" : imbalanceError ? "error" : "ready"}
          value={imbalanceData ? imbalanceData.imbalance_label.replace("_", " ") : undefined}
          subvalue={imbalanceData ? `Ratio: ${imbalanceData.imbalance_ratio}` : undefined}
        />
        <PulseCard
          title="House Divergence"
          description="Where Houses disagree on direction"
          icon={<Users className="w-5 h-5" />}
          status={divergenceLoading ? "loading" : divergenceError ? "error" : "ready"}
          value={divergenceData ? divergenceData.divergence_label.replace("_", " ") : undefined}
          subvalue={divergenceData ? `Index: ${divergenceData.divergence_index}` : undefined}
        />
      </div>

      <div className="bg-black/60 border border-indigo-900/40 rounded p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg text-white tracking-wide">Current Concentration</h3>
          <span className="text-xs text-[#D97706] uppercase tracking-widest">Read-Only</span>
        </div>
        <p className="text-gray-500 text-sm tracking-wide">
          Assets where NPC attention is concentrating.
        </p>
        <div className="mt-4 space-y-1">
          {netDemandLoading ? (
            <div className="text-gray-600 text-sm">Loading...</div>
          ) : netDemandError ? (
            <div className="text-gray-600 text-sm">Unable to load data</div>
          ) : netDemandData.length === 0 ? (
            <div className="text-gray-600 text-sm italic">No data available</div>
          ) : (
            netDemandData.slice(0, 10).map((asset) => (
              <AssetHeatRow
                key={asset.asset_id}
                symbol={asset.asset_id}
                direction={asset.pressure_direction}
                buyVolume={parseInt(asset.buy_volume) || 0}
                sellVolume={parseInt(asset.sell_volume) || 0}
                netDemand={parseInt(asset.net_demand) || 0}
              />
            ))
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-black/60 border border-indigo-900/40 rounded p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg text-white tracking-wide">Consensus Zones</h3>
            <span className="text-xs text-[#D97706] uppercase tracking-widest">Observation</span>
          </div>
          <p className="text-gray-500 text-sm tracking-wide">
            Assets where all Houses agree on direction.
          </p>
          <div className="mt-4">
            {divergenceLoading ? (
              <div className="text-gray-600 text-sm">Loading...</div>
            ) : divergenceError ? (
              <div className="text-gray-600 text-sm">Unable to load data</div>
            ) : divergenceData && divergenceData.divergence_label === "consensus" ? (
              <div className="text-gray-400 text-sm tracking-wide">
                Houses in agreement
                {divergenceData.summary.bullish_houses.length > 0 && (
                  <span className="text-gray-500"> (leaning: {divergenceData.summary.bullish_houses.length > divergenceData.summary.bearish_houses.length ? "bullish" : "bearish"})</span>
                )}
              </div>
            ) : (
              <div className="text-gray-600 text-sm italic">No consensus detected</div>
            )}
          </div>
        </div>

        <div className="bg-black/60 border border-indigo-900/40 rounded p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg text-white tracking-wide">Disagreement Zones</h3>
            <span className="text-xs text-[#D97706] uppercase tracking-widest">Observation</span>
          </div>
          <p className="text-gray-500 text-sm tracking-wide">
            Assets where Houses have conflicting views.
          </p>
          <div className="mt-4">
            {divergenceLoading ? (
              <div className="text-gray-600 text-sm">Loading...</div>
            ) : divergenceError ? (
              <div className="text-gray-600 text-sm">Unable to load data</div>
            ) : divergenceData && divergenceData.divergence_index > 0 ? (
              <div className="space-y-2 text-sm tracking-wide">
                <div className="text-gray-400">
                  <span className="text-green-600/70">Bullish:</span> {divergenceData.summary.bullish_houses.join(", ") || "None"}
                </div>
                <div className="text-gray-400">
                  <span className="text-red-600/70">Bearish:</span> {divergenceData.summary.bearish_houses.join(", ") || "None"}
                </div>
              </div>
            ) : (
              <div className="text-gray-600 text-sm italic">No disagreement detected</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function PulseCard({ 
  title, 
  description, 
  icon, 
  status,
  value,
  subvalue
}: { 
  title: string; 
  description: string; 
  icon: React.ReactNode; 
  status: "loading" | "ready" | "error";
  value?: string;
  subvalue?: string;
}) {
  return (
    <div className="bg-black/60 border border-indigo-900/40 rounded p-4">
      <div className="flex items-center gap-3 mb-2">
        <div className="text-indigo-400">{icon}</div>
        <h3 className="text-white tracking-wide">{title}</h3>
      </div>
      <p className="text-gray-500 text-sm tracking-wide">{description}</p>
      {value && status === "ready" && (
        <div className="mt-3">
          <span className="text-white text-lg capitalize tracking-wide">{value}</span>
          {subvalue && <span className="text-gray-500 text-sm ml-2">{subvalue}</span>}
        </div>
      )}
      <div className="mt-3 text-xs text-gray-600 tracking-wide">
        {status === "loading" && "○ Loading..."}
        {status === "ready" && "● Connected"}
        {status === "error" && "○ Unavailable"}
      </div>
    </div>
  );
}

function AssetHeatRow({ 
  symbol, 
  direction, 
  buyVolume,
  sellVolume,
  netDemand
}: { 
  symbol: string; 
  direction: "bullish" | "bearish" | "neutral"; 
  buyVolume: number;
  sellVolume: number;
  netDemand: number;
}) {
  const directionColor = 
    direction === "bullish" ? "text-green-600/70" :
    direction === "bearish" ? "text-red-600/70" : "text-gray-500";
  
  const DirectionIcon = 
    direction === "bullish" ? TrendingUp :
    direction === "bearish" ? TrendingDown : AlertTriangle;

  return (
    <div className="flex items-center justify-between py-2 border-b border-indigo-900/30 last:border-0">
      <div className="flex items-center gap-3">
        <span className="text-white font-mono text-sm tracking-wide">{symbol}</span>
        <DirectionIcon className={`w-4 h-4 ${directionColor}`} />
        <span className={`text-xs ${directionColor} capitalize tracking-wide`}>{direction}</span>
      </div>
      <div className="flex items-center gap-4 text-xs text-gray-500 tracking-wide">
        <span>Buy: {buyVolume}</span>
        <span>Sell: {sellVolume}</span>
        <span className="text-gray-400">Net: {netDemand}</span>
      </div>
    </div>
  );
}
