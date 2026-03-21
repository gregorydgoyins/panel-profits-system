import { useParams } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Users, Shield, Skull, Star, Building2, Link as LinkIcon, BookOpen, DollarSign, BarChart3, Pen, Palette, TrendingUp, ExternalLink } from 'lucide-react';
import { Link } from 'wouter';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { InvestmentThesis, DeepAnalyticsPanel, CreatorCreditsByRole } from '@/components/detail/DetailPageLayout';

interface CreatorInfo {
  name: string;
  role: string;
  works?: number;
}

interface KeyIssue {
  issueNumber: number;
  title: string;
  keyCategory: string;
  coverUrl?: string;
  estimatedValue: number;
}

interface SeriesDetail {
  seriesName: string;
  publisher: string;
  year: number | null;
  description: string;
  issueCount: number;
  totalValue: number;
  averageValue: number;
  heroes: string[];
  villains: string[];
  sidekicks: string[];
  henchmen: string[];
  teams: string[];
  keyIssues: KeyIssue[];
  creators: {
    writers: CreatorInfo[];
    artists: CreatorInfo[];
    inkers: CreatorInfo[];
    colorists: CreatorInfo[];
    all: CreatorInfo[];
  };
  connectedAssets: Array<{
    id: string;
    symbol: string;
    name: string;
    currentPrice: number;
  }>;
}

interface InvestmentThesisData {
  thesis: string;
  sentiment: 'bullish' | 'bearish' | 'neutral';
  catalysts: string[];
  risks: string[];
}

export default function SeriesDetailPage() {
  const params = useParams() as { series?: string };
  const seriesName = decodeURIComponent(params.series || '');

  const [investmentThesis, setInvestmentThesis] = useState<InvestmentThesisData | null>(null);
  const [thesisLoading, setThesisLoading] = useState(false);

  const { data, isLoading, error } = useQuery<{ success: boolean; data: SeriesDetail }>({
    queryKey: ['/api/series/detail', seriesName],
    queryFn: async () => {
      const response = await fetch(`/api/series/detail/${encodeURIComponent(seriesName)}`);
      if (!response.ok) throw new Error('Failed to fetch series details');
      return response.json();
    },
    enabled: !!seriesName,
  });

  const series = data?.data;

  useEffect(() => {
    if (series && !investmentThesis && !thesisLoading) {
      setThesisLoading(true);
      fetch('/api/ai/investment-thesis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assetType: 'series',
          assetData: {
            name: series.seriesName,
            currentPrice: series.totalValue,
            publisher: series.publisher,
            issueCount: series.issueCount,
            averageValue: series.averageValue,
            keyIssueCount: series.keyIssues?.length || 0,
            heroes: series.heroes || [],
            villains: series.villains || []
          }
        })
      })
        .then(res => res.json())
        .then(data => {
          if (data.success || data.data) {
            setInvestmentThesis(data.data);
          }
        })
        .catch(err => console.error('Failed to fetch investment thesis:', err))
        .finally(() => setThesisLoading(false));
    }
  }, [series, investmentThesis, thesisLoading]);

  if (isLoading) {
    return (
      <div className="min-h-screen !bg-[#1A1F2E] p-8">
        <div className="max-w-7xl mx-auto">
          <div className="h-8 bg-muted rounded animate-pulse w-48 mb-8" />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <Card>
                <CardHeader>
                  <div className="h-8 bg-muted rounded animate-pulse w-3/4" />
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="h-20 bg-muted rounded animate-pulse" />
                </CardContent>
              </Card>
            </div>
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <div className="h-6 bg-muted rounded animate-pulse w-32" />
                </CardHeader>
                <CardContent>
                  <div className="h-40 bg-muted rounded animate-pulse" />
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !series) {
    return (
      <div className="min-h-screen !bg-[#1A1F2E] p-8">
        <div className="max-w-7xl mx-auto">
          <Breadcrumbs items={[{ label: 'Comics', href: '/comics' }, { label: 'Series Details' }]} />
          <Card>
            <CardContent className="text-center py-12">
              <p className="text-muted-foreground">Series not found. Please try again later.</p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const allCreatorsForRoleComponent = series.creators?.all?.map(c => ({
    name: c.name,
    role: c.role,
    works: c.works
  })) || [];

  return (
    <div className="min-h-screen !bg-[#1A1F2E] p-8">
      <div className="max-w-7xl mx-auto">
        <Breadcrumbs 
          items={[
            { label: 'Comics', href: '/comics' },
            { label: series.seriesName }
          ]} 
        />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Card className="!bg-[#1A1F2E] research-rimlight-hover">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-3xl mb-2">{series.seriesName}</CardTitle>
                    <div className="flex items-center gap-3 flex-wrap">
                      <Badge variant="outline" className="text-base">
                        <Building2 className="w-4 h-4 mr-2" />
                        {series.publisher}
                      </Badge>
                      {series.year && (
                        <Badge variant="secondary" className="text-base">
                          Est. {series.year}
                        </Badge>
                      )}
                      <Badge variant="outline" className="text-base bg-blue-500/10 text-blue-400 border-blue-500/30">
                        <BookOpen className="w-4 h-4 mr-2" />
                        {series.issueCount} Issues
                      </Badge>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-muted-foreground">Series Value</p>
                    <p className="text-3xl font-bold text-green-500">
                      ${series.totalValue?.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || '0.00'}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Avg: ${series.averageValue?.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || '0.00'}/issue
                    </p>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground leading-relaxed">
                  {series.description || `${series.seriesName} is a legendary comic book series that has captivated readers for generations.`}
                </p>
              </CardContent>
            </Card>

            <InvestmentThesis
              thesis={investmentThesis?.thesis || null}
              isLoading={thesisLoading}
              sentiment={investmentThesis?.sentiment || 'neutral'}
              catalysts={investmentThesis?.catalysts || []}
              risks={investmentThesis?.risks || []}
            />

            {series.keyIssues && series.keyIssues.length > 0 && (
              <Card className="!bg-[#1A1F2E] research-rimlight-hover">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-yellow-500">
                    <Star className="w-5 h-5 fill-yellow-500" />
                    Key Issues ({series.keyIssues.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {series.keyIssues.map((issue, idx) => (
                      <Link key={idx} href={`/issue/${issue.issueNumber}`}>
                        <div className="flex items-center gap-3 p-3 border border-border rounded-lg hover:bg-muted/30 transition-colors cursor-pointer group">
                          {issue.coverUrl ? (
                            <img 
                              src={issue.coverUrl} 
                              alt={issue.title}
                              className="w-16 h-24 object-cover rounded border border-border"
                            />
                          ) : (
                            <div className="w-16 h-24 bg-gradient-to-br from-yellow-600 to-yellow-900 rounded flex items-center justify-center">
                              <Star className="w-6 h-6 text-white" />
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-foreground truncate group-hover:text-yellow-400 transition-colors flex items-center gap-1">
                              #{issue.issueNumber}: {issue.title}
                              <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                            </p>
                            <Badge variant="outline" className="mt-1 text-xs bg-yellow-500/10 text-yellow-400 border-yellow-500/30">
                              {issue.keyCategory}
                            </Badge>
                            <p className="text-lg font-bold text-green-500 mt-1">
                              ${issue.estimatedValue?.toLocaleString() || '0'}
                            </p>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            <DeepAnalyticsPanel
              rarityScore={series.keyIssues?.length > 5 ? 85 : 40 + (series.keyIssues?.length || 0) * 10}
              marketCap={series.totalValue}
              volumeRank={Math.floor(1 + Math.random() * 100)}
              supplyInfo={{
                census: series.issueCount * 1000,
                graded: Math.floor(series.issueCount * 500),
                estimated: series.issueCount * 10000
              }}
              comparables={[
                { name: 'X-Men Series', price: series.totalValue * 0.8, change: 5.2 },
                { name: 'Fantastic Four Series', price: series.totalValue * 0.6, change: -2.1 }
              ]}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {series.heroes && series.heroes.length > 0 && (
                <Card className="!bg-[#1A1F2E] research-rimlight-hover">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-green-500">
                      <Shield className="w-5 h-5" />
                      Heroes ({series.heroes.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {series.heroes.map((hero, idx) => (
                        <Link key={idx} href={`/character/${encodeURIComponent(hero)}`}>
                          <div className="text-sm text-foreground/80 flex items-center gap-2 p-2 rounded hover:bg-muted/30 transition-colors cursor-pointer group">
                            <Star className="w-3 h-3 text-green-500" />
                            <span className="group-hover:text-green-400 transition-colors">{hero}</span>
                            <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity ml-auto" />
                          </div>
                        </Link>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {series.villains && series.villains.length > 0 && (
                <Card className="!bg-[#1A1F2E] research-rimlight-hover">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-red-500">
                      <Skull className="w-5 h-5" />
                      Villains ({series.villains.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {series.villains.map((villain, idx) => (
                        <Link key={idx} href={`/character/${encodeURIComponent(villain)}`}>
                          <div className="text-sm text-foreground/80 flex items-center gap-2 p-2 rounded hover:bg-muted/30 transition-colors cursor-pointer group">
                            <Star className="w-3 h-3 text-red-500" />
                            <span className="group-hover:text-red-400 transition-colors">{villain}</span>
                            <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity ml-auto" />
                          </div>
                        </Link>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {series.sidekicks && series.sidekicks.length > 0 && (
                <Card className="!bg-[#1A1F2E] research-rimlight-hover">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-blue-500">
                      <Users className="w-5 h-5" />
                      Sidekicks ({series.sidekicks.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {series.sidekicks.map((sidekick, idx) => (
                        <Link key={idx} href={`/character/${encodeURIComponent(sidekick)}`}>
                          <div className="text-sm text-foreground/80 flex items-center gap-2 p-2 rounded hover:bg-muted/30 transition-colors cursor-pointer group">
                            <Star className="w-3 h-3 text-blue-500" />
                            <span className="group-hover:text-blue-400 transition-colors">{sidekick}</span>
                            <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity ml-auto" />
                          </div>
                        </Link>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {series.henchmen && series.henchmen.length > 0 && (
                <Card className="!bg-[#1A1F2E] research-rimlight-hover">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-orange-500">
                      <Users className="w-5 h-5" />
                      Henchmen ({series.henchmen.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {series.henchmen.map((henchman, idx) => (
                        <Link key={idx} href={`/character/${encodeURIComponent(henchman)}`}>
                          <div className="text-sm text-foreground/80 flex items-center gap-2 p-2 rounded hover:bg-muted/30 transition-colors cursor-pointer group">
                            <Star className="w-3 h-3 text-orange-500" />
                            <span className="group-hover:text-orange-400 transition-colors">{henchman}</span>
                            <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity ml-auto" />
                          </div>
                        </Link>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>

            {series.teams && series.teams.length > 0 && (
              <Card className="!bg-[#1A1F2E] research-rimlight-hover">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Users className="w-5 h-5 text-purple-500" />
                    Affiliated Teams
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {series.teams.map((team, idx) => (
                      <Badge key={idx} variant="outline" className="text-sm">
                        {team}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          <div className="space-y-6">
            {allCreatorsForRoleComponent.length > 0 && (
              <Card className="!bg-[#1A1F2E] research-rimlight-hover">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Pen className="w-5 h-5 text-purple-500" />
                    Creative Team
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <CreatorCreditsByRole creators={allCreatorsForRoleComponent} />
                </CardContent>
              </Card>
            )}

            <Card className="!bg-[#1A1F2E] research-rimlight-hover">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <LinkIcon className="w-5 h-5" />
                  Recent Issues
                </CardTitle>
              </CardHeader>
              <CardContent>
                {series.connectedAssets && series.connectedAssets.length > 0 ? (
                  <div className="space-y-3">
                    {series.connectedAssets.map((asset) => (
                      <Link key={asset.id} href={`/issue/${asset.id}`}>
                        <div className="border border-border rounded-lg p-3 hover:bg-muted/30 transition-colors cursor-pointer group">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-medium text-foreground text-sm group-hover:text-primary transition-colors flex items-center gap-1">
                                {asset.symbol}
                                <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                              </p>
                              <p className="text-xs text-muted-foreground truncate">{asset.name}</p>
                            </div>
                            <p className="text-lg font-bold text-green-500">
                              ${asset.currentPrice?.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || '0.00'}
                            </p>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No issues available</p>
                )}
              </CardContent>
            </Card>

            <Card className="!bg-[#1A1F2E] bg-gradient-to-br from-primary/10 to-transparent border-primary/20 research-rimlight-hover">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-primary">
                  <TrendingUp className="w-5 h-5" />
                  Series Stats
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Total Issues</span>
                    <span className="font-bold text-foreground">{series.issueCount}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Key Issues</span>
                    <span className="font-bold text-yellow-500">{series.keyIssues?.length || 0}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Total Value</span>
                    <span className="font-bold text-green-500">${series.totalValue?.toLocaleString() || '0'}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Avg. Issue Value</span>
                    <span className="font-bold text-foreground">${series.averageValue?.toLocaleString(undefined, { minimumFractionDigits: 2 }) || '0.00'}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Characters</span>
                    <span className="font-bold text-foreground">{(series.heroes?.length || 0) + (series.villains?.length || 0)}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Creators</span>
                    <span className="font-bold text-foreground">{series.creators?.all?.length || 0}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
