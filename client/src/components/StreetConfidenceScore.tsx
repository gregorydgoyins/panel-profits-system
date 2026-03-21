import { useMemo } from 'react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { TrendingUp, TrendingDown, Minus, Archive, AlertTriangle } from 'lucide-react';

interface StreetConfidenceScoreProps {
  symbol: string;
}

type Rating = 'BUY' | 'SELL' | 'HOLD' | 'HOARD';

interface ConfidenceData {
  rating: Rating;
  score: number;
  analystCount: number;
  priceTarget: number;
  upside: number;
  signals: {
    momentum: number;
    sentiment: number;
    technical: number;
    fundamental: number;
  };
}

function seededRandom(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

function generateConfidenceData(symbol: string): ConfidenceData {
  const hash = symbol.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  const seed = hash % 100;
  const rand = seededRandom(hash);
  
  const score = 20 + (seed * 0.6);
  let rating: Rating;
  
  if (score >= 75) rating = 'HOARD';
  else if (score >= 55) rating = 'BUY';
  else if (score >= 35) rating = 'HOLD';
  else rating = 'SELL';
  
  return {
    rating,
    score,
    analystCount: 5 + (hash % 20),
    priceTarget: 100 + (seed * 0.5) + rand() * 20,
    upside: -15 + seed * 0.4,
    signals: {
      momentum: 20 + (hash % 60),
      sentiment: 30 + ((hash * 3) % 50),
      technical: 25 + ((hash * 7) % 55),
      fundamental: 35 + ((hash * 11) % 45),
    }
  };
}

const RATING_CONFIG: Record<Rating, { color: string; bgColor: string; icon: React.ComponentType<{ className?: string }>; description: string }> = {
  HOARD: { 
    color: '#22C55E', 
    bgColor: 'rgba(34, 197, 94, 0.15)', 
    icon: Archive,
    description: 'Strong accumulation signal - collectors should aggressively acquire'
  },
  BUY: { 
    color: '#3B82F6', 
    bgColor: 'rgba(59, 130, 246, 0.15)', 
    icon: TrendingUp,
    description: 'Positive outlook - consider adding to positions'
  },
  HOLD: { 
    color: '#FB923C', 
    bgColor: 'rgba(251, 146, 60, 0.15)', 
    icon: Minus,
    description: 'Neutral stance - maintain current positions'
  },
  SELL: { 
    color: '#EF4444', 
    bgColor: 'rgba(239, 68, 68, 0.15)', 
    icon: TrendingDown,
    description: 'Negative outlook - consider reducing exposure'
  }
};

export function StreetConfidenceScore({ symbol }: StreetConfidenceScoreProps) {
  const data = useMemo(() => generateConfidenceData(symbol), [symbol]);
  const config = RATING_CONFIG[data.rating];
  const Icon = config.icon;
  
  const gaugeAngle = (data.score / 100) * 180 - 90;
  
  return (
    <Card className="research-rimlight-hover p-4 bg-[#0d1117]">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-pink-500" />
          <span className="text-sm text-white font-medium">Street Confidence</span>
        </div>
        <Badge 
          className="text-white font-bold"
          style={{ backgroundColor: config.color }}
        >
          {data.rating}
        </Badge>
      </div>
      
      <div className="relative h-24 flex items-center justify-center mb-4">
        <svg viewBox="0 0 200 110" className="w-full h-full">
          <defs>
            <linearGradient id="gaugeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#EF4444" />
              <stop offset="35%" stopColor="#FB923C" />
              <stop offset="55%" stopColor="#3B82F6" />
              <stop offset="100%" stopColor="#22C55E" />
            </linearGradient>
          </defs>
          
          <path
            d="M 20 100 A 80 80 0 0 1 180 100"
            fill="none"
            stroke="#1F2937"
            strokeWidth="12"
            strokeLinecap="round"
          />
          
          <path
            d="M 20 100 A 80 80 0 0 1 180 100"
            fill="none"
            stroke="url(#gaugeGradient)"
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={`${(data.score / 100) * 251} 251`}
          />
          
          <g transform={`rotate(${gaugeAngle}, 100, 100)`}>
            <line x1="100" y1="100" x2="100" y2="35" stroke={config.color} strokeWidth="3" strokeLinecap="round" />
            <circle cx="100" cy="100" r="6" fill={config.color} />
          </g>
          
          <text x="20" y="108" fill="#9CA3AF" fontSize="10" textAnchor="start">SELL</text>
          <text x="180" y="108" fill="#9CA3AF" fontSize="10" textAnchor="end">HOARD</text>
        </svg>
        
        <div 
          className="absolute bottom-0 text-center"
          style={{ transform: 'translateY(5px)' }}
        >
          <div className="text-2xl font-bold" style={{ color: config.color }}>
            {data.score.toFixed(0)}
          </div>
          <div className="text-xs text-gray-500">/ 100</div>
        </div>
      </div>
      
      <div 
        className="p-2 rounded mb-4 text-xs text-center"
        style={{ backgroundColor: config.bgColor, color: config.color }}
      >
        <Icon className="w-3 h-3 inline mr-1" />
        {config.description}
      </div>
      
      <div className="space-y-3">
        <div className="text-xs text-gray-400 uppercase tracking-wide mb-2">Signal Breakdown</div>
        
        {Object.entries(data.signals).map(([key, value]) => (
          <div key={key} className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-gray-400 capitalize">{key}</span>
              <span className={`font-mono ${value >= 60 ? 'text-green-500' : value >= 40 ? 'text-yellow-500' : 'text-red-500'}`}>
                {value.toFixed(0)}%
              </span>
            </div>
            <div className="h-1.5 bg-gray-800 rounded-full overflow-hidden">
              <div 
                className="h-full rounded-full transition-all duration-500"
                style={{ 
                  width: `${value}%`,
                  backgroundColor: value >= 60 ? '#22C55E' : value >= 40 ? '#FB923C' : '#EF4444'
                }}
              />
            </div>
          </div>
        ))}
      </div>
      
      <div className="mt-4 pt-4 border-t border-gray-800">
        <div className="flex justify-between items-center">
          <div>
            <div className="text-xs text-gray-400">Price Target</div>
            <div className="text-lg font-bold text-white font-mono">${data.priceTarget.toFixed(2)}</div>
          </div>
          <div className="text-right">
            <div className="text-xs text-gray-400">Upside</div>
            <div className={`text-lg font-bold font-mono ${data.upside >= 0 ? 'text-green-500' : 'text-red-500'}`}>
              {data.upside >= 0 ? '+' : ''}{data.upside.toFixed(1)}%
            </div>
          </div>
        </div>
        <div className="text-xs text-gray-500 mt-2 text-center">
          Based on {data.analystCount} analyst ratings
        </div>
      </div>
    </Card>
  );
}
