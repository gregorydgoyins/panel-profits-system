import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { TrendingUp, TrendingDown, Activity } from 'lucide-react';

interface TickerItem {
  symbol: string;
  name: string;
  price: number;
  change: number;
  publisher: string;
  appearances?: number;
  totalPower?: number;
  type: 'character' | 'superhero';
}

const getPublisherColor = (publisher: string) => {
  const lower = publisher.toLowerCase();
  if (lower.includes('marvel')) return 'text-red-400';
  if (lower === 'dc') return 'text-blue-400';
  if (lower.includes('image')) return 'text-orange-400';
  if (lower.includes('dark horse')) return 'text-gray-400';
  return 'text-purple-400';
};

const getPublisherBg = (publisher: string) => {
  const lower = publisher.toLowerCase();
  if (lower.includes('marvel')) return 'bg-red-500/10';
  if (lower === 'dc') return 'bg-blue-500/10';
  if (lower.includes('image')) return 'bg-orange-500/10';
  return 'bg-purple-500/10';
};

export function MultiPublisherTickerWidget() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isPaused, setIsPaused] = useState(false);

  const { data, isLoading } = useQuery<{ success: boolean; data: TickerItem[] }>({
    queryKey: ['/api/kaggle/ticker/multi-publisher'],
    refetchInterval: 30000,
  });

  const tickerItems = data?.data || [];

  useEffect(() => {
    if (!scrollRef.current || isPaused || tickerItems.length === 0) return;

    const scroll = scrollRef.current;
    let animationId: number;
    let position = 0;
    const speed = 0.5;

    const animate = () => {
      position += speed;
      if (position >= scroll.scrollWidth / 2) {
        position = 0;
      }
      scroll.scrollLeft = position;
      animationId = requestAnimationFrame(animate);
    };

    animationId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationId);
  }, [isPaused, tickerItems]);

  if (isLoading || tickerItems.length === 0) {
    return (
      <div className="relative bg-[#0D1117] border-y border-cyan-900/30 py-2 overflow-hidden">
        <div className="flex items-center gap-2 px-4 text-muted-foreground">
          <Activity className="w-4 h-4 animate-pulse" />
          <span className="text-sm">Loading multi-publisher ticker...</span>
        </div>
      </div>
    );
  }

  const duplicatedItems = [...tickerItems, ...tickerItems];

  return (
    <div 
      className="relative bg-[#0D1117] border-y border-cyan-900/30 overflow-hidden"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="absolute left-0 top-0 bottom-0 w-16 bg-gradient-to-r from-[#0D1117] to-transparent z-10 pointer-events-none" />
      <div className="absolute right-0 top-0 bottom-0 w-16 bg-gradient-to-l from-[#0D1117] to-transparent z-10 pointer-events-none" />
      
      <div 
        ref={scrollRef}
        className="flex items-center gap-6 py-2 px-4 overflow-hidden whitespace-nowrap"
        style={{ scrollBehavior: 'auto' }}
      >
        {duplicatedItems.map((item, index) => (
          <div 
            key={`${item.symbol}-${index}`}
            className={`flex items-center gap-2 px-3 py-1 rounded ${getPublisherBg(item.publisher)} transition-transform hover:scale-105 cursor-pointer`}
          >
            <span className={`font-mono font-bold text-sm ${getPublisherColor(item.publisher)}`}>
              {item.symbol}
            </span>
            <span className="text-white text-sm font-medium">
              ${item.price.toFixed(2)}
            </span>
            <span className={`text-xs flex items-center gap-0.5 ${item.change >= 0 ? 'text-green-400' : 'text-red-400'}`}>
              {item.change >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
              {item.change >= 0 ? '+' : ''}{item.change.toFixed(2)}%
            </span>
            <span className="text-xs text-muted-foreground opacity-60">
              {item.publisher === 'Marvel' ? 'MRV' : item.publisher === 'DC' ? 'DC' : 'IND'}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default MultiPublisherTickerWidget;
