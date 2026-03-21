import { useState } from 'react';
import { ShoppingCart, TrendingDown, Bell, Star, Plus, Minus } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface PlayerActionZoneProps {
  symbol: string;
  displayName: string;
  currentPrice: number | null;
  onBuy?: (quantity: number) => void;
  onSell?: (quantity: number) => void;
  onAddToWatchlist?: () => void;
  onSetAlert?: (price: number) => void;
  isInWatchlist?: boolean;
}

export function PlayerActionZone({
  symbol,
  displayName,
  currentPrice,
  onBuy,
  onSell,
  onAddToWatchlist,
  onSetAlert,
  isInWatchlist = false
}: PlayerActionZoneProps) {
  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState<'buy' | 'sell'>('buy');

  const totalCost = currentPrice !== null ? currentPrice * quantity : null;
  const hasPrice = currentPrice !== null;

  const handleQuantityChange = (delta: number) => {
    setQuantity(Math.max(1, quantity + delta));
  };

  return (
    <div 
      className="rounded-lg p-6"
      style={{ backgroundColor: '#0A0C10', border: '1px solid #1f2937' }}
    >
      <h3 className="text-lg text-white mb-4">
        Trade {symbol}
      </h3>

      <div className="flex gap-2 mb-4">
        <button
          onClick={() => setActiveTab('buy')}
          className={`flex-1 py-2 rounded-lg transition-colors ${
            activeTab === 'buy'
              ? 'bg-green-600 text-white'
              : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
          }`}
        >
          Buy
        </button>
        <button
          onClick={() => setActiveTab('sell')}
          className={`flex-1 py-2 rounded-lg transition-colors ${
            activeTab === 'sell'
              ? 'bg-red-600 text-white'
              : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
          }`}
        >
          Sell
        </button>
      </div>

      <div className="space-y-4">
        <div>
          <label className="text-xs text-gray-500 uppercase tracking-wider block mb-2">
            Quantity
          </label>
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleQuantityChange(-1)}
              className="w-10 h-10 rounded-lg bg-gray-800 text-gray-400 hover:bg-gray-700 flex items-center justify-center"
            >
              <Minus className="w-4 h-4" />
            </button>
            <input
              type="number"
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
              className="flex-1 h-10 bg-gray-900 border border-gray-700 rounded-lg text-center text-white font-mono focus:outline-none focus:border-blue-500"
            />
            <button
              onClick={() => handleQuantityChange(1)}
              className="w-10 h-10 rounded-lg bg-gray-800 text-gray-400 hover:bg-gray-700 flex items-center justify-center"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="bg-gray-900/50 rounded-lg p-4 space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-400">Price per unit</span>
            <span className="text-white font-mono">{hasPrice ? `$${currentPrice.toFixed(2)}` : '—'}</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-400">Quantity</span>
            <span className="text-white font-mono">× {quantity}</span>
          </div>
          <div className="border-t border-gray-700 pt-2 flex items-center justify-between">
            <span className="text-gray-400">Total</span>
            <span className="text-xl text-white font-mono">{totalCost !== null ? `$${totalCost.toFixed(2)}` : '—'}</span>
          </div>
        </div>

        <Button
          onClick={() => activeTab === 'buy' ? onBuy?.(quantity) : onSell?.(quantity)}
          className={`w-full py-6 text-lg ${
            activeTab === 'buy'
              ? 'bg-gradient-to-r from-green-600 to-green-500 hover:from-green-500 hover:to-green-400'
              : 'bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-400'
          }`}
        >
          {activeTab === 'buy' ? (
            <>
              <ShoppingCart className="w-5 h-5 mr-2" />
              Buy {quantity} {quantity === 1 ? 'Unit' : 'Units'}
            </>
          ) : (
            <>
              <TrendingDown className="w-5 h-5 mr-2" />
              Sell {quantity} {quantity === 1 ? 'Unit' : 'Units'}
            </>
          )}
        </Button>

        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={onAddToWatchlist}
            className={`flex-1 ${isInWatchlist ? 'border-amber-500 text-amber-400' : ''}`}
          >
            <Star className={`w-4 h-4 mr-2 ${isInWatchlist ? 'fill-amber-400' : ''}`} />
            {isInWatchlist ? 'Watching' : 'Watchlist'}
          </Button>
          <Button
            variant="outline"
            onClick={() => currentPrice !== null && onSetAlert?.(currentPrice)}
            disabled={!hasPrice}
            className="flex-1"
          >
            <Bell className="w-4 h-4 mr-2" />
            Set Alert
          </Button>
        </div>
      </div>
    </div>
  );
}
