import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { 
  Brain, RefreshCw, ShoppingCart, Hand, DollarSign,
  Shield, Target, TrendingUp, AlertCircle, CheckCircle
} from 'lucide-react';

interface PortfolioAdvice {
  overallHealth: 'excellent' | 'good' | 'fair' | 'needs_attention';
  recommendations: Array<{
    action: 'buy' | 'sell' | 'hold';
    asset: string;
    reason: string;
  }>;
  diversificationScore: number;
  riskAssessment: string;
  topOpportunity: string;
}

export function AIPortfolioAdvisorWidget() {
  const [advice, setAdvice] = useState<PortfolioAdvice | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchAdvice = async () => {
    setLoading(true);
    try {
      const holdingsRes = await fetch('/api/portfolio/holdings');
      const holdingsData = await holdingsRes.json();
      
      if (!holdingsData.success || !holdingsData.data || holdingsData.data.length === 0) {
        setAdvice({
          overallHealth: 'fair',
          recommendations: [
            { action: 'buy', asset: 'Silver Age Key Issue', reason: 'Start building your foundation with established collectibles' },
            { action: 'buy', asset: 'First Appearance Comic', reason: 'First appearances historically appreciate well' },
            { action: 'buy', asset: 'Graded CGC 9.8', reason: 'High-grade slabs provide liquidity and value retention' }
          ],
          diversificationScore: 0,
          riskAssessment: 'Empty portfolio - start with foundation pieces across different eras.',
          topOpportunity: 'Begin with a Bronze or Silver Age key issue to establish your collection.'
        });
        setLoading(false);
        return;
      }

      const holdings = holdingsData.data.map((h: any) => ({
        name: h.name || h.title || 'Unknown Asset',
        type: h.type || h.assetType || 'Comic',
        value: h.value || h.currentValue || h.estimatedValue || 0,
        change: h.change || h.priceChange || 0
      }));

      const response = await fetch('/api/ai/portfolio-advice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ holdings })
      });
      const data = await response.json();
      if (data.success || data.data) {
        setAdvice(data.data);
      }
    } catch (error) {
      console.error('Failed to fetch portfolio advice:', error);
      setAdvice({
        overallHealth: 'fair',
        recommendations: [
          { action: 'buy', asset: 'Key Issue Comic', reason: 'Start building your collection' }
        ],
        diversificationScore: 0,
        riskAssessment: 'Connect your portfolio to receive personalized advice.',
        topOpportunity: 'Add your first comic to begin tracking.'
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdvice();
  }, []);

  const getHealthConfig = (health: string) => {
    switch (health) {
      case 'excellent':
        return { color: 'text-emerald-400', bg: 'bg-emerald-500/20', label: 'Excellent', icon: CheckCircle };
      case 'good':
        return { color: 'text-green-400', bg: 'bg-green-500/20', label: 'Good', icon: CheckCircle };
      case 'fair':
        return { color: 'text-amber-400', bg: 'bg-amber-500/20', label: 'Fair', icon: AlertCircle };
      default:
        return { color: 'text-red-400', bg: 'bg-red-500/20', label: 'Needs Attention', icon: AlertCircle };
    }
  };

  const getActionConfig = (action: string) => {
    switch (action) {
      case 'buy':
        return { icon: ShoppingCart, color: 'text-emerald-400', bg: 'bg-emerald-500/20' };
      case 'sell':
        return { icon: DollarSign, color: 'text-red-400', bg: 'bg-red-500/20' };
      default:
        return { icon: Hand, color: 'text-amber-400', bg: 'bg-amber-500/20' };
    }
  };

  const healthConfig = advice ? getHealthConfig(advice.overallHealth) : getHealthConfig('fair');
  const HealthIcon = healthConfig.icon;

  return (
    <Card className="bg-gradient-to-br from-emerald-900/40 via-green-900/30 to-slate-900/50 border-emerald-500/30 h-full overflow-hidden">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-sm font-medium text-emerald-300">
            <Brain className="w-4 h-4 text-emerald-400" />
            AI Portfolio Advisor
          </CardTitle>
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={fetchAdvice}
            disabled={loading}
            className="h-6 w-6 p-0 text-emerald-400 hover:text-emerald-300"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-3">
        {loading && !advice ? (
          <div className="flex items-center justify-center py-8">
            <div className="flex items-center gap-2 text-emerald-400">
              <Brain className="w-5 h-5 animate-pulse" />
              <span className="text-sm">Analyzing portfolio...</span>
            </div>
          </div>
        ) : advice ? (
          <>
            <div className={`flex items-center justify-between p-2 rounded-lg ${healthConfig.bg}`}>
              <div className="flex items-center gap-2">
                <HealthIcon className={`w-4 h-4 ${healthConfig.color}`} />
                <span className={`text-sm font-medium ${healthConfig.color}`}>
                  Portfolio Health: {healthConfig.label}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-400 flex items-center gap-1">
                  <Shield className="w-3 h-3" /> Diversification
                </span>
                <span className="font-mono text-emerald-400">{advice.diversificationScore}/100</span>
              </div>
              <Progress value={advice.diversificationScore} className="h-1.5 bg-slate-700" />
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs text-gray-400">
                <TrendingUp className="w-3.5 h-3.5" />
                <span className="font-medium">Recommendations</span>
              </div>
              {advice.recommendations.slice(0, 3).map((rec, i) => {
                const config = getActionConfig(rec.action);
                const Icon = config.icon;
                return (
                  <div 
                    key={i} 
                    className={`flex items-start gap-2 p-2 rounded-lg ${config.bg} border border-white/5`}
                  >
                    <Icon className={`w-4 h-4 mt-0.5 ${config.color} flex-shrink-0`} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">
                          <span className={`text-[10px] ${config.color} border-current/30`}>
                            {rec.action.toUpperCase()}
                          </span>
                        </Badge>
                        <span className="text-xs text-white truncate">{rec.asset}</span>
                      </div>
                      <div className="text-[10px] text-gray-400 mt-0.5">{rec.reason}</div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-start gap-2 p-2 rounded-lg bg-blue-500/10 border border-blue-500/20">
              <Target className="w-4 h-4 text-blue-400 flex-shrink-0 mt-0.5" />
              <div>
                <div className="text-[10px] text-blue-400 font-medium">Top Opportunity</div>
                <p className="text-xs text-blue-300">{advice.topOpportunity}</p>
              </div>
            </div>

            <p className="text-[10px] text-gray-500 italic">
              {advice.riskAssessment}
            </p>
          </>
        ) : (
          <div className="text-center py-4 text-gray-500 text-sm">
            Advice unavailable
          </div>
        )}
      </CardContent>
    </Card>
  );
}
