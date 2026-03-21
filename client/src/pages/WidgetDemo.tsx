import { StickyHeader } from '@/components/StickyHeader';
import { GlobalMarketClocks } from '@/components/GlobalMarketClocks';
import { StockTicker } from '@/components/StockTicker';
import { Footer } from '@/components/Footer';

export default function WidgetDemo() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-900 via-gray-800 to-black text-white">
      <div className="sticky top-0 z-50">
        <StickyHeader />
        <GlobalMarketClocks />
      </div>
      
      <main className="max-w-7xl mx-auto px-4 py-8">
        <h1 className="text-4xl font-bold text-center mb-8 bg-gradient-to-r from-amber-400 to-orange-500 bg-clip-text text-transparent">
          Panel Profits Widget Demo
        </h1>
        
        <div className="grid gap-6">
          <section className="bg-gray-800/50 rounded-xl p-6 border border-gray-700">
            <h2 className="text-2xl font-semibold mb-4 text-amber-400">Stock Ticker</h2>
            <StockTicker />
          </section>
          
          <section className="bg-gray-800/50 rounded-xl p-6 border border-gray-700">
            <h2 className="text-2xl font-semibold mb-4 text-amber-400">Market Status</h2>
            <div className="text-lg">
              <p className="text-gray-300">All widgets are loaded and ready!</p>
              <p className="text-gray-400 mt-2">This demo page shows your core components without authentication.</p>
            </div>
          </section>
        </div>
      </main>
      
      <Footer />
    </div>
  );
}
