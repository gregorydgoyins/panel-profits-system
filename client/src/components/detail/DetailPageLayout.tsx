import { ReactNode } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
  TrendingUp, TrendingDown, AlertTriangle, Lightbulb, 
  ChartBar, Target, BarChart3, Activity
} from 'lucide-react';

interface DetailPageLayoutProps {
  children: ReactNode;
  sidebar?: ReactNode;
  analytics?: ReactNode;
}

export function DetailPageLayout({ children, sidebar, analytics }: DetailPageLayoutProps) {
  return (
    <div className="min-h-screen !bg-[#1A1F2E] p-8">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {sidebar && (
            <div className="lg:col-span-3">
              {sidebar}
            </div>
          )}
          <div className={sidebar ? "lg:col-span-6" : "lg:col-span-9"}>
            {children}
          </div>
          {analytics && (
            <div className="lg:col-span-3">
              {analytics}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface CreatorCreditsByRoleProps {
  creators: Array<{
    id?: string;
    name: string;
    role?: string;
    imageUrl?: string;
    works?: number;
    price?: number;
  }>;
}

export function CreatorCreditsByRole({ creators }: CreatorCreditsByRoleProps) {
  const roleCategories: Record<string, typeof creators> = {
    'Writers': [],
    'Pencilers': [],
    'Inkers': [],
    'Colorists': [],
    'Letterers': [],
    'Cover Artists': [],
    'Editors': [],
    'Other': []
  };

  creators.forEach(creator => {
    const role = (creator.role || '').toLowerCase();
    if (role.includes('writer') || role.includes('script') || role.includes('story')) {
      roleCategories['Writers'].push(creator);
    } else if (role.includes('pencil') || role.includes('penciller')) {
      roleCategories['Pencilers'].push(creator);
    } else if (role.includes('ink')) {
      roleCategories['Inkers'].push(creator);
    } else if (role.includes('color') || role.includes('colour')) {
      roleCategories['Colorists'].push(creator);
    } else if (role.includes('letter')) {
      roleCategories['Letterers'].push(creator);
    } else if (role.includes('cover')) {
      roleCategories['Cover Artists'].push(creator);
    } else if (role.includes('edit')) {
      roleCategories['Editors'].push(creator);
    } else {
      roleCategories['Other'].push(creator);
    }
  });

  const nonEmptyCategories = Object.entries(roleCategories)
    .filter(([_, creators]) => creators.length > 0);

  if (nonEmptyCategories.length === 0) return null;

  return (
    <div className="space-y-4">
      {nonEmptyCategories.map(([category, categoryCreators]) => (
        <div key={category}>
          <h4 className="text-xs uppercase tracking-wider text-muted-foreground mb-2">
            {category}
          </h4>
          <div className="space-y-2">
            {categoryCreators.map((creator, idx) => (
              <div 
                key={idx}
                className="flex items-center gap-2 p-2 rounded-lg bg-muted/20 hover:bg-muted/30 transition-colors"
              >
                {creator.imageUrl ? (
                  <img 
                    src={creator.imageUrl} 
                    alt={creator.name}
                    className="w-8 h-8 rounded-full object-cover border border-border"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-600 to-purple-900 flex items-center justify-center text-white text-xs font-bold">
                    {creator.name.charAt(0)}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">
                    {creator.name}
                  </p>
                  {creator.works && (
                    <p className="text-xs text-muted-foreground">
                      {creator.works.toLocaleString()} works
                    </p>
                  )}
                </div>
                {creator.price && (
                  <span className="text-xs text-green-500">
                    ${Number(creator.price).toLocaleString()}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

interface InvestmentThesisProps {
  thesis: string | null;
  isLoading?: boolean;
  sentiment?: 'bullish' | 'bearish' | 'neutral';
  catalysts?: string[];
  risks?: string[];
}

export function InvestmentThesis({ 
  thesis, 
  isLoading, 
  sentiment = 'neutral',
  catalysts = [],
  risks = []
}: InvestmentThesisProps) {
  const sentimentConfig = {
    bullish: { 
      icon: TrendingUp, 
      color: 'text-green-500', 
      bg: 'bg-green-500/10',
      border: 'border-green-500/30',
      label: 'Bullish Outlook'
    },
    bearish: { 
      icon: TrendingDown, 
      color: 'text-red-500', 
      bg: 'bg-red-500/10',
      border: 'border-red-500/30',
      label: 'Bearish Outlook'
    },
    neutral: { 
      icon: Activity, 
      color: 'text-yellow-500', 
      bg: 'bg-yellow-500/10',
      border: 'border-yellow-500/30',
      label: 'Neutral Outlook'
    }
  };

  const config = sentimentConfig[sentiment];
  const SentimentIcon = config.icon;

  return (
    <Card className={`!bg-[#1A1F2E] ${config.bg} ${config.border} research-rimlight-hover`}>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Lightbulb className="w-5 h-5 text-yellow-400" />
          Why to Watch
          <Badge variant="outline" className={`ml-auto ${config.color} ${config.border}`}>
            <SentimentIcon className="w-3 h-3 mr-1" />
            {config.label}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <div className="space-y-2">
            <div className="h-4 bg-muted rounded animate-pulse w-full" />
            <div className="h-4 bg-muted rounded animate-pulse w-5/6" />
            <div className="h-4 bg-muted rounded animate-pulse w-4/6" />
          </div>
        ) : thesis ? (
          <>
            <p className="text-foreground/80 leading-relaxed">
              {thesis}
            </p>
            
            {catalysts.length > 0 && (
              <div className="pt-3 border-t border-border/50">
                <h4 className="text-xs uppercase tracking-wider text-green-400 mb-2 flex items-center gap-1">
                  <TrendingUp className="w-3 h-3" />
                  Key Catalysts
                </h4>
                <ul className="space-y-1">
                  {catalysts.map((catalyst, idx) => (
                    <li key={idx} className="text-sm text-foreground/70 flex items-start gap-2">
                      <span className="text-green-500 mt-1">•</span>
                      {catalyst}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            
            {risks.length > 0 && (
              <div className="pt-3 border-t border-border/50">
                <h4 className="text-xs uppercase tracking-wider text-red-400 mb-2 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  Risk Factors
                </h4>
                <ul className="space-y-1">
                  {risks.map((risk, idx) => (
                    <li key={idx} className="text-sm text-foreground/70 flex items-start gap-2">
                      <span className="text-red-500 mt-1">•</span>
                      {risk}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        ) : (
          <p className="text-muted-foreground italic">
            Investment thesis not available for this asset.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

interface DeepAnalyticsPanelProps {
  priceHistory?: Array<{ date: string; price: number }>;
  rarityScore?: number;
  marketCap?: number;
  volumeRank?: number;
  supplyInfo?: {
    census?: number;
    graded?: number;
    estimated?: number;
  };
  comparables?: Array<{
    name: string;
    price: number;
    change: number;
  }>;
}

export function DeepAnalyticsPanel({
  priceHistory = [],
  rarityScore,
  marketCap,
  volumeRank,
  supplyInfo,
  comparables = []
}: DeepAnalyticsPanelProps) {
  return (
    <div className="space-y-4">
      <Card className="!bg-[#1A1F2E] research-rimlight-hover">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <ChartBar className="w-4 h-4 text-blue-400" />
            Market Analytics
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {rarityScore !== undefined && (
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-muted-foreground">Rarity Score</span>
                <span className="text-foreground font-medium">{rarityScore}/100</span>
              </div>
              <div className="h-2 bg-muted rounded-full overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-blue-500 to-purple-500 rounded-full transition-all"
                  style={{ width: `${rarityScore}%` }}
                />
              </div>
            </div>
          )}
          
          {marketCap !== undefined && (
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Market Cap</span>
              <span className="text-foreground font-medium">
                ${marketCap.toLocaleString()}
              </span>
            </div>
          )}
          
          {volumeRank !== undefined && (
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Volume Rank</span>
              <span className="text-foreground font-medium">
                #{volumeRank}
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      {supplyInfo && (
        <Card className="!bg-[#1A1F2E] research-rimlight-hover">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Target className="w-4 h-4 text-orange-400" />
              Supply Analysis
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {supplyInfo.census !== undefined && (
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">CGC Census</span>
                <span className="text-foreground">{supplyInfo.census.toLocaleString()}</span>
              </div>
            )}
            {supplyInfo.graded !== undefined && (
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Total Graded</span>
                <span className="text-foreground">{supplyInfo.graded.toLocaleString()}</span>
              </div>
            )}
            {supplyInfo.estimated !== undefined && (
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Est. Print Run</span>
                <span className="text-foreground">{supplyInfo.estimated.toLocaleString()}</span>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {comparables.length > 0 && (
        <Card className="!bg-[#1A1F2E] research-rimlight-hover">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-green-400" />
              Comparable Sales
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {comparables.map((comp, idx) => (
                <div key={idx} className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground truncate max-w-[120px]">
                    {comp.name}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-foreground">${comp.price.toLocaleString()}</span>
                    <span className={comp.change >= 0 ? 'text-green-500' : 'text-red-500'}>
                      {comp.change >= 0 ? '+' : ''}{comp.change.toFixed(1)}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default DetailPageLayout;
