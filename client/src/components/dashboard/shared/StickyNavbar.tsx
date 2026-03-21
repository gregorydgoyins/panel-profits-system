import { Link } from 'wouter';
import { useState } from 'react';
import { Home, BarChart3, Newspaper, User, Settings, LogOut, Zap, Eye, ChevronDown } from 'lucide-react';

export default function StickyNavbar() {
  const [intelligenceOpen, setIntelligenceOpen] = useState(false);

  return (
    <div
      style={{
        position: "sticky",
        top: 0,
        zIndex: 200,
        padding: "0.75rem 1rem",
        background: "#000000dd",
        backdropFilter: "blur(12px)",
        borderBottom: "2px solid #8b5cf6/30",
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between'
      }}
    >
      {/* Left - Branding + Logo */}
      <Link href="/dashboard">
        <div 
          className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-gray-800/50 transition-colors cursor-pointer group"
          style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
        >
          <Zap className="w-6 h-6 text-purple-500" />
          <span className="font-bold text-lg text-white" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
            Panel Profits
          </span>
        </div>
      </Link>

      {/* Right - Navigation Icons */}
      <div style={{ display: 'flex', gap: '24px', alignItems: 'center' }}>
        <Link href="/dashboard">
          <div 
            className="flex items-center gap-2 px-4 py-2 rounded-lg hover:bg-gradient-to-r hover:from-purple-900/40 hover:to-blue-900/40 transition-all cursor-pointer group"
            title="Dashboard"
          >
            <Home className="w-5 h-5 text-gray-400 group-hover:text-purple-400 transition-colors" />
            <span className="text-sm text-gray-400 group-hover:text-white transition-colors" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
              Dashboard
            </span>
          </div>
        </Link>

        <Link href="/markets">
          <div 
            className="flex items-center gap-2 px-4 py-2 rounded-lg hover:bg-gradient-to-r hover:from-green-900/40 hover:to-emerald-900/40 transition-all cursor-pointer group"
            title="Markets"
          >
            <BarChart3 className="w-5 h-5 text-gray-400 group-hover:text-green-500 transition-colors" />
            <span className="text-sm text-gray-400 group-hover:text-white transition-colors" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
              Markets
            </span>
          </div>
        </Link>

        <Link href="/news">
          <div 
            className="flex items-center gap-2 px-4 py-2 rounded-lg hover:bg-gradient-to-r hover:from-blue-900/40 hover:to-cyan-900/40 transition-all cursor-pointer group"
            title="News"
          >
            <Newspaper className="w-5 h-5 text-gray-400 group-hover:text-blue-500 transition-colors" />
            <span className="text-sm text-gray-400 group-hover:text-white transition-colors" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
              News
            </span>
          </div>
        </Link>

        {/* Intelligence Dropdown */}
        <div 
          className="relative"
          onMouseEnter={() => setIntelligenceOpen(true)}
          onMouseLeave={() => setIntelligenceOpen(false)}
        >
          <div 
            className="flex items-center gap-2 px-4 py-2 rounded-lg hover:bg-gradient-to-r hover:from-indigo-900/40 hover:to-purple-900/40 transition-all cursor-pointer group"
            title="Intelligence"
          >
            <Eye className="w-5 h-5 text-gray-400 group-hover:text-indigo-400 transition-colors" />
            <span className="text-sm text-gray-400 group-hover:text-white transition-colors" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
              Intelligence
            </span>
            <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${intelligenceOpen ? 'rotate-180' : ''}`} />
          </div>
          
          {intelligenceOpen && (
            <div 
              className="absolute top-full left-0 mt-1 w-48 bg-black/95 border border-white/10 rounded-lg shadow-xl overflow-hidden"
              style={{ backdropFilter: 'blur(12px)' }}
            >
              <Link href="/intelligence/ppib">
                <div className="px-4 py-3 hover:bg-amber-900/30 transition-colors cursor-pointer border-b border-white/5">
                  <span className="text-sm text-amber-400 font-medium">PPIB</span>
                  <p className="text-xs text-white/40 mt-0.5">Signal intelligence</p>
                </div>
              </Link>
              <Link href="/intelligence/oracle">
                <div className="px-4 py-3 hover:bg-indigo-900/30 transition-colors cursor-pointer border-b border-white/5">
                  <span className="text-sm text-indigo-400 font-medium">Oracle</span>
                  <p className="text-xs text-white/40 mt-0.5">Market interpretations</p>
                </div>
              </Link>
              <Link href="/intelligence/rorschach">
                <div className="px-4 py-3 hover:bg-red-900/30 transition-colors cursor-pointer border-b border-white/5">
                  <span className="text-sm text-red-400 font-medium">Rorschach</span>
                  <p className="text-xs text-white/40 mt-0.5">Pattern analysis</p>
                </div>
              </Link>
              <Link href="/intelligence/nite-owl">
                <div className="px-4 py-3 hover:bg-cyan-900/30 transition-colors cursor-pointer">
                  <span className="text-sm text-cyan-400 font-medium">Nite Owl</span>
                  <p className="text-xs text-white/40 mt-0.5">Broker intelligence</p>
                </div>
              </Link>
            </div>
          )}
        </div>

        {/* Divider */}
        <div style={{ width: '1px', height: '28px', backgroundColor: '#8b5cf6/20' }} />

        <Link href="/profile">
          <div 
            className="flex items-center gap-2 px-4 py-2 rounded-lg hover:bg-gradient-to-r hover:from-purple-900/40 hover:to-pink-900/40 transition-all cursor-pointer group"
            title="Profile"
          >
            <User className="w-5 h-5 text-gray-400 group-hover:text-purple-400 transition-colors" />
            <span className="text-sm text-gray-400 group-hover:text-white transition-colors" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
              Profile
            </span>
          </div>
        </Link>

        <Link href="/settings">
          <div 
            className="flex items-center gap-2 px-4 py-2 rounded-lg hover:bg-gray-800 transition-all cursor-pointer group"
            title="Settings"
          >
            <Settings className="w-5 h-5 text-gray-400 group-hover:text-gray-200 transition-colors" />
            <span className="text-sm text-gray-400 group-hover:text-white transition-colors" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
              Settings
            </span>
          </div>
        </Link>

        <Link href="/logout">
          <div 
            className="flex items-center gap-2 px-4 py-2 rounded-lg hover:bg-red-900/30 transition-all cursor-pointer group"
            title="Logout"
          >
            <LogOut className="w-5 h-5 text-gray-400 group-hover:text-red-500 transition-colors" />
            <span className="text-sm text-gray-400 group-hover:text-red-500 transition-colors" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
              Logout
            </span>
          </div>
        </Link>
      </div>
    </div>
  );
}
