import { useQuery } from "@tanstack/react-query";
import { Building2, TrendingUp, TrendingDown, Minus } from "lucide-react";

const HOUSE_DISPLAY_NAMES: Record<string, { name: string; color: string }> = {
  veidt: { name: "Veidt Industries", color: "from-purple-600 to-indigo-700" },
  comedian: { name: "The Comedian's Estate", color: "from-red-700 to-orange-800" },
  nite_owl: { name: "Nite Owl Holdings", color: "from-amber-700 to-yellow-800" },
  rorschach: { name: "Rorschach Trust", color: "from-gray-700 to-slate-800" },
  silk_spectre: { name: "Silk Spectre Capital", color: "from-pink-700 to-rose-800" },
  dr_manhattan: { name: "Manhattan Investments", color: "from-blue-600 to-cyan-700" },
};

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

export default function HouseLens() {
  const { data: divergenceResponse, isLoading, error } = useQuery({
    queryKey: ["intelligence", "house-divergence"],
    queryFn: async () => {
      const res = await fetch("/api/npc/debug/shadow-orders/aggregate/house-divergence");
      if (!res.ok) throw new Error("Failed to fetch house divergence");
      return res.json();
    },
    refetchInterval: 30000,
  });

  const divergenceData: DivergenceData | null = divergenceResponse?.data || null;
  const houses = divergenceData?.houses || [];

  return (
    <div className="space-y-6 font-light">
      <div className="bg-[#D97706]/15 border border-[#D97706]/40 rounded px-4 py-3">
        <p className="text-[#D97706] text-sm tracking-wide">
          Each House observes the market through its own lens. These views show where they lean, 
          not what will happen.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {isLoading ? (
          <div className="col-span-3 text-gray-600 text-sm">Loading Houses...</div>
        ) : error ? (
          <div className="col-span-3 text-gray-600 text-sm">Unable to load House data</div>
        ) : houses.length === 0 ? (
          Object.entries(HOUSE_DISPLAY_NAMES).map(([id, info]) => (
            <HouseCard 
              key={id} 
              houseId={id}
              displayName={info.name}
              color={info.color}
              netPressure={0}
              orderCount={0}
              direction="neutral"
              status="no_data"
            />
          ))
        ) : (
          houses.map(house => {
            const displayInfo = HOUSE_DISPLAY_NAMES[house.house_id] || {
              name: house.house_id,
              color: "from-gray-700 to-slate-800"
            };
            const direction = parseInt(house.direction_sign) === 1 ? "bullish" :
                             parseInt(house.direction_sign) === -1 ? "bearish" : "neutral";
            return (
              <HouseCard 
                key={house.house_id}
                houseId={house.house_id}
                displayName={displayInfo.name}
                color={displayInfo.color}
                netPressure={parseInt(house.net_pressure) || 0}
                orderCount={parseInt(house.order_count) || 0}
                direction={direction}
                status="connected"
              />
            );
          })
        )}
      </div>

      <div className="bg-black/60 border border-indigo-900/40 rounded p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg text-white tracking-wide">House Conflicts</h3>
          <span className="text-xs text-[#D97706] uppercase tracking-widest">Observation</span>
        </div>
        <p className="text-gray-500 text-sm mb-4 tracking-wide">
          Assets where Houses hold opposing views.
        </p>
        {isLoading ? (
          <div className="text-gray-600 text-sm">Loading...</div>
        ) : error ? (
          <div className="text-gray-600 text-sm">Unable to load data</div>
        ) : divergenceData && divergenceData.divergence_index > 0 ? (
          <div className="space-y-3">
            <ConflictRow 
              asset="Market-wide"
              bullishHouses={divergenceData.summary.bullish_houses}
              bearishHouses={divergenceData.summary.bearish_houses}
            />
            <div className="text-gray-500 text-sm mt-2 tracking-wide">
              Divergence Index: {divergenceData.divergence_index} ({divergenceData.divergence_label.replace("_", " ")})
            </div>
          </div>
        ) : (
          <div className="text-gray-600 text-sm italic">
            No conflicts detected — Houses are in consensus
          </div>
        )}
      </div>

      <div className="bg-black/60 border border-indigo-900/40 rounded p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg text-white tracking-wide">House Summary</h3>
          <span className="text-xs text-[#D97706] uppercase tracking-widest">Read-Only</span>
        </div>
        <p className="text-gray-500 text-sm mb-4 tracking-wide">
          Current lean direction by House.
        </p>
        {isLoading ? (
          <div className="text-gray-600 text-sm">Loading...</div>
        ) : error ? (
          <div className="text-gray-600 text-sm">Unable to load data</div>
        ) : divergenceData ? (
          <div className="grid grid-cols-3 gap-4 text-sm tracking-wide">
            <div>
              <div className="text-green-600/70 mb-2">Bullish</div>
              {divergenceData.summary.bullish_houses.length > 0 ? (
                divergenceData.summary.bullish_houses.map(h => (
                  <div key={h} className="text-gray-400">{HOUSE_DISPLAY_NAMES[h]?.name || h}</div>
                ))
              ) : (
                <div className="text-gray-600 italic">None</div>
              )}
            </div>
            <div>
              <div className="text-red-600/70 mb-2">Bearish</div>
              {divergenceData.summary.bearish_houses.length > 0 ? (
                divergenceData.summary.bearish_houses.map(h => (
                  <div key={h} className="text-gray-400">{HOUSE_DISPLAY_NAMES[h]?.name || h}</div>
                ))
              ) : (
                <div className="text-gray-600 italic">None</div>
              )}
            </div>
            <div>
              <div className="text-gray-500 mb-2">Neutral</div>
              {divergenceData.summary.neutral_houses.length > 0 ? (
                divergenceData.summary.neutral_houses.map(h => (
                  <div key={h} className="text-gray-400">{HOUSE_DISPLAY_NAMES[h]?.name || h}</div>
                ))
              ) : (
                <div className="text-gray-600 italic">None</div>
              )}
            </div>
          </div>
        ) : (
          <div className="text-gray-600 text-sm italic">No data available</div>
        )}
      </div>
    </div>
  );
}

function HouseCard({ 
  houseId,
  displayName,
  color,
  netPressure,
  orderCount,
  direction,
  status
}: { 
  houseId: string;
  displayName: string;
  color: string;
  netPressure: number;
  orderCount: number;
  direction: "bullish" | "bearish" | "neutral";
  status: "connected" | "no_data";
}) {
  const DirectionIcon = direction === "bullish" ? TrendingUp :
                       direction === "bearish" ? TrendingDown : Minus;
  
  const directionColor = direction === "bullish" ? "text-green-600/70" :
                        direction === "bearish" ? "text-red-600/70" : "text-gray-500";
  
  return (
    <div className="bg-black/60 border border-indigo-900/40 rounded p-4">
      <div className="flex items-center gap-3 mb-3">
        <div className={`w-10 h-10 rounded bg-gradient-to-br ${color} flex items-center justify-center`}>
          <Building2 className="w-5 h-5 text-white" />
        </div>
        <div>
          <h3 className="text-white text-sm tracking-wide">{displayName}</h3>
          <p className="text-gray-600 text-xs tracking-wide">{houseId}</p>
        </div>
      </div>
      
      <div className="space-y-2 mt-4">
        <div className="flex justify-between items-center text-sm tracking-wide">
          <span className="text-gray-500">Net Lean</span>
          <span className={`flex items-center gap-1 capitalize ${directionColor}`}>
            <DirectionIcon className="w-3 h-3" /> {direction}
          </span>
        </div>
        <div className="flex justify-between items-center text-sm tracking-wide">
          <span className="text-gray-500">Net Pressure</span>
          <span className="text-gray-400">{netPressure}</span>
        </div>
        <div className="flex justify-between items-center text-sm tracking-wide">
          <span className="text-gray-500">Shadow Orders</span>
          <span className="text-gray-400">{orderCount}</span>
        </div>
      </div>
      
      <div className="mt-4 pt-3 border-t border-indigo-900/30">
        <p className="text-xs text-gray-600 tracking-wide">
          {status === "connected" ? "● Connected" : "○ No activity"}
        </p>
      </div>
    </div>
  );
}

function ConflictRow({ 
  asset, 
  bullishHouses, 
  bearishHouses 
}: { 
  asset: string; 
  bullishHouses: string[]; 
  bearishHouses: string[];
}) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-indigo-900/30">
      <span className="text-white font-mono text-sm tracking-wide">{asset}</span>
      <div className="flex items-center gap-4 text-xs tracking-wide">
        <div className="flex items-center gap-1 text-green-600/70">
          <TrendingUp className="w-3 h-3" />
          <span>{bullishHouses.length > 0 ? bullishHouses.map(h => HOUSE_DISPLAY_NAMES[h]?.name?.split(" ")[0] || h).join(", ") : "—"}</span>
        </div>
        <div className="flex items-center gap-1 text-red-600/70">
          <TrendingDown className="w-3 h-3" />
          <span>{bearishHouses.length > 0 ? bearishHouses.map(h => HOUSE_DISPLAY_NAMES[h]?.name?.split(" ")[0] || h).join(", ") : "—"}</span>
        </div>
      </div>
    </div>
  );
}
