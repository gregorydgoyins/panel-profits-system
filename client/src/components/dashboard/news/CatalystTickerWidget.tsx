import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Calendar, RefreshCw, Clock, Gavel, Rocket, Film, BookOpen, Tv, Star } from 'lucide-react';
import { Link } from 'wouter';

interface CollectorCatalyst {
  id: string;
  type: 'auction' | 'movie' | 'series' | 'grading' | 'anniversary' | 'reprint';
  character: string;
  symbol: string;
  title: string;
  date: string;
  time: string;
  impact: 'mega' | 'high' | 'medium' | 'low';
  priceEffect: number;
  relevantIssues: string[];
}

const COLLECTOR_CATALYSTS: CollectorCatalyst[] = [
  { id: '1', type: 'movie', character: 'Spider-Man', symbol: 'SPDR', title: 'Spider-Man: Beyond the Spider-Verse', date: '2025-03-28', time: '00:00', impact: 'mega', priceEffect: 35, relevantIssues: ['ASM #129', 'ASM #300', 'USM #1'] },
  { id: '2', type: 'auction', character: 'Batman', symbol: 'BAT', title: 'Heritage: Detective Comics #27 CGC 9.2', date: '2024-12-15', time: '14:00', impact: 'mega', priceEffect: 25, relevantIssues: ['DTC #27', 'BAT #1', 'DTC #38'] },
  { id: '3', type: 'series', character: 'X-Men', symbol: 'XMEN', title: 'X-Men 97 Season 2 Premiere', date: '2025-02-14', time: '03:00', impact: 'high', priceEffect: 18, relevantIssues: ['GSX #1', 'UXM #94', 'XM #1'] },
  { id: '4', type: 'anniversary', character: 'Superman', symbol: 'SUP', title: 'Action Comics #1 - 90th Anniversary', date: '2028-04-18', time: '00:00', impact: 'mega', priceEffect: 45, relevantIssues: ['AC #1', 'SUP #1', 'AC #252'] },
  { id: '5', type: 'grading', character: 'Hulk', symbol: 'HULK', title: 'CGC Census Update - Hulk #181', date: '2024-12-20', time: '12:00', impact: 'medium', priceEffect: 8, relevantIssues: ['IH #181', 'IH #180', 'GSH #1'] },
  { id: '6', type: 'movie', character: 'Fantastic Four', symbol: 'FF', title: 'The Fantastic Four: First Steps', date: '2025-07-25', time: '00:00', impact: 'high', priceEffect: 22, relevantIssues: ['FF #1', 'FF #48', 'FF #52'] },
  { id: '7', type: 'reprint', character: 'Spawn', symbol: 'SPAWN', title: 'Spawn #1 30th Anniversary Facsimile', date: '2025-05-01', time: '00:00', impact: 'low', priceEffect: -5, relevantIssues: ['SPAWN #1'] },
  { id: '8', type: 'auction', character: 'Captain America', symbol: 'CAP', title: 'ComicConnect: Cap #1 CGC 9.4', date: '2024-12-18', time: '20:00', impact: 'high', priceEffect: 15, relevantIssues: ['CAP #1', 'TOS #39', 'AVG #4'] },
];

export function CatalystTickerWidget() {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [filter, setFilter] = useState<'all' | 'movie' | 'series' | 'auction' | 'anniversary' | 'grading' | 'reprint'>('all');
  const [countdown, setCountdown] = useState<Record<string, string>>({});

  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => setIsRefreshing(false), 1000);
  };

  useEffect(() => {
    const updateCountdowns = () => {
      const now = new Date();
      const newCountdowns: Record<string, string> = {};
      
      COLLECTOR_CATALYSTS.forEach(event => {
        const eventDate = new Date(`${event.date}T${event.time}`);
        const diff = eventDate.getTime() - now.getTime();
        
        if (diff < 0) {
          newCountdowns[event.id] = 'LIVE';
        } else {
          const days = Math.floor(diff / (1000 * 60 * 60 * 24));
          const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
          
          if (days > 365) {
            newCountdowns[event.id] = `${Math.floor(days / 365)}Y ${days % 365}D`;
          } else if (days > 30) {
            newCountdowns[event.id] = `${Math.floor(days / 30)}M ${days % 30}D`;
          } else if (days > 0) {
            newCountdowns[event.id] = `${days}D ${hours}H`;
          } else {
            newCountdowns[event.id] = `${hours}H`;
          }
        }
      });
      
      setCountdown(newCountdowns);
    };
    
    updateCountdowns();
    const interval = setInterval(updateCountdowns, 60000);
    return () => clearInterval(interval);
  }, []);

  const filteredEvents = filter === 'all' 
    ? COLLECTOR_CATALYSTS 
    : COLLECTOR_CATALYSTS.filter(e => e.type === filter);

  const getTypeConfig = (type: string) => {
    switch (type) {
      case 'movie': return { icon: Film, color: 'text-purple-400', bg: 'bg-purple-500/20', label: 'FILM' };
      case 'series': return { icon: Tv, color: 'text-blue-400', bg: 'bg-blue-500/20', label: 'TV' };
      case 'auction': return { icon: Gavel, color: 'text-amber-400', bg: 'bg-amber-500/20', label: 'AUCTION' };
      case 'anniversary': return { icon: Star, color: 'text-yellow-400', bg: 'bg-yellow-500/20', label: 'ANNIV' };
      case 'grading': return { icon: BookOpen, color: 'text-cyan-400', bg: 'bg-cyan-500/20', label: 'CGC' };
      case 'reprint': return { icon: Rocket, color: 'text-gray-400', bg: 'bg-gray-500/20', label: 'REPRINT' };
      default: return { icon: Calendar, color: 'text-gray-400', bg: 'bg-gray-500/20', label: 'EVENT' };
    }
  };

  const getImpactConfig = (impact: string) => {
    switch (impact) {
      case 'mega': return { color: 'text-fuchsia-400', bg: 'bg-fuchsia-500/20', border: 'border-fuchsia-500/40', glow: 'shadow-[0_0_10px_rgba(217,70,239,0.3)]' };
      case 'high': return { color: 'text-green-400', bg: 'bg-green-500/20', border: 'border-green-500/40', glow: '' };
      case 'medium': return { color: 'text-amber-400', bg: 'bg-amber-500/20', border: 'border-amber-500/40', glow: '' };
      case 'low': return { color: 'text-gray-400', bg: 'bg-gray-500/20', border: 'border-gray-500/40', glow: '' };
      default: return { color: 'text-gray-400', bg: 'bg-gray-500/20', border: 'border-gray-500/40', glow: '' };
    }
  };

  return (
    <Card className="h-full bg-[#0d1117] border border-gray-800 overflow-hidden magenta-rimlight-hover" data-category="trading">
      <div className="p-3 border-b border-gray-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-orange-500" />
          <span className="text-sm font-semibold text-white" style={{ fontFamily: 'Hind, sans-serif' }}>
            Catalyst Calendar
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

      <div className="flex border-b border-gray-800 overflow-x-auto">
        {(['all', 'movie', 'series', 'auction', 'anniversary'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setFilter(tab)}
            className={`px-3 py-1.5 text-[10px] font-medium whitespace-nowrap transition-colors ${
              filter === tab 
                ? 'bg-gray-800 text-white border-b-2 border-orange-500' 
                : 'text-gray-500 hover:text-gray-300'
            }`}
          >
            {tab.toUpperCase()}
          </button>
        ))}
      </div>

      <div className="overflow-y-auto p-2 space-y-2" style={{ maxHeight: 'calc(100% - 100px)' }}>
        {filteredEvents.map(event => {
          const typeConfig = getTypeConfig(event.type);
          const impactConfig = getImpactConfig(event.impact);
          const Icon = typeConfig.icon;
          const isImminent = countdown[event.id]?.includes('H') || countdown[event.id] === 'LIVE';
          
          return (
            <Link key={event.id} href={`/characters/${encodeURIComponent(event.character.toLowerCase())}`}>
              <div 
                className={`p-2.5 rounded-lg border transition-all cursor-pointer secondary-rimlight secondary-teal ${impactConfig.border} ${impactConfig.glow} ${
                  isImminent ? 'bg-gray-800/70 animate-pulse' : 'bg-gray-900/30'
                }`}
              >
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex items-start gap-2">
                  <div className={`p-1.5 rounded ${typeConfig.bg}`}>
                    <Icon className={`w-3.5 h-3.5 ${typeConfig.color}`} />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className={`font-mono text-[10px] ${impactConfig.color}`}>{event.symbol}</span>
                      <span className="text-gray-500 text-[9px]">{event.character}</span>
                    </div>
                    <div className="text-xs text-white mt-0.5 leading-tight">{event.title}</div>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className={`text-[9px] px-1.5 py-0.5 rounded ${impactConfig.bg} ${impactConfig.color} font-medium`}>
                    {event.impact.toUpperCase()}
                  </span>
                  <span className={`text-xs font-mono font-bold ${
                    isImminent ? 'text-red-400' : countdown[event.id]?.includes('D') ? 'text-amber-400' : 'text-gray-400'
                  }`}>
                    {countdown[event.id] || '...'}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-gray-800/50">
                <div className="flex items-center gap-1 flex-wrap">
                  <span className="text-[8px] text-gray-500 uppercase">AFFECTS:</span>
                  {event.relevantIssues.slice(0, 3).map((issue, i) => (
                    <span key={i} className="text-[9px] text-cyan-400 bg-cyan-500/10 px-1 rounded">
                      {issue}
                    </span>
                  ))}
                </div>
                <span className={`text-[10px] font-mono ${event.priceEffect >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {event.priceEffect >= 0 ? '+' : ''}{event.priceEffect}%
                </span>
              </div>
              </div>
            </Link>
          );
        })}
      </div>

      <div className="p-2 border-t border-gray-800 bg-gray-900/30">
        <div className="flex items-center justify-between text-xs text-gray-500">
          <span>{filteredEvents.length} catalysts</span>
          <span className="flex items-center gap-1">
            <Clock className="w-3 h-3" />
            Rolling 3 years
          </span>
        </div>
      </div>
    </Card>
  );
}
