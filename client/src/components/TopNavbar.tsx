import { Link, useLocation } from 'wouter';
import React, { useState, useEffect, useRef } from 'react';
import { 
  LayoutDashboard, 
  TrendingUp, 
  Briefcase, 
  Newspaper,
  GraduationCap,
  Globe,
  BookOpen,
  Menu,
  ChevronDown,
  Star,
  Calendar,
  Wallet,
  LineChart,
  Target,
  Trophy,
  Users,
  Award,
  FlaskConical,
  Scroll,
  History,
  Sparkles,
  Zap,
  Shield,
  Compass,
  BookMarked,
  PieChart,
  TrendingDown,
  Eye,
  Radio,
  Brain,
  Binoculars
} from 'lucide-react';
import { Button } from '@/components/ui/button';

interface SubMenuItem {
  path: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  destinationColor: string;
}

interface NavItem {
  path: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  categoryColor: string;
  categoryRGB: string;
  subItems?: SubMenuItem[];
}

const navItems: NavItem[] = [
  { 
    path: '/dashboard', 
    label: 'Dashboard', 
    icon: LayoutDashboard, 
    categoryColor: '#A855F7',
    categoryRGB: '168, 85, 247',
    subItems: [
      { path: '/dashboard', label: 'Overview', icon: LayoutDashboard, destinationColor: '#A855F7' },
      { path: '/comic-of-day/about', label: 'Comic of Day', icon: Star, destinationColor: '#A855F7' },
      { path: '/comic-of-day/historical', label: 'Historical', icon: History, destinationColor: '#A855F7' },
      { path: '/comic-of-day/creators', label: 'Creators', icon: Sparkles, destinationColor: '#EC4899' },
    ]
  },
  { 
    path: '/trading', 
    label: 'Trading', 
    icon: TrendingUp, 
    categoryColor: '#3B82F6',
    categoryRGB: '59, 130, 246',
    subItems: [
      { path: '/trading', label: 'Quick Trade', icon: Zap, destinationColor: '#3B82F6' },
      { path: '/terminal', label: 'Terminal', icon: LineChart, destinationColor: '#3B82F6' },
      { path: '/order-desk/default', label: 'Order Desk', icon: Wallet, destinationColor: '#3B82F6' },
    ]
  },
  { 
    path: '/portfolio', 
    label: 'Portfolio', 
    icon: Briefcase, 
    categoryColor: '#FB923C',
    categoryRGB: '251, 146, 60',
    subItems: [
      { path: '/portfolio', label: 'Holdings', icon: Briefcase, destinationColor: '#FB923C' },
      { path: '/watchlist', label: 'Watchlist', icon: Target, destinationColor: '#FB923C' },
      { path: '/leaderboard', label: 'Leaderboard', icon: Trophy, destinationColor: '#FB923C' },
      { path: '/portfolio/win-rate', label: 'Win Rate', icon: PieChart, destinationColor: '#FB923C' },
      { path: '/portfolio/best-performer', label: 'Best Performer', icon: TrendingUp, destinationColor: '#22C55E' },
      { path: '/portfolio/worst-performer', label: 'Worst Performer', icon: TrendingDown, destinationColor: '#EF4444' },
      { path: '/investment-clubs', label: 'Clubs', icon: Users, destinationColor: '#A855F7' },
    ]
  },
  { 
    path: '/news', 
    label: 'News', 
    icon: Newspaper, 
    categoryColor: '#22C55E',
    categoryRGB: '34, 197, 94',
    subItems: [
      { path: '/news', label: 'Latest News', icon: Newspaper, destinationColor: '#22C55E' },
      { path: '/calendar', label: 'Event Calendar', icon: Calendar, destinationColor: '#22C55E' },
    ]
  },
  { 
    path: '/learn', 
    label: 'Learn', 
    icon: GraduationCap, 
    categoryColor: '#06B6D4',
    categoryRGB: '6, 182, 212',
    subItems: [
      { path: '/learn', label: 'Learning Hub', icon: BookMarked, destinationColor: '#06B6D4' },
      { path: '/certifications', label: 'Certifications', icon: Award, destinationColor: '#06B6D4' },
      { path: '/knowledge-test', label: 'Knowledge Test', icon: FlaskConical, destinationColor: '#06B6D4' },
      { path: '/easter-eggs', label: 'Easter Eggs', icon: Sparkles, destinationColor: '#A855F7' },
    ]
  },
  { 
    path: '/markets', 
    label: 'Markets', 
    icon: Globe, 
    categoryColor: '#FB923C',
    categoryRGB: '251, 146, 60',
    subItems: [
      { path: '/asset/XMEN', label: 'Asset Explorer', icon: Compass, destinationColor: '#FB923C' },
      { path: '/series/X-Men', label: 'Series Data', icon: LineChart, destinationColor: '#FB923C' },
      { path: '/franchise/X-Men', label: 'Franchises', icon: Shield, destinationColor: '#FB923C' },
    ]
  },
  { 
    path: '/research', 
    label: 'Research', 
    icon: BookOpen, 
    categoryColor: '#EC4899',
    categoryRGB: '236, 72, 153',
    subItems: [
      { path: '/superhero/spider-man', label: 'Characters', icon: Shield, destinationColor: '#00CED1' },
      { path: '/villain/venom', label: 'Villains', icon: Zap, destinationColor: '#8B0000' },
      { path: '/historical-significance/1', label: 'Key Issues', icon: Scroll, destinationColor: '#EC4899' },
      { path: '/creator/Stan Lee', label: 'Creators', icon: Sparkles, destinationColor: '#EC4899' },
    ]
  },
  { 
    path: '/intelligence', 
    label: 'Intelligence', 
    icon: Eye, 
    categoryColor: '#10B981',
    categoryRGB: '16, 185, 129',
    subItems: [
      { path: '/intelligence/ppib', label: 'PPIB', icon: Radio, destinationColor: '#F59E0B' },
      { path: '/intelligence/oracle', label: 'Oracle', icon: Eye, destinationColor: '#8B5CF6' },
      { path: '/intelligence/rorschach', label: 'Rorschach', icon: Brain, destinationColor: '#EF4444' },
      { path: '/intelligence/nite-owl', label: 'Nite Owl', icon: Binoculars, destinationColor: '#06B6D4' },
    ]
  },
];

interface MarketClock {
  code: string;
  city: string;
  timezone: string;
  status: 'open' | 'closed' | 'extended';
  time: Date;
}

export function TopNavbar() {
  const [location] = useLocation();
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [markets, setMarkets] = useState<MarketClock[]>([]);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const closeTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleMouseEnter = (label: string) => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
    setActiveDropdown(label);
  };

  const handleMouseLeave = () => {
    closeTimeoutRef.current = setTimeout(() => {
      setActiveDropdown(null);
    }, 150);
  };

  const getMarketStatus = (
    timezone: string,
    openHour: number,
    closeHour: number,
    hasExtended: boolean = false,
    extStart?: number,
    extEnd?: number
  ): 'open' | 'closed' | 'extended' => {
    const now = new Date();
    const marketTime = new Date(now.toLocaleString('en-US', { timeZone: timezone }));
    const hour = marketTime.getHours() + marketTime.getMinutes() / 60;
    const day = marketTime.getDay();
    
    if (day === 0 || day === 6) return 'closed';
    
    if (hasExtended && extStart !== undefined && extEnd !== undefined) {
      if (hour >= extStart && hour < openHour) return 'extended';
      if (hour >= closeHour && hour < extEnd) return 'extended';
    }
    
    return hour >= openHour && hour < closeHour ? 'open' : 'closed';
  };

  const updateMarkets = () => {
    const nyTime = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/New_York' }));
    const lonTime = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/London' }));
    const tkyTime = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Tokyo' }));

    setMarkets([
      {
        code: 'NYSE',
        city: 'NY',
        timezone: 'America/New_York',
        status: getMarketStatus('America/New_York', 9.5, 16, true, 4, 20),
        time: nyTime
      },
      {
        code: 'LSE',
        city: 'LON',
        timezone: 'Europe/London',
        status: getMarketStatus('Europe/London', 8, 16.5),
        time: lonTime
      },
      {
        code: 'TSE',
        city: 'TYO',
        timezone: 'Asia/Tokyo',
        status: getMarketStatus('Asia/Tokyo', 9, 15),
        time: tkyTime
      }
    ]);
  };

  useEffect(() => {
    updateMarkets();
    const interval = setInterval(updateMarkets, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setActiveDropdown(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getDestinationRGB = (color: string): string => {
    const colorMap: Record<string, string> = {
      '#A855F7': '168, 85, 247',
      '#3B82F6': '59, 130, 246',
      '#FB923C': '251, 146, 60',
      '#22C55E': '34, 197, 94',
      '#06B6D4': '6, 182, 212',
      '#EC4899': '236, 72, 153',
      '#8B0000': '139, 0, 0',
      '#00CED1': '0, 206, 209',
      '#EF4444': '239, 68, 68',
    };
    return colorMap[color] || '168, 85, 247';
  };

  const renderNavItem = (item: NavItem) => {
    const Icon = item.icon;
    const isActive = location === item.path || location.startsWith(item.path + '/');
    const hasSubItems = item.subItems && item.subItems.length > 0;
    const isOpen = activeDropdown === item.label;
    
    return (
      <div 
        key={item.path} 
        className="relative"
        onMouseEnter={() => hasSubItems && handleMouseEnter(item.label)}
        onMouseLeave={handleMouseLeave}
      >
        <Link href={item.path}>
          <button
            className="group inline-flex items-center gap-1.5 px-3 h-8 rounded-sm transition-all duration-200"
            style={{
              backgroundColor: isActive ? item.categoryColor : 'transparent',
              color: isActive ? 'white' : undefined,
              border: `1px solid ${isActive ? item.categoryColor : 'transparent'}`,
              boxShadow: isActive 
                ? `0 0 0 1px rgba(${item.categoryRGB}, 1), 0 0 8px rgba(${item.categoryRGB}, 0.6)` 
                : 'none'
            }}
            onMouseEnter={(e) => {
              if (!isActive) {
                e.currentTarget.style.boxShadow = `0 0 0 1px rgba(${item.categoryRGB}, 0.8), 0 0 12px rgba(${item.categoryRGB}, 0.5)`;
                e.currentTarget.style.borderColor = `rgba(${item.categoryRGB}, 0.6)`;
              }
            }}
            onMouseLeave={(e) => {
              if (!isActive) {
                e.currentTarget.style.boxShadow = 'none';
                e.currentTarget.style.borderColor = 'transparent';
              }
            }}
            data-testid={`link-nav-${item.label.toLowerCase()}`}
          >
            <Icon 
              className={`w-4 h-4 transition-colors ${isActive ? 'text-white' : ''}`}
            />
            <span 
              className="text-sm transition-colors"
              style={{ 
                fontFamily: 'Hind, sans-serif', 
                fontWeight: 300,
                color: isActive ? 'white' : undefined
              }}
            >
              {item.label}
            </span>
            {hasSubItems && (
              <ChevronDown 
                className={`w-3 h-3 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''} ${isActive ? 'text-white' : ''}`}
              />
            )}
          </button>
        </Link>
        
        {hasSubItems && isOpen && (
          <div 
            className="absolute top-full left-0 pt-1 min-w-[200px] z-50"
          >
            <div
              className="py-2 rounded-md"
              style={{
                backgroundColor: 'rgba(10, 12, 20, 0.98)',
                backdropFilter: 'blur(12px)',
                border: `2px solid rgba(${item.categoryRGB}, 0.6)`,
                boxShadow: `0 0 0 1px rgba(${item.categoryRGB}, 0.3), 0 0 20px rgba(${item.categoryRGB}, 0.2), 0 8px 32px rgba(0, 0, 0, 0.5)`
              }}
            >
            {item.subItems?.map((subItem) => {
              const SubIcon = subItem.icon;
              const destRGB = getDestinationRGB(subItem.destinationColor);
              const isSubActive = location === subItem.path;
              
              return (
                <Link key={subItem.path} href={subItem.path}>
                  <div
                    className="flex items-center gap-2 px-4 py-2 cursor-pointer transition-all duration-150 rounded-sm mx-1"
                    style={{
                      backgroundColor: isSubActive ? `rgba(${destRGB}, 0.15)` : 'transparent',
                      borderLeft: isSubActive ? `3px solid ${subItem.destinationColor}` : '3px solid transparent',
                      border: `1px solid transparent`,
                      display: 'flex'
                    }}
                    onClick={() => setActiveDropdown(null)}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = `rgba(${destRGB}, 0.2)`;
                      e.currentTarget.style.border = `1px solid rgba(${destRGB}, 0.5)`;
                      e.currentTarget.style.boxShadow = `0 0 0 1px rgba(${destRGB}, 0.3), 0 0 8px rgba(${destRGB}, 0.4), inset 0 0 12px rgba(${destRGB}, 0.1)`;
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = isSubActive ? `rgba(${destRGB}, 0.15)` : 'transparent';
                      e.currentTarget.style.border = `1px solid transparent`;
                      e.currentTarget.style.boxShadow = 'none';
                    }}
                  >
                    <span style={{ color: subItem.destinationColor }}>
                      <SubIcon className="w-4 h-4" />
                    </span>
                    <span 
                      className="text-sm transition-colors"
                      style={{ 
                        fontFamily: 'Hind, sans-serif', 
                        fontWeight: 300,
                        color: isSubActive ? subItem.destinationColor : '#E5E7EB'
                      }}
                    >
                      {subItem.label}
                    </span>
                  </div>
                </Link>
              );
            })}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col" ref={dropdownRef}>
      <nav className="h-9 px-4 bg-black/90 backdrop-blur-sm border-b border-gray-800 flex items-center gap-2">
        <div className="flex items-center flex-shrink-0">
          <Link href="/dashboard">
            <span 
              className="text-sm text-white hover:text-gray-300 transition-colors whitespace-nowrap cursor-pointer"
              style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}
              data-testid="link-logo"
            >
              PANEL PROFITS
            </span>
          </Link>
        </div>

        <div className="flex items-center gap-1 flex-shrink-0">
          <div className="w-1.5 h-1.5 rounded-full bg-purple-500" />
          <div className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
          <div className="w-1.5 h-1.5 rounded-full bg-purple-500" />
        </div>

        <div className="hidden md:flex items-center gap-1 flex-1 justify-center">
          {navItems.map(renderNavItem)}
        </div>

        <Button 
          variant="ghost" 
          size="icon"
          className="md:hidden h-9 w-9"
          data-testid="button-mobile-menu"
        >
          <Menu className="w-4 h-4" />
        </Button>
      </nav>
    </div>
  );
}
