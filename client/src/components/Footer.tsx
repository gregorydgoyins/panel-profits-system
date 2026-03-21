import { Link } from 'wouter';
import { 
  LayoutDashboard, 
  TrendingUp, 
  Briefcase, 
  Newspaper,
  GraduationCap,
  Globe,
  BookOpen,
  BarChart3,
  Star,
  Zap,
  Target,
  Trophy,
  Users,
  Award,
  Scroll,
  Shield,
  Sparkles,
  LineChart,
  PieChart,
  Activity,
  Calendar,
  Compass
} from 'lucide-react';

import type { LucideIcon } from 'lucide-react';

interface FooterLink {
  path: string;
  label: string;
  icon: LucideIcon;
  colorHex: string;
  colorRGB: string;
}

interface FooterSection {
  title: string;
  titleColor: string;
  titleRGB: string;
  links: FooterLink[];
}

const footerSections: FooterSection[] = [
  {
    title: 'Dashboard',
    titleColor: '#A855F7',
    titleRGB: '168, 85, 247',
    links: [
      { path: '/dashboard', label: 'Overview', icon: LayoutDashboard, colorHex: '#A855F7', colorRGB: '168, 85, 247' },
      { path: '/comic-of-day/about', label: 'Comic of Day', icon: Star, colorHex: '#A855F7', colorRGB: '168, 85, 247' },
      { path: '/comic-of-day/historical', label: 'Historical', icon: Scroll, colorHex: '#A855F7', colorRGB: '168, 85, 247' },
      { path: '/comic-of-day/creators', label: 'Creators', icon: Sparkles, colorHex: '#EC4899', colorRGB: '236, 72, 153' },
    ]
  },
  {
    title: 'Trading',
    titleColor: '#3B82F6',
    titleRGB: '59, 130, 246',
    links: [
      { path: '/trading', label: 'Quick Trade', icon: Zap, colorHex: '#3B82F6', colorRGB: '59, 130, 246' },
      { path: '/terminal', label: 'Terminal', icon: LineChart, colorHex: '#3B82F6', colorRGB: '59, 130, 246' },
      { path: '/order-desk/default', label: 'Order Desk', icon: TrendingUp, colorHex: '#3B82F6', colorRGB: '59, 130, 246' },
    ]
  },
  {
    title: 'Portfolio',
    titleColor: '#FB923C',
    titleRGB: '251, 146, 60',
    links: [
      { path: '/portfolio', label: 'Holdings', icon: Briefcase, colorHex: '#FB923C', colorRGB: '251, 146, 60' },
      { path: '/watchlist', label: 'Watchlist', icon: Target, colorHex: '#FB923C', colorRGB: '251, 146, 60' },
      { path: '/leaderboard', label: 'Leaderboard', icon: Trophy, colorHex: '#FB923C', colorRGB: '251, 146, 60' },
      { path: '/portfolio/win-rate', label: 'Win Rate', icon: PieChart, colorHex: '#FB923C', colorRGB: '251, 146, 60' },
      { path: '/investment-clubs', label: 'Clubs', icon: Users, colorHex: '#A855F7', colorRGB: '168, 85, 247' },
    ]
  },
  {
    title: 'News',
    titleColor: '#22C55E',
    titleRGB: '34, 197, 94',
    links: [
      { path: '/news', label: 'Latest News', icon: Newspaper, colorHex: '#22C55E', colorRGB: '34, 197, 94' },
      { path: '/calendar', label: 'Event Calendar', icon: Calendar, colorHex: '#22C55E', colorRGB: '34, 197, 94' },
    ]
  },
  {
    title: 'Markets',
    titleColor: '#FB923C',
    titleRGB: '251, 146, 60',
    links: [
      { path: '/asset/XMEN', label: 'Asset Explorer', icon: Compass, colorHex: '#FB923C', colorRGB: '251, 146, 60' },
      { path: '/series/X-Men', label: 'Series Data', icon: LineChart, colorHex: '#FB923C', colorRGB: '251, 146, 60' },
      { path: '/franchise/X-Men', label: 'Franchises', icon: Shield, colorHex: '#FB923C', colorRGB: '251, 146, 60' },
    ]
  },
  {
    title: 'Research',
    titleColor: '#EC4899',
    titleRGB: '236, 72, 153',
    links: [
      { path: '/superhero/spider-man', label: 'Characters', icon: Shield, colorHex: '#00CED1', colorRGB: '0, 206, 209' },
      { path: '/villain/venom', label: 'Villains', icon: Zap, colorHex: '#8B0000', colorRGB: '139, 0, 0' },
      { path: '/historical-significance/1', label: 'Key Issues', icon: Scroll, colorHex: '#EC4899', colorRGB: '236, 72, 153' },
      { path: '/creator/Stan Lee', label: 'Creators', icon: Sparkles, colorHex: '#EC4899', colorRGB: '236, 72, 153' },
    ]
  },
  {
    title: 'Analytics',
    titleColor: '#22C55E',
    titleRGB: '34, 197, 94',
    links: [
      { path: '/analytics', label: 'Advanced Analytics', icon: BarChart3, colorHex: '#22C55E', colorRGB: '34, 197, 94' },
      { path: '/portfolio/returns', label: 'Return Analysis', icon: Activity, colorHex: '#22C55E', colorRGB: '34, 197, 94' },
    ]
  },
  {
    title: 'Learn',
    titleColor: '#06B6D4',
    titleRGB: '6, 182, 212',
    links: [
      { path: '/learn', label: 'Learning Hub', icon: GraduationCap, colorHex: '#06B6D4', colorRGB: '6, 182, 212' },
      { path: '/certifications', label: 'Certifications', icon: Award, colorHex: '#06B6D4', colorRGB: '6, 182, 212' },
      { path: '/knowledge-test', label: 'Knowledge Test', icon: BookOpen, colorHex: '#06B6D4', colorRGB: '6, 182, 212' },
      { path: '/easter-eggs', label: 'Easter Eggs', icon: Sparkles, colorHex: '#A855F7', colorRGB: '168, 85, 247' },
    ]
  },
];

export function Footer() {
  const currentYear = new Date().getFullYear();
  const linkStyle = { fontFamily: 'Hind, sans-serif', fontWeight: 300 };

  return (
    <footer className="mt-12 border-t border-gray-800 bg-black/95 backdrop-blur-sm">
      <div className="max-w-[1920px] mx-auto px-6 py-10">
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-6">
          {footerSections.map((section) => (
            <div key={section.title}>
              <h3 
                className="text-sm font-medium mb-4 flex items-center gap-2"
                style={{ ...linkStyle, color: section.titleColor }}
              >
                <span 
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: section.titleColor }}
                />
                {section.title}
              </h3>
              <ul className="space-y-2">
                {section.links.map((link) => {
                  const Icon = link.icon;
                  return (
                    <li key={link.path}>
                      <Link href={link.path}>
                        <span 
                          className="text-xs text-gray-400 flex items-center gap-1.5 transition-all duration-200 cursor-pointer group"
                          style={linkStyle}
                          onMouseEnter={(e) => {
                            const target = e.currentTarget;
                            target.style.color = link.colorHex;
                            target.style.textShadow = `0 0 8px rgba(${link.colorRGB}, 0.5)`;
                          }}
                          onMouseLeave={(e) => {
                            const target = e.currentTarget;
                            target.style.color = '';
                            target.style.textShadow = 'none';
                          }}
                        >
                          <Icon 
                            className="w-3 h-3 transition-colors group-hover:scale-110"
                            color={link.colorHex}
                          />
                          {link.label}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-10 pt-6 border-t border-gray-800">
          <div className="flex flex-col lg:flex-row justify-between items-center gap-4">
            <div className="flex items-center gap-4">
              <span 
                className="text-sm text-white"
                style={linkStyle}
              >
                PANEL PROFITS
              </span>
              <div className="flex items-center gap-1">
                <div className="w-1.5 h-1.5 rounded-full bg-purple-500" />
                <div className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                <div className="w-1.5 h-1.5 rounded-full bg-purple-500" />
              </div>
              <p 
                className="text-xs text-gray-500"
                style={linkStyle}
              >
                © {currentYear} All rights reserved.
              </p>
            </div>
            
            <div className="flex items-center gap-6">
              <Link href="/terms">
                <span 
                  className="text-xs text-gray-500 hover:text-white transition-colors cursor-pointer"
                  style={linkStyle}
                >
                  Terms
                </span>
              </Link>
              <Link href="/privacy">
                <span 
                  className="text-xs text-gray-500 hover:text-white transition-colors cursor-pointer"
                  style={linkStyle}
                >
                  Privacy
                </span>
              </Link>
              <Link href="/risk">
                <span 
                  className="text-xs text-gray-500 hover:text-white transition-colors cursor-pointer"
                  style={linkStyle}
                >
                  Risk Disclosure
                </span>
              </Link>
              <span 
                className="text-xs text-gray-600"
                style={linkStyle}
              >
                Simulated Trading Platform
              </span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
