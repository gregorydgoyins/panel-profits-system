import { Button } from '@/components/ui/button';
import { ShoppingCart, Zap, TrendingUp, Award, Info } from 'lucide-react';

export function CTABandWidget() {
  return (
    <div 
      className="w-full bg-gradient-to-r from-purple-900/40 via-indigo-900/40 to-purple-900/40 border-y-2 border-purple-500/30 backdrop-blur-md dashboard-rimlight-hover"
      style={{ 
        height: '38px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '12px',
        padding: '0 20px'
      }}
    >
      {/* Button Band - Full Width */}
      <button 
        className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded font-semibold flex items-center gap-1.5 transition-all duration-200 whitespace-nowrap"
        style={{ fontFamily: 'Hind, sans-serif', fontWeight: '500', fontSize: '14px' }}
      >
        <ShoppingCart className="w-4 h-4" />
        Browse
      </button>

      <button 
        className="px-4 py-1.5 bg-purple-600 hover:bg-purple-500 text-white rounded font-semibold flex items-center gap-1.5 transition-all duration-200 whitespace-nowrap"
        style={{ fontFamily: 'Hind, sans-serif', fontWeight: '500', fontSize: '14px' }}
      >
        <Zap className="w-4 h-4" />
        Trade
      </button>

      <button 
        className="px-4 py-1.5 bg-green-600 hover:bg-green-500 text-white rounded font-semibold flex items-center gap-1.5 transition-all duration-200 whitespace-nowrap"
        style={{ fontFamily: 'Hind, sans-serif', fontWeight: '500', fontSize: '14px' }}
      >
        <TrendingUp className="w-4 h-4" />
        Portfolio
      </button>

      <button 
        className="px-4 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded font-semibold flex items-center gap-1.5 transition-all duration-200 whitespace-nowrap"
        style={{ fontFamily: 'Hind, sans-serif', fontWeight: '500', fontSize: '14px' }}
      >
        <Award className="w-4 h-4" />
        Top Issues
      </button>

      <button 
        className="px-4 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded font-semibold flex items-center gap-1.5 transition-all duration-200 whitespace-nowrap"
        style={{ fontFamily: 'Hind, sans-serif', fontWeight: '500', fontSize: '14px' }}
      >
        <Info className="w-4 h-4" />
        Learn
      </button>
    </div>
  );
}
