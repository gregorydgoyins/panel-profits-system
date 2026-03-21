import { useQuery, useMutation, keepPreviousData } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { TrendingUp, TrendingDown, Minus, LogOut, Bell, User, Settings, Twitter, MessageCircle, Instagram } from 'lucide-react';
import { useEffect, useState, useMemo } from 'react';
import { Link } from 'wouter';
import { Button } from '@/components/ui/button';
import { apiRequest, queryClient } from '@/lib/queryClient';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface MarketStatus {
  status: 'open' | 'closed' | 'pre-market' | 'after-hours';
  nextChange: string;
}

interface AssetPrice {
  symbol: string;
  name: string;
  currentPrice: number;
  change: number;
  changePercent: number;
  trend: 'up' | 'down' | 'neutral';
}

export function StickyHeader() {
  const { user } = useAuth();
  const [time, setTime] = useState(new Date());

  // Update time every second
  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Fetch market status
  const { data: marketStatus } = useQuery<MarketStatus>({
    queryKey: ['/api/market/status'],
    refetchInterval: 60000, // Refresh every minute
  });

  // Fetch top movers for ticker - use keepPreviousData to prevent animation restart
  const { data: tickerAssets } = useQuery<AssetPrice[]>({
    queryKey: ['/api/market/ticker'],
    refetchInterval: 30000,
    placeholderData: keepPreviousData,
  });

  // Fetch news articles for breaking news ticker
  interface NewsArticle {
    id: string;
    headline: string;
    summary: string;
    newsCategory: string;
    impactLevel: string;
  }
  const { data: newsData } = useQuery<{ success: boolean; data: NewsArticle[] }>({
    queryKey: ['/api/news/articles?limit=12'],
    refetchInterval: 60000, // Refresh every minute
  });
  const newsArticles = newsData?.data || [];

  // Logout mutation
  const logoutMutation = useMutation({
    mutationFn: () => apiRequest('POST', '/api/auth/logout'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
      window.location.href = '/';
    }
  });

  const displayName = user?.firstName 
    ? `${user.firstName} ${user.lastName || ''}`.trim()
    : user?.username || 'Trader';

  const marketStatusText = marketStatus?.status === 'open' 
    ? 'Market Open' 
    : marketStatus?.status === 'closed'
    ? 'Market Closed'
    : marketStatus?.status === 'pre-market'
    ? 'Pre-Market'
    : 'After Hours';

  const marketStatusColor = marketStatus?.status === 'open'
    ? 'text-green-500'
    : 'text-orange-500';

  return (
    <div className="bg-black/95 backdrop-blur-sm border-b border-gray-800">
      {/* Row 1: Welcome Banner - Aligned with TopNavbar */}
      <div className="h-9 px-4 flex items-center border-b border-gray-800">
        {/* Left Section - Matches TopNavbar left (1/6 width) */}
        <div className="flex items-center gap-2 flex-shrink-0" style={{ width: '16.66%' }}>
          <span 
            className="text-sm whitespace-nowrap uppercase"
            style={{ 
              fontFamily: 'Hind, sans-serif', 
              fontWeight: 300,
              color: `hsl(var(--header-welcome))`
            }}
            data-testid="text-welcome-message"
          >
            WELCOME BACK, {displayName.toUpperCase()}
          </span>
        </div>
        
        {/* Center Spacer */}
        <div className="flex-1" />
        
        {/* Right Section - All controls on one line */}
        <div className="flex items-center gap-2 justify-end flex-shrink-0">
          {/* Notifications */}
          <Button variant="ghost" size="icon" className="h-7 w-7" data-testid="button-notifications">
            <Bell className="w-4 h-4" />
          </Button>

          {/* User Menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-7 w-7" data-testid="button-user-menu">
                <User className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem asChild>
                <Link href="/profile" className="flex items-center gap-2 w-full">
                  <User className="w-4 h-4" />
                  <span>Profile</span>
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/settings" className="flex items-center gap-2 w-full">
                  <Settings className="w-4 h-4" />
                  <span>Settings</span>
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => logoutMutation.mutate()} className="text-red-500 focus:text-red-500">
                <LogOut className="w-4 h-4 mr-2" />
                <span>Logout</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Settings */}
          <Button variant="ghost" size="icon" className="h-7 w-7" asChild>
            <Link href="/settings">
              <Settings className="w-4 h-4" />
            </Link>
          </Button>

          {/* Social Icons */}
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" className="h-7 w-7">
              <Twitter className="w-4 h-4" />
            </Button>
            <Button variant="ghost" size="icon" className="h-7 w-7">
              <MessageCircle className="w-4 h-4" />
            </Button>
            <Button variant="ghost" size="icon" className="h-7 w-7">
              <Instagram className="w-4 h-4" />
            </Button>
          </div>

          {/* Divider */}
          <div className="w-px h-5 bg-gray-700" />

          {/* Market Status */}
          <span 
            className={`text-xs whitespace-nowrap uppercase ${marketStatusColor}`}
            style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}
            data-testid="text-market-status"
          >
            ⬤ {marketStatusText.toUpperCase()}
          </span>

          {/* Time */}
          <span 
            className="text-xs text-gray-400 whitespace-nowrap"
            style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}
            data-testid="text-current-time"
          >
            {time.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}
          </span>
        </div>
      </div>

    </div>
  );
}
