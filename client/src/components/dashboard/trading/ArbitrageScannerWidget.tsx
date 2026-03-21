import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Loader2, Link2, ArrowRightLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { WidgetInfoButton } from '../shared/WidgetInfoButton';

const comicCovers = [
  "/comic-covers/classic_superhero_comic_cover.png",
  "/comic-covers/classic_villain_comic_cover.png",
  "/comic-covers/superhero_team_comic_cover.png",
  "/comic-covers/cosmic_hero_comic_cover.png",
  "/comic-covers/mystery_noir_comic_cover.png",
  "/comic-covers/first_appearance_comic_cover.png",
];

const getComicCover = (index: number): string => {
  return comicCovers[index % comicCovers.length];
};

interface ArbitrageOpportunity {
  id: string;
  asset1: {
    id: number;
    symbol: string;
    name: string;
    price: number;
  };
  asset2: {
    id: number;
    symbol: string;
    name: string;
    price: number;
  };
  correlation: number;
  expectedSpread: number;
  currentSpread: number;
  divergence: number;
  profitPotential: number;
  confidence: number;
  timeWindow: number;
}

export default function ArbitrageScannerWidget() {
  const { data: opportunities, isLoading, error } = useQuery<ArbitrageOpportunity[]>({
    queryKey: ["/api/analytics/arbitrage-opportunities"],
    refetchInterval: 20000,
  });

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 0.8) return "text-green-400";
    if (confidence >= 0.6) return "text-yellow-400";
    return "text-orange-400";
  };

  return (
    <Card className="h-full !bg-[#1A1F2E] trading-rimlight-hover overflow-hidden flex flex-col" data-testid="widget-arbitrage-scanner">
      <CardHeader className="pb-1 pt-2 px-3 space-y-0 shrink-0">
        <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '16pt' }}>
          <WidgetInfoButton widgetId="arbitrage-scanner" categoryColor="#6366F1" />
          <Link2 className="h-5 w-5 text-green-500" />
          Cross-Asset Arbitrage Scanner
        </div>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden px-3 pb-3 pt-1">
      {isLoading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
        </div>
      ) : error ? (
        <div className="flex items-center justify-center py-8 text-red-400 text-sm">
          Failed to load arbitrage opportunities
        </div>
      ) : (
        <div className="space-y-3">
          {opportunities?.slice(0, 6).map((opp, index) => (
            <div
              key={opp.id}
              className="p-3 rounded bg-black/20 border border-gray-800/50 hover-elevate"
              data-testid={`arbitrage-opp-${opp.id}`}
            >
              <div className="flex gap-3">
                <div className="w-16 h-20 rounded overflow-hidden flex-shrink-0">
                  <img
                    src={getComicCover(index)}
                    alt="Comic Cover"
                    className="w-full h-full object-cover"
                    style={{ padding: '1px', boxSizing: 'border-box' }}
                  />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-2">
                    <Badge variant="secondary" className="text-xs h-5 bg-emerald-500/20 text-emerald-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
                      {opp.profitPotential.toFixed(2)}% PROFIT
                    </Badge>
                    <div className={`text-xs ${getConfidenceColor(opp.confidence)}`} style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
                      {(opp.confidence * 100).toFixed(0)}% confidence
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <div className="flex-1">
                        <div className="text-xs text-purple-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>{opp.asset1.symbol}</div>
                        <div className="text-xs text-gray-500 truncate" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>{opp.asset1.name}</div>
                        <div className="text-xs text-gray-100" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>${opp.asset1.price.toFixed(2)}</div>
                      </div>
                      
                      <div className="flex flex-col items-center">
                        <ArrowRightLeft className="w-4 h-4 text-gray-600" />
                        <div className="text-xs text-gray-500 mt-1" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
                          {(opp.correlation * 100).toFixed(0)}% corr
                        </div>
                      </div>
                      
                      <div className="flex-1 text-right">
                        <div className="text-xs text-purple-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>{opp.asset2.symbol}</div>
                        <div className="text-xs text-gray-500 truncate" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>{opp.asset2.name}</div>
                        <div className="text-xs text-gray-100" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>${opp.asset2.price.toFixed(2)}</div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-gray-800/50 text-xs">
                      <div>
                        <span className="text-gray-500">Spread</span>
                        <div className="text-emerald-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>{opp.currentSpread.toFixed(2)}%</div>
                      </div>
                      <div>
                        <span className="text-gray-500">Expected</span>
                        <div className="text-gray-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>{opp.expectedSpread.toFixed(2)}%</div>
                      </div>
                      <div>
                        <span className="text-gray-500">Window</span>
                        <div className="text-gray-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>{opp.timeWindow}h</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-3 pt-3 border-t border-gray-800/50 flex items-center justify-between text-xs">
        <span className="text-gray-500">Statistical arbitrage detection</span>
        <span className="text-emerald-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>{opportunities?.length || 0} opportunities</span>
      </div>
      </CardContent>
    </Card>
  );
}
