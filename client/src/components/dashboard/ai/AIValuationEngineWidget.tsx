import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { 
  Calculator, Search, TrendingUp, TrendingDown, Minus,
  DollarSign, BarChart3, Flame, Snowflake, Zap
} from 'lucide-react';

interface ValuationData {
  estimatedValue: { low: number; mid: number; high: number };
  gradeMultipliers: { raw: number; cgc85: number; cgc98: number };
  marketActivity: 'hot' | 'active' | 'stable' | 'cold';
  comparables: string[];
  valuationRationale: string;
}

export function AIValuationEngineWidget() {
  const [title, setTitle] = useState('');
  const [issueNumber, setIssueNumber] = useState('');
  const [valuation, setValuation] = useState<ValuationData | null>(null);
  const [loading, setLoading] = useState(false);
  const [lastComic, setLastComic] = useState('');

  const fetchValuation = async () => {
    if (!title.trim() || !issueNumber.trim()) return;
    
    setLoading(true);
    try {
      const response = await fetch('/api/ai/instant-valuation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          issueNumber: issueNumber.trim(),
          condition: 'VF (8.0)',
          isKey: true
        })
      });
      const data = await response.json();
      if (data.success || data.data) {
        setValuation(data.data);
        setLastComic(`${title} #${issueNumber}`);
      }
    } catch (error) {
      console.error('Failed to fetch valuation:', error);
    } finally {
      setLoading(false);
    }
  };

  const getActivityConfig = (activity: string) => {
    switch (activity) {
      case 'hot':
        return { icon: Flame, color: 'text-orange-400', bg: 'bg-orange-500/20', label: 'HOT' };
      case 'active':
        return { icon: Zap, color: 'text-emerald-400', bg: 'bg-emerald-500/20', label: 'ACTIVE' };
      case 'cold':
        return { icon: Snowflake, color: 'text-blue-400', bg: 'bg-blue-500/20', label: 'COLD' };
      default:
        return { icon: Minus, color: 'text-gray-400', bg: 'bg-gray-500/20', label: 'STABLE' };
    }
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(price);
  };

  return (
    <Card className="bg-gradient-to-br from-amber-900/40 via-orange-900/30 to-slate-900/50 border-amber-500/30 h-full overflow-hidden">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-sm font-medium text-amber-300">
          <Calculator className="w-4 h-4 text-amber-400" />
          AI Valuation Engine
        </CardTitle>
      </CardHeader>
      
      <CardContent className="space-y-3">
        <div className="flex gap-2">
          <Input
            placeholder="Comic Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="h-8 text-xs bg-slate-800/50 border-amber-500/30"
          />
          <Input
            placeholder="#"
            value={issueNumber}
            onChange={(e) => setIssueNumber(e.target.value)}
            className="h-8 w-16 text-xs bg-slate-800/50 border-amber-500/30"
          />
          <Button 
            size="sm" 
            onClick={fetchValuation}
            disabled={loading || !title.trim() || !issueNumber.trim()}
            className="h-8 px-3 bg-amber-600 hover:bg-amber-500"
          >
            {loading ? (
              <Search className="w-3.5 h-3.5 animate-pulse" />
            ) : (
              <Search className="w-3.5 h-3.5" />
            )}
          </Button>
        </div>

        {valuation && (
          <>
            <div className="text-center py-2">
              <div className="text-[10px] text-gray-400 mb-1">{lastComic}</div>
              <div className="text-2xl font-bold text-amber-400">
                {formatPrice(valuation.estimatedValue.mid)}
              </div>
              <div className="text-[10px] text-gray-500">
                Range: {formatPrice(valuation.estimatedValue.low)} - {formatPrice(valuation.estimatedValue.high)}
              </div>
            </div>

            {(() => {
              const config = getActivityConfig(valuation.marketActivity);
              const Icon = config.icon;
              return (
                <div className={`flex items-center justify-center gap-2 p-1.5 rounded-lg ${config.bg}`}>
                  <Icon className={`w-4 h-4 ${config.color}`} />
                  <span className={`text-xs font-medium ${config.color}`}>
                    Market: {config.label}
                  </span>
                </div>
              );
            })()}

            <div className="grid grid-cols-3 gap-2">
              <div className="text-center p-2 rounded-lg bg-slate-800/50">
                <div className="text-[10px] text-gray-400">Raw</div>
                <div className="text-xs font-mono text-white">
                  {formatPrice(valuation.estimatedValue.mid * valuation.gradeMultipliers.raw)}
                </div>
              </div>
              <div className="text-center p-2 rounded-lg bg-slate-800/50">
                <div className="text-[10px] text-gray-400">CGC 8.5</div>
                <div className="text-xs font-mono text-emerald-400">
                  {formatPrice(valuation.estimatedValue.mid * valuation.gradeMultipliers.cgc85)}
                </div>
              </div>
              <div className="text-center p-2 rounded-lg bg-slate-800/50">
                <div className="text-[10px] text-gray-400">CGC 9.8</div>
                <div className="text-xs font-mono text-amber-400">
                  {formatPrice(valuation.estimatedValue.mid * valuation.gradeMultipliers.cgc98)}
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[10px] text-gray-400">
                <BarChart3 className="w-3 h-3" />
                <span>Comparables</span>
              </div>
              <div className="flex flex-wrap gap-1">
                {valuation.comparables.slice(0, 3).map((comp, i) => (
                  <Badge 
                    key={i} 
                    variant="outline" 
                    className="text-[10px] bg-slate-700/50 border-slate-600 text-gray-300"
                  >
                    {comp}
                  </Badge>
                ))}
              </div>
            </div>

            <p className="text-[10px] text-gray-400 leading-relaxed">
              {valuation.valuationRationale}
            </p>
          </>
        )}

        {!valuation && !loading && (
          <div className="text-center py-6 text-gray-500">
            <Calculator className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p className="text-xs">Enter a comic to get instant AI valuation</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
