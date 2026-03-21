import { useState, useEffect, useRef } from 'react';
import { Card } from '@/components/ui/card';
import { Shield, RefreshCw, AlertTriangle, CheckCircle, XCircle, Gauge } from 'lucide-react';
import { Link } from 'wouter';

interface ConditionRiskData {
  condition: string;
  grade: string;
  symbol: string;
  preservationRisk: number;
  priceVolatility: number;
  marketRisk: number;
  overallRisk: 'low' | 'medium' | 'high' | 'critical';
  degradationRate: number;
  insuredValue: number;
}

const CONDITION_RISKS: ConditionRiskData[] = [
  { condition: 'Gem Mint', grade: '10.0', symbol: 'GM', preservationRisk: 85, priceVolatility: 12, marketRisk: 15, overallRisk: 'high', degradationRate: 0.1, insuredValue: 50000 },
  { condition: 'Near Mint/Mint', grade: '9.8', symbol: 'NM/M', preservationRisk: 45, priceVolatility: 18, marketRisk: 22, overallRisk: 'medium', degradationRate: 0.3, insuredValue: 25000 },
  { condition: 'Near Mint', grade: '9.4', symbol: 'NM', preservationRisk: 28, priceVolatility: 22, marketRisk: 18, overallRisk: 'low', degradationRate: 0.5, insuredValue: 12000 },
  { condition: 'Very Fine', grade: '8.0', symbol: 'VF', preservationRisk: 15, priceVolatility: 28, marketRisk: 25, overallRisk: 'medium', degradationRate: 0.8, insuredValue: 5000 },
  { condition: 'Fine', grade: '6.0', symbol: 'FN', preservationRisk: 8, priceVolatility: 35, marketRisk: 32, overallRisk: 'medium', degradationRate: 1.2, insuredValue: 2500 },
  { condition: 'Good', grade: '2.0', symbol: 'GD', preservationRisk: 5, priceVolatility: 45, marketRisk: 42, overallRisk: 'high', degradationRate: 2.0, insuredValue: 800 },
];

export function RiskGaugeWidget() {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [selectedRisk, setSelectedRisk] = useState<ConditionRiskData | null>(null);
  const gaugeRef = useRef<SVGSVGElement>(null);
  const [gaugeAngle, setGaugeAngle] = useState(0);

  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => setIsRefreshing(false), 1000);
  };

  const overallScore = CONDITION_RISKS.reduce((acc, item) => {
    return acc + (item.preservationRisk + item.priceVolatility + item.marketRisk) / 3;
  }, 0) / CONDITION_RISKS.length;

  useEffect(() => {
    const targetAngle = (overallScore / 100) * 180 - 90;
    let current = gaugeAngle;
    const step = (targetAngle - current) / 20;
    
    const animate = () => {
      current += step;
      if (Math.abs(current - targetAngle) < 1) {
        setGaugeAngle(targetAngle);
        return;
      }
      setGaugeAngle(current);
      requestAnimationFrame(animate);
    };
    animate();
  }, [overallScore]);

  const getRiskConfig = (level: string) => {
    switch (level) {
      case 'low':
        return { 
          color: 'bg-green-500', 
          textColor: 'text-green-400',
          borderColor: 'border-green-500/30',
          bgColor: 'bg-green-500/10',
          icon: CheckCircle,
          label: 'LOW'
        };
      case 'medium':
        return { 
          color: 'bg-amber-500', 
          textColor: 'text-amber-400',
          borderColor: 'border-amber-500/30',
          bgColor: 'bg-amber-500/10',
          icon: AlertTriangle,
          label: 'MED'
        };
      case 'high':
        return { 
          color: 'bg-orange-500', 
          textColor: 'text-orange-400',
          borderColor: 'border-orange-500/30',
          bgColor: 'bg-orange-500/10',
          icon: AlertTriangle,
          label: 'HIGH'
        };
      case 'critical':
        return { 
          color: 'bg-red-500', 
          textColor: 'text-red-400',
          borderColor: 'border-red-500/30',
          bgColor: 'bg-red-500/10',
          icon: XCircle,
          label: 'CRIT'
        };
      default:
        return { 
          color: 'bg-gray-500', 
          textColor: 'text-gray-400',
          borderColor: 'border-gray-500/30',
          bgColor: 'bg-gray-500/10',
          icon: Shield,
          label: 'N/A'
        };
    }
  };

  const getRiskMeter = (value: number, type: 'preservation' | 'volatility' | 'market') => {
    const colors = {
      preservation: value > 50 ? 'from-red-500 to-orange-500' : value > 25 ? 'from-amber-500 to-yellow-500' : 'from-green-500 to-emerald-500',
      volatility: value > 35 ? 'from-red-500 to-orange-500' : value > 20 ? 'from-amber-500 to-yellow-500' : 'from-green-500 to-emerald-500',
      market: value > 30 ? 'from-red-500 to-orange-500' : value > 18 ? 'from-amber-500 to-yellow-500' : 'from-green-500 to-emerald-500',
    };
    
    return (
      <div className="w-full bg-gray-800 rounded-full h-1.5 overflow-hidden">
        <div 
          className={`h-full rounded-full bg-gradient-to-r ${colors[type]} transition-all duration-500`}
          style={{ width: `${Math.min(value, 100)}%` }}
        />
      </div>
    );
  };

  const overallLevel = overallScore > 40 ? 'high' : overallScore > 25 ? 'medium' : 'low';

  return (
    <Card className="h-full bg-[#0d1117] border border-gray-800 overflow-hidden magenta-rimlight-hover" data-category="analytics">
      <div className="p-3 border-b border-gray-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Gauge className="w-4 h-4 text-amber-500" />
          <span className="text-sm font-semibold text-white" style={{ fontFamily: 'Hind, sans-serif' }}>
            Condition Risk Gauge
          </span>
        </div>
        <button
          onClick={handleRefresh}
          className="p-1 hover:bg-gray-800 rounded transition-colors"
          disabled={isRefreshing}
        >
          <RefreshCw className={`w-3.5 h-3.5 text-gray-400 ${isRefreshing ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="p-3">
        <div className="relative w-full h-24 mb-2">
          <svg viewBox="0 0 200 100" className="w-full h-full">
            <defs>
              <linearGradient id="gaugeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#22c55e" />
                <stop offset="33%" stopColor="#eab308" />
                <stop offset="66%" stopColor="#f97316" />
                <stop offset="100%" stopColor="#ef4444" />
              </linearGradient>
            </defs>
            
            <path
              d="M 20 90 A 80 80 0 0 1 180 90"
              fill="none"
              stroke="url(#gaugeGradient)"
              strokeWidth="12"
              strokeLinecap="round"
            />
            
            <path
              d="M 20 90 A 80 80 0 0 1 180 90"
              fill="none"
              stroke="rgba(255,255,255,0.1)"
              strokeWidth="14"
              strokeLinecap="round"
            />
            
            <line
              x1="100"
              y1="90"
              x2="100"
              y2="30"
              stroke="#fff"
              strokeWidth="3"
              strokeLinecap="round"
              transform={`rotate(${gaugeAngle}, 100, 90)`}
              className="drop-shadow-lg"
            />
            
            <circle cx="100" cy="90" r="8" fill="#1f2937" stroke="#374151" strokeWidth="2" />
            <circle cx="100" cy="90" r="4" fill="#f59e0b" />
            
            <text x="20" y="98" fill="#9ca3af" fontSize="8">LOW</text>
            <text x="165" y="98" fill="#9ca3af" fontSize="8">HIGH</text>
          </svg>
          
          <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 text-center">
            <div className={`text-xl font-bold ${getRiskConfig(overallLevel).textColor}`}>
              {overallScore.toFixed(0)}%
            </div>
            <div className="text-[9px] text-gray-500">PORTFOLIO RISK</div>
          </div>
        </div>
      </div>

      <div className="px-3 pb-3 space-y-1.5 overflow-y-auto" style={{ maxHeight: 'calc(100% - 200px)' }}>
        {CONDITION_RISKS.map(item => {
          const config = getRiskConfig(item.overallRisk);
          const Icon = config.icon;
          const isSelected = selectedRisk?.symbol === item.symbol;
          
          return (
            <div 
              key={item.symbol}
              onClick={() => setSelectedRisk(isSelected ? null : item)}
              className={`p-2 rounded-lg border cursor-pointer transition-all secondary-rimlight secondary-teal ${
                isSelected 
                  ? `${config.borderColor} ${config.bgColor} ring-1 ring-${item.overallRisk === 'low' ? 'green' : item.overallRisk === 'medium' ? 'amber' : 'red'}-400/30` 
                  : 'border-gray-800/50 bg-gray-900/40'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Icon className={`w-3.5 h-3.5 ${config.textColor}`} />
                  <span className="text-white font-mono text-xs">{item.grade}</span>
                  <span className="text-gray-500 text-[10px]">{item.condition}</span>
                </div>
                <span className={`text-[9px] px-1.5 py-0.5 rounded ${config.color} text-white font-medium`}>
                  {config.label}
                </span>
              </div>
              
              {isSelected && (
                <div className="mt-2 pt-2 border-t border-gray-800/50 space-y-2">
                  <div className="grid grid-cols-3 gap-2 text-[10px]">
                    <div>
                      <div className="text-gray-500 mb-1">Preservation</div>
                      {getRiskMeter(item.preservationRisk, 'preservation')}
                      <div className="text-gray-400 mt-0.5">{item.preservationRisk}%</div>
                    </div>
                    <div>
                      <div className="text-gray-500 mb-1">Price Vol</div>
                      {getRiskMeter(item.priceVolatility, 'volatility')}
                      <div className="text-gray-400 mt-0.5">{item.priceVolatility}%</div>
                    </div>
                    <div>
                      <div className="text-gray-500 mb-1">Market</div>
                      {getRiskMeter(item.marketRisk, 'market')}
                      <div className="text-gray-400 mt-0.5">{item.marketRisk}%</div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[9px]">
                    <span className="text-gray-500">Degradation: <span className="text-red-400">{item.degradationRate}%/yr</span></span>
                    <span className="text-gray-500">Insured: <span className="text-cyan-400">${item.insuredValue.toLocaleString()}</span></span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="p-2 border-t border-gray-800 bg-gray-900/30">
        <div className="flex items-center justify-center gap-4 text-[9px] text-gray-500">
          <div className="flex items-center gap-1">
            <div className="w-2 h-2 rounded-full bg-green-500"></div>
            <span>Low</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-2 h-2 rounded-full bg-amber-500"></div>
            <span>Med</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-2 h-2 rounded-full bg-red-500"></div>
            <span>High</span>
          </div>
        </div>
      </div>
    </Card>
  );
}
