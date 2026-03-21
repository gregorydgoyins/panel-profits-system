import { useState, useEffect } from 'react';

interface MarketStatus {
  name: string;
  city: string;
  timezone: string;
  status: 'open' | 'closed' | 'after-hours';
  localTime: Date;
}

export function GlobalMarketClocks() {
  const [markets, setMarkets] = useState<MarketStatus[]>([]);

  const getMarketStatus = (
    timezone: string,
    openHour: number,
    closeHour: number,
    hasExtendedHours: boolean = false,
    extendedStart?: number,
    extendedEnd?: number
  ): 'open' | 'closed' | 'after-hours' => {
    const now = new Date();
    const marketTime = new Date(now.toLocaleString('en-US', { timeZone: timezone }));
    const hour = marketTime.getHours();
    const minute = marketTime.getMinutes();
    const currentMinutes = hour * 60 + minute;
    const openMinutes = openHour * 60;
    const closeMinutes = closeHour * 60;

    const dayOfWeek = marketTime.getDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) return 'closed';

    if (hasExtendedHours && extendedStart !== undefined && extendedEnd !== undefined) {
      const extendedStartMinutes = extendedStart * 60;
      const extendedEndMinutes = extendedEnd * 60;
      if (currentMinutes >= extendedStartMinutes && currentMinutes < openMinutes) return 'after-hours';
      if (currentMinutes >= closeMinutes && currentMinutes < extendedEndMinutes) return 'after-hours';
    }

    if (currentMinutes >= openMinutes && currentMinutes < closeMinutes) return 'open';
    return 'closed';
  };

  const getLocalTime = (timezone: string): Date => {
    const now = new Date();
    return new Date(now.toLocaleString('en-US', { timeZone: timezone }));
  };

  const updateMarkets = () => {
    setMarkets([
      { name: 'NYSE', city: 'New York',  timezone: 'America/New_York',    status: getMarketStatus('America/New_York', 9.5, 16, true, 4, 20), localTime: getLocalTime('America/New_York') },
      { name: 'LSE',  city: 'London',    timezone: 'Europe/London',        status: getMarketStatus('Europe/London', 8, 16.5),                 localTime: getLocalTime('Europe/London') },
      { name: 'TSE',  city: 'Tokyo',     timezone: 'Asia/Tokyo',           status: getMarketStatus('Asia/Tokyo', 9, 15),                      localTime: getLocalTime('Asia/Tokyo') },
      { name: 'ASX',  city: 'Sydney',    timezone: 'Australia/Sydney',     status: getMarketStatus('Australia/Sydney', 10, 16),               localTime: getLocalTime('Australia/Sydney') },
    ]);
  };

  useEffect(() => {
    updateMarkets();
    const interval = setInterval(updateMarkets, 1000);
    return () => clearInterval(interval);
  }, []);

  const statusStyle = (status: MarketStatus['status']) => {
    switch (status) {
      case 'open':        return { color: '#4ade80', bg: 'rgba(74,222,128,0.12)', border: 'rgba(74,222,128,0.35)', label: 'OPEN' };
      case 'after-hours': return { color: '#fbbf24', bg: 'rgba(251,191,36,0.12)', border: 'rgba(251,191,36,0.35)', label: 'PRE/POST' };
      case 'closed':      return { color: '#f87171', bg: 'rgba(248,113,113,0.12)', border: 'rgba(248,113,113,0.35)', label: 'CLOSED' };
    }
  };

  return (
    <div className="bg-[#252B3C] border-t border-white/10 px-6" style={{ height: '40px' }}>
      <div className="h-full flex items-center max-w-[1920px] mx-auto gap-8">
        <span className="text-white/60 shrink-0" style={{ fontSize: '11px', fontFamily: 'Hind, sans-serif', fontWeight: 300, letterSpacing: '0.06em' }}>
          Global Markets
        </span>

        <div className="flex items-center gap-6 flex-1 justify-center">
          {markets.map((market) => {
            const s = statusStyle(market.status);
            const timeStr = market.localTime.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
            return (
              <div
                key={market.name}
                className="flex items-center gap-2"
                data-testid={`market-clock-${market.name.toLowerCase()}`}
              >
                <span className="font-mono text-white/90" style={{ fontSize: '11px', letterSpacing: '0.08em' }}>
                  {market.name}
                </span>
                <span
                  className="font-mono px-1.5 py-px rounded"
                  style={{ fontSize: '9px', letterSpacing: '0.1em', color: s.color, backgroundColor: s.bg, border: `1px solid ${s.border}` }}
                >
                  {s.label}
                </span>
                <span className="font-mono text-white/55" style={{ fontSize: '11px' }}>
                  {timeStr}
                </span>
                <span className="text-white/60" style={{ fontSize: '10px' }}>
                  {market.city}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
