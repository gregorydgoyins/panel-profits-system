import { useState, useMemo } from 'react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, Dot } from 'recharts';

interface TradeMarker {
  tick: number;
  price: number;
  houseCode: string;
  houseTier: 'I' | 'II' | 'III';
  direction: 'BUY' | 'SELL';
  size: number;
  isPlayer?: boolean;
}

interface PriceDataPoint {
  tick: number;
  price: number;
  label: string;
  tradeMarker?: TradeMarker;
}

interface PriceStepChartProps {
  priceHistory: PriceDataPoint[];
  tradeMarkers: TradeMarker[];
  basePrice: number;
  currentPrice: number;
}

const TIME_RANGES = ['1D', '5D', '1M', '3M', 'YTD', 'ALL'] as const;
type TimeRange = typeof TIME_RANGES[number];

const TIER_MARKER_COLORS: Record<string, string> = {
  'I': '#f59e0b',
  'II': '#3b82f6',
  'III': '#ef4444'
};

const RANGE_TICK_LIMITS: Record<TimeRange, number> = {
  '1D': 10,
  '5D': 50,
  '1M': 200,
  '3M': 600,
  'YTD': 2000,
  'ALL': Infinity
};

export function PriceStepChart({
  priceHistory,
  tradeMarkers,
  basePrice,
  currentPrice
}: PriceStepChartProps) {
  const [selectedRange, setSelectedRange] = useState<TimeRange>('ALL');

  const deltaValue = currentPrice - basePrice;
  const isPositive = deltaValue >= 0;

  const displayData = useMemo(() => {
    const baseData = priceHistory.length > 0 ? priceHistory : [
      { tick: 0, price: basePrice, label: 'Start' },
      { tick: 1, price: currentPrice, label: 'Now' }
    ];
    
    const tickLimit = RANGE_TICK_LIMITS[selectedRange];
    const maxTick = Math.max(...baseData.map(d => d.tick));
    const minTick = Math.max(0, maxTick - tickLimit);
    
    const filteredData = baseData.filter(d => d.tick >= minTick);
    
    const markerMap = new Map(tradeMarkers.map(m => [m.tick, m]));
    return filteredData.map(d => ({
      ...d,
      tradeMarker: markerMap.get(d.tick)
    }));
  }, [priceHistory, tradeMarkers, basePrice, currentPrice, selectedRange]);

  const minPrice = Math.min(...displayData.map(d => d.price)) * 0.98;
  const maxPrice = Math.max(...displayData.map(d => d.price)) * 1.02;

  const renderDot = (props: any) => {
    const { cx, cy, payload } = props;
    if (!payload.tradeMarker) return null;
    
    const marker = payload.tradeMarker;
    const color = marker.isPlayer ? '#a855f7' : TIER_MARKER_COLORS[marker.houseTier];
    const size = marker.isPlayer ? 8 : 5;
    
    return (
      <circle
        key={`marker-${payload.tick}`}
        cx={cx}
        cy={cy}
        r={size}
        fill={color}
        stroke={color}
        strokeWidth={marker.isPlayer ? 2 : 1}
      />
    );
  };

  return (
    <div 
      className="rounded-lg p-6"
      style={{ backgroundColor: '#0A0C10', border: '1px solid #1f2937' }}
    >
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg text-white">
          Price History
        </h3>
        <div className="flex gap-1">
          {TIME_RANGES.map((range) => (
            <button
              key={range}
              onClick={() => setSelectedRange(range)}
              className={`px-3 py-1 text-xs rounded transition-colors ${
                selectedRange === range
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
              }`}
            >
              {range}
            </button>
          ))}
        </div>
      </div>

      <div style={{ height: '280px', width: '100%', minHeight: '280px' }}>
        <ResponsiveContainer width="100%" height={280}>
          <LineChart data={displayData} margin={{ top: 10, right: 10, left: 10, bottom: 10 }}>
            <XAxis 
              dataKey="label" 
              axisLine={false} 
              tickLine={false} 
              tick={{ fill: '#6b7280', fontSize: 10 }}
            />
            <YAxis 
              domain={[minPrice, maxPrice]}
              axisLine={false} 
              tickLine={false} 
              tick={{ fill: '#6b7280', fontSize: 10 }}
              tickFormatter={(val) => `$${val.toFixed(0)}`}
              width={50}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#1a1f2e',
                border: '1px solid #374151',
                borderRadius: '8px',
                fontFamily: 'Space Grotesk, monospace'
              }}
              labelStyle={{ color: '#9ca3af' }}
              formatter={(value: number) => [`$${value.toFixed(2)}`, 'Price']}
            />
            <Line
              type="stepAfter"
              dataKey="price"
              stroke={isPositive ? '#22c55e' : '#ef4444'}
              strokeWidth={2}
              dot={renderDot}
              activeDot={{ r: 4, fill: isPositive ? '#22c55e' : '#ef4444' }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="flex items-center gap-6 mt-4 pt-4 border-t border-gray-800">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-amber-500" />
          <span className="text-xs text-gray-400">Tier I (Systemic)</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-blue-500" />
          <span className="text-xs text-gray-400">Tier II (Major)</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-red-500" />
          <span className="text-xs text-gray-400">Tier III (Disruptor)</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-purple-500 ring-2 ring-purple-500/50" />
          <span className="text-xs text-gray-400">Your Trades</span>
        </div>
      </div>
    </div>
  );
}
