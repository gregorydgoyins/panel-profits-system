import { useState, useEffect, useRef } from 'react';
import { Card } from '@/components/ui/card';
import { Activity, RefreshCw, Zap, Wind, Waves } from 'lucide-react';
import { Link } from 'wouter';

interface PublisherVolData {
  publisher: string;
  symbol: string;
  color: string;
  realizedVol: number;
  impliedVol: number;
  volSpread: number;
  regime: 'calm' | 'active' | 'volatile' | 'extreme';
  percentile: number;
  recentSwing: number;
}

const PUBLISHER_VOL: PublisherVolData[] = [
  { publisher: 'Marvel', symbol: 'MRV', color: '#ef4444', realizedVol: 28.5, impliedVol: 32.2, volSpread: 3.7, regime: 'active', percentile: 68, recentSwing: 4.2 },
  { publisher: 'DC', symbol: 'DC', color: '#3b82f6', realizedVol: 22.3, impliedVol: 26.1, volSpread: 3.8, regime: 'active', percentile: 55, recentSwing: 3.1 },
  { publisher: 'Image', symbol: 'IMG', color: '#8b5cf6', realizedVol: 35.2, impliedVol: 42.8, volSpread: 7.6, regime: 'volatile', percentile: 82, recentSwing: 6.8 },
  { publisher: 'Dark Horse', symbol: 'DH', color: '#10b981', realizedVol: 18.4, impliedVol: 20.2, volSpread: 1.8, regime: 'calm', percentile: 32, recentSwing: 1.4 },
  { publisher: 'IDW', symbol: 'IDW', color: '#f59e0b', realizedVol: 24.6, impliedVol: 28.4, volSpread: 3.8, regime: 'active', percentile: 58, recentSwing: 3.5 },
  { publisher: 'Valiant', symbol: 'VLT', color: '#ec4899', realizedVol: 42.8, impliedVol: 55.3, volSpread: 12.5, regime: 'extreme', percentile: 94, recentSwing: 9.2 },
];

export function VolatilityPulseWidget() {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [pulsePhase, setPulsePhase] = useState(0);
  const [canvasSize, setCanvasSize] = useState({ width: 280, height: 128 });
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          setCanvasSize({ width: Math.floor(width), height: Math.floor(height) });
        }
      }
    });

    resizeObserver.observe(container);
    return () => resizeObserver.disconnect();
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setPulsePhase(prev => (prev + 1) % 100);
    }, 50);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || canvasSize.width === 0 || canvasSize.height === 0) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = canvasSize.width;
    canvas.height = canvasSize.height;

    const width = canvas.width;
    const height = canvas.height;
    
    ctx.clearRect(0, 0, width, height);
    
    const lineHeight = height / (PUBLISHER_VOL.length + 1);
    
    PUBLISHER_VOL.forEach((pub, idx) => {
      const amplitude = pub.realizedVol / 2;
      const frequency = 0.05 + pub.realizedVol * 0.001;
      const yCenter = lineHeight * (idx + 0.8);
      
      ctx.beginPath();
      ctx.strokeStyle = pub.color + '80';
      ctx.lineWidth = 2;
      
      for (let x = 0; x < width; x++) {
        const y = yCenter + Math.sin((x + pulsePhase * 2) * frequency) * amplitude * 0.3;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    });
  }, [pulsePhase, canvasSize]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => setIsRefreshing(false), 1000);
  };

  const getRegimeConfig = (regime: string) => {
    switch (regime) {
      case 'calm': return { icon: Waves, color: 'text-green-400', bg: 'bg-green-500/20', label: 'CALM' };
      case 'active': return { icon: Wind, color: 'text-amber-400', bg: 'bg-amber-500/20', label: 'ACTIVE' };
      case 'volatile': return { icon: Activity, color: 'text-orange-400', bg: 'bg-orange-500/20', label: 'VOLATILE' };
      case 'extreme': return { icon: Zap, color: 'text-red-400', bg: 'bg-red-500/20', label: 'EXTREME' };
      default: return { icon: Activity, color: 'text-gray-400', bg: 'bg-gray-500/20', label: 'N/A' };
    }
  };

  const getVolMeter = (vol: number) => {
    const segments = 10;
    const filled = Math.min(Math.round(vol / 6), segments);
    return (
      <div className="flex gap-0.5">
        {Array.from({ length: segments }).map((_, i) => (
          <div
            key={i}
            className={`w-1.5 h-3 rounded-sm transition-all ${
              i < filled 
                ? i < 4 ? 'bg-green-500' : i < 7 ? 'bg-amber-500' : 'bg-red-500'
                : 'bg-gray-700'
            }`}
          />
        ))}
      </div>
    );
  };

  const avgVol = PUBLISHER_VOL.reduce((a, b) => a + b.realizedVol, 0) / PUBLISHER_VOL.length;
  const marketRegime = avgVol > 35 ? 'volatile' : avgVol > 25 ? 'active' : 'calm';

  return (
    <Card className="h-full bg-[#0d1117] border border-gray-800 overflow-hidden magenta-rimlight-hover" data-category="analytics">
      <div className="p-3 border-b border-gray-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-purple-500" />
          <span className="text-sm font-semibold text-white" style={{ fontFamily: 'Hind, sans-serif' }}>
            Publisher Volatility Pulse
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
        <div 
          ref={containerRef}
          className="relative h-32 bg-gray-900/50 rounded-lg overflow-hidden border border-gray-800"
        >
          <canvas 
            ref={canvasRef} 
            width={canvasSize.width} 
            height={canvasSize.height}
            className="absolute inset-0 w-full h-full"
            style={{ width: '100%', height: '100%' }}
          />
          <div className="absolute top-2 left-2 text-[9px] text-gray-500">
            LIVE VOLATILITY WAVEFORM
          </div>
          <div className="absolute bottom-2 right-2 flex items-center gap-1">
            {PUBLISHER_VOL.map(pub => (
              <div 
                key={pub.symbol}
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: pub.color }}
                title={pub.publisher}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="px-3 pb-3 space-y-2 overflow-y-auto" style={{ maxHeight: 'calc(100% - 220px)' }}>
        {PUBLISHER_VOL.map(pub => {
          const config = getRegimeConfig(pub.regime);
          const Icon = config.icon;
          
          return (
            <Link key={pub.symbol} href={`/publishers?name=${encodeURIComponent(pub.publisher)}`}>
              <div 
                className="p-2 rounded-lg bg-gray-900/40 transition-colors border-l-2 cursor-pointer secondary-rimlight secondary-teal"
                style={{ borderLeftColor: pub.color }}
              >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: pub.color }} />
                  <span className="text-white font-mono text-xs">{pub.symbol}</span>
                  <span className="text-gray-500 text-[10px]">{pub.publisher}</span>
                </div>
                <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] ${config.bg} ${config.color}`}>
                  <Icon className="w-2.5 h-2.5" />
                  {config.label}
                </div>
              </div>
              
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="text-[10px]">
                    <div className="text-gray-500">RV / IV</div>
                    <div className="font-mono text-gray-300">
                      {pub.realizedVol.toFixed(1)} / {pub.impliedVol.toFixed(1)}
                    </div>
                  </div>
                  <div className="text-[10px]">
                    <div className="text-gray-500">Spread</div>
                    <div className="font-mono text-purple-400">+{pub.volSpread.toFixed(1)}</div>
                  </div>
                </div>
                {getVolMeter(pub.realizedVol)}
              </div>
              </div>
            </Link>
          );
        })}
      </div>

      <div className="p-2 border-t border-gray-800 bg-gray-900/30">
        <div className="flex items-center justify-between text-xs text-gray-500">
          <div className="flex items-center gap-2">
            <span>Market:</span>
            <span className={getRegimeConfig(marketRegime).color}>{marketRegime.toUpperCase()}</span>
          </div>
          <span>VIX Proxy: {avgVol.toFixed(1)}</span>
        </div>
      </div>
    </Card>
  );
}
