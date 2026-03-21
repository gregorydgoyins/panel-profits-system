import { TrendingUp, TrendingDown, Minus, Shield, Zap, Droplets } from 'lucide-react';

interface HousePressure {
  houseId: string;
  houseCode: string;
  houseName: string;
  tier: 'I' | 'II' | 'III';
  region: string;
  netPressure: number;
  buyVolume: number;
  sellVolume: number;
  liquidityModifier: number;
  volatilityModifier: number;
  alignmentModifier: number;
}

interface MarketPressurePanelProps {
  houses: HousePressure[];
  netMarketPressure: number;
  institutionalSkew: number;
}

const TIER_STYLES = {
  'I': { bg: 'bg-amber-500/10', border: 'border-amber-500/30', text: 'text-amber-400', label: 'Systemic' },
  'II': { bg: 'bg-blue-500/10', border: 'border-blue-500/30', text: 'text-blue-400', label: 'Major' },
  'III': { bg: 'bg-red-500/10', border: 'border-red-500/30', text: 'text-red-400', label: 'Disruptor' }
};

export function MarketPressurePanel({
  houses,
  netMarketPressure,
  institutionalSkew
}: MarketPressurePanelProps) {
  const sortedHouses = [...houses].sort((a, b) => Math.abs(b.netPressure) - Math.abs(a.netPressure));

  return (
    <div 
      className="rounded-lg p-6"
      style={{ backgroundColor: '#0A0C10', border: '1px solid #1f2937' }}
    >
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg text-white">
          Market Pressure
        </h3>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-xs text-gray-500 uppercase">Net Pressure</p>
            <p className={`text-lg ${netMarketPressure > 0 ? 'text-green-400' : netMarketPressure < 0 ? 'text-red-400' : 'text-gray-400'}`}>
              {netMarketPressure > 0 ? '+' : ''}{netMarketPressure.toFixed(1)}%
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-gray-500 uppercase">Inst. Skew</p>
            <p className="text-lg text-blue-400">{(institutionalSkew * 100).toFixed(0)}%</p>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        {sortedHouses.slice(0, 5).map((house) => {
          const style = TIER_STYLES[house.tier];
          const isBuying = house.netPressure > 0;
          
          return (
            <div
              key={house.houseId}
              className={`${style.bg} ${style.border} border rounded-lg p-3`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Shield className={`w-4 h-4 ${style.text}`} />
                  <span className={style.text}>{house.houseCode}</span>
                  <span className="text-xs text-gray-500">{house.houseName}</span>
                  <span className={`text-xs px-1.5 py-0.5 rounded ${style.bg} ${style.text}`}>
                    Tier {house.tier}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  {isBuying ? (
                    <TrendingUp className="w-4 h-4 text-green-400" />
                  ) : house.netPressure < 0 ? (
                    <TrendingDown className="w-4 h-4 text-red-400" />
                  ) : (
                    <Minus className="w-4 h-4 text-gray-400" />
                  )}
                  <span className={isBuying ? 'text-green-400' : house.netPressure < 0 ? 'text-red-400' : 'text-gray-400'}>
                    {house.netPressure > 0 ? '+' : ''}{house.netPressure.toFixed(1)}%
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-5 gap-2 text-xs">
                <div>
                  <p className="text-gray-500">Buy</p>
                  <p className="text-green-400 font-mono">{house.buyVolume.toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-gray-500">Sell</p>
                  <p className="text-red-400 font-mono">{house.sellVolume.toLocaleString()}</p>
                </div>
                <div className="flex items-center gap-1">
                  <Droplets className="w-3 h-3 text-cyan-400" />
                  <div>
                    <p className="text-gray-500">LM</p>
                    <p className="text-cyan-400 font-mono">{house.liquidityModifier.toFixed(2)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Zap className="w-3 h-3 text-orange-400" />
                  <div>
                    <p className="text-gray-500">VM</p>
                    <p className="text-orange-400 font-mono">{house.volatilityModifier.toFixed(2)}</p>
                  </div>
                </div>
                <div>
                  <p className="text-gray-500">AM</p>
                  <p className={`font-mono ${house.alignmentModifier > 1 ? 'text-green-400' : house.alignmentModifier < 1 ? 'text-red-400' : 'text-gray-400'}`}>
                    {house.alignmentModifier.toFixed(2)}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {houses.length === 0 && (
        <div className="text-center py-8 text-gray-500">
          <Shield className="w-8 h-8 mx-auto mb-2 opacity-50" />
          <p>No active House positions</p>
        </div>
      )}
    </div>
  );
}
