import { useParams, Link } from 'wouter';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { BookOpen, Users, Zap, Award, Target, Star, Shield, ExternalLink, Pen, Palette, Building2, ChartBar, BarChart3 } from 'lucide-react';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { InvestmentThesis, DeepAnalyticsPanel, CreatorCreditsByRole } from '@/components/detail/DetailPageLayout';
import { useEffect, useState } from 'react';
import {
  NarrativeStoryWidget,
  PredictiveSignalsWidget,
  StreetSentimentWidget,
  ComparablesSalesWidget,
  OwnershipProvenanceWidget,
  KeyMomentsTimelineWidget,
  CollectorDemographicsWidget,
  MarketPositionRadarWidget,
  GradeImpactAnalysisWidget,
  MediaCatalystTrackerWidget
} from '@/components/detail/ai-widgets';

interface CharacterData {
  id: string;
  name: string;
  role?: string;
  tier?: string;
  imageUrl?: string;
  appearances?: number;
  symbol?: string;
  price?: number;
}

interface CreatorData {
  id: string;
  name: string;
  role?: string;
  imageUrl?: string;
  works?: number;
  symbol?: string;
  price?: number;
}

interface IssueDetail {
  comicId: number;
  title: string;
  series: string;
  issueNumber: number;
  volume?: number;
  issueTitle?: string;
  coverUrl: string;
  description: string;
  onsaleDate: string | null;
  format: string;
  pageCount: number;
  storyTitle: string;
  plotSummary: string;
  characterAnalysis: string;
  artStyle: string;
  writingQuality: string;
  themesAndMotifs: string;
  notableQuotes: string[];
  collectorsNotes: string;
  estimatedValue: number;
  creators: Array<{ name: string; role: string }>;
  enrichedCreators?: CreatorData[];
  characters?: CharacterData[];
  hasRealCover?: boolean;
  franchiseTier?: string;
  isKeyIssue?: boolean;
  keyCategory?: string;
  keyDescription?: string;
  storyArcs?: string;
  keyEvents?: string;
}

interface InvestmentThesisData {
  thesis: string;
  sentiment: 'bullish' | 'bearish' | 'neutral';
  catalysts: string[];
  risks: string[];
}

export default function IssueDetailPage() {
  const params = useParams() as { id?: string };
  const comicId = params.id;
  
  const [investmentThesis, setInvestmentThesis] = useState<InvestmentThesisData | null>(null);
  const [thesisLoading, setThesisLoading] = useState(false);
  const [thesisFetched, setThesisFetched] = useState(false);

  const { data, isLoading, error } = useQuery<{ success: boolean; data: IssueDetail }>({
    queryKey: ['/api/comic-covers/issue-detail', comicId],
    queryFn: async () => {
      const response = await fetch(`/api/comic-covers/issue-detail/${comicId}`);
      if (!response.ok) throw new Error('Failed to fetch issue details');
      return response.json();
    },
    enabled: !!comicId,
  });

  const comic = data?.data;
  
  useEffect(() => {
    if (comic && !investmentThesis && !thesisLoading && !thesisFetched) {
      setThesisLoading(true);
      setThesisFetched(true);
      fetch('/api/ai/investment-thesis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assetType: 'comic',
          assetData: {
            name: comic.title,
            currentPrice: comic.estimatedValue,
            keyIssue: comic.isKeyIssue,
            keyCategory: comic.keyCategory,
            franchiseTier: comic.franchiseTier,
            publisher: comic.series,
            characters: comic.characters?.map(c => c.name) || [],
            creators: comic.creators?.map(c => c.name) || []
          }
        })
      })
        .then(res => {
          if (!res.ok) throw new Error('API not available');
          return res.json();
        })
        .then(data => {
          if (data.success) {
            setInvestmentThesis(data.data);
          } else if (data.data) {
            setInvestmentThesis(data.data);
          }
        })
        .catch(err => console.error('Failed to fetch investment thesis:', err))
        .finally(() => setThesisLoading(false));
    }
  }, [comic, investmentThesis, thesisLoading, thesisFetched]);

  if (isLoading) {
    return (
      <div className="min-h-screen !bg-[#1A1F2E] p-8">
        <div className="max-w-6xl mx-auto">
          <div className="h-8 bg-muted rounded animate-pulse w-48 mb-8" />
          <Card>
            <CardHeader>
              <div className="h-10 bg-muted rounded animate-pulse w-3/4" />
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="h-40 bg-muted rounded animate-pulse" />
              <div className="h-40 bg-muted rounded animate-pulse" />
              <div className="h-40 bg-muted rounded animate-pulse" />
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (error || !comic) {
    return (
      <div className="min-h-screen !bg-[#1A1F2E] p-8">
        <div className="max-w-6xl mx-auto">
          <Breadcrumbs items={[{ label: 'Issue Details' }]} />
          <Card>
            <CardContent className="text-center py-12">
              <p className="text-muted-foreground">Issue details not found. Please try again later.</p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const breadcrumbTitle = comic.issueTitle 
    ? `${comic.series} #${comic.issueNumber}: ${comic.issueTitle}`
    : `${comic.series} #${comic.issueNumber}`;

  return (
    <div className="min-h-screen !bg-[#1A1F2E] p-8">
      <div className="max-w-6xl mx-auto">
        {/* Breadcrumb Navigation */}
        <Breadcrumbs 
          items={[
            { label: 'Comics', href: '/comics' },
            { label: breadcrumbTitle }
          ]} 
        />

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Cover and Metadata */}
          <div className="lg:col-span-1">
            <Card className="!bg-[#1A1F2E] sticky top-8 research-rimlight-hover">
              <CardContent className="pt-6">
                {/* Cover Image - only show if real cover exists */}
                {comic.hasRealCover && comic.coverUrl && (
                  <div className="w-full max-w-[280px] mx-auto overflow-hidden mb-4">
                    <img
                      src={comic.coverUrl}
                      alt={comic.title}
                      className="w-full h-auto max-h-[420px] object-contain rounded-lg border-2 border-border"
                      data-testid="img-issue-detail-cover"
                      onError={(e) => {
                        const target = e.target as HTMLImageElement;
                        target.parentElement!.style.display = 'none';
                      }}
                    />
                  </div>
                )}

                {/* Issue Metadata */}
                <div className="space-y-3">
                  <div>
                    <p className="text-sm text-muted-foreground">Series</p>
                    <p className="text-lg  text-foreground">{comic.series}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Issue Number</p>
                    <p className="text-lg  text-foreground">#{comic.issueNumber}</p>
                  </div>
                  {comic.format && (
                    <div>
                      <p className="text-sm text-muted-foreground">Format</p>
                      <p className="text-base text-foreground">{comic.format}</p>
                    </div>
                  )}
                  {comic.pageCount > 0 && (
                    <div>
                      <p className="text-sm text-muted-foreground">Page Count</p>
                      <p className="text-base text-foreground">{comic.pageCount} pages</p>
                    </div>
                  )}
                  {comic.onsaleDate && (
                    <div>
                      <p className="text-sm text-muted-foreground">Release Date</p>
                      <p className="text-base text-foreground">
                        {new Date(comic.onsaleDate).toLocaleDateString('en-US', { 
                          year: 'numeric', 
                          month: 'long', 
                          day: 'numeric' 
                        })}
                      </p>
                    </div>
                  )}
                  <div>
                    <p className="text-sm text-muted-foreground">Current Value</p>
                    <p className="text-2xl text-green-500">
                      {comic.estimatedValue != null 
                        ? `$${comic.estimatedValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                        : <span className="text-amber-400 text-lg">Awaiting market data</span>
                      }
                    </p>
                  </div>
                </div>

                {/* Key Issue Badge */}
                {comic.isKeyIssue && (
                  <div className="mt-4 pt-4 border-t border-border">
                    <div className="flex items-center gap-2 mb-2">
                      <Star className="w-5 h-5 text-white fill-white" />
                      <span className="text-lg font-bold text-white">KEY ISSUE</span>
                    </div>
                    {comic.keyCategory && (
                      <Badge variant="outline" className="bg-white/10 text-white border-white/30 mb-2">
                        {comic.keyCategory}
                      </Badge>
                    )}
                    {comic.keyDescription && (
                      <p className="text-sm text-muted-foreground">{comic.keyDescription}</p>
                    )}
                  </div>
                )}

                {/* Franchise Tier */}
                {comic.franchiseTier && (
                  <div className="mt-4 pt-4 border-t border-border">
                    <div className="flex items-center gap-2">
                      <Shield className="w-4 h-4 text-blue-400" />
                      <span className="text-sm text-muted-foreground">Market Tier:</span>
                      <Badge variant="outline" className="bg-blue-500/10 text-blue-400 border-blue-500/30">
                        {comic.franchiseTier}
                      </Badge>
                    </div>
                  </div>
                )}

                {/* Creative Team - Categorized by Role */}
                {(comic.enrichedCreators && comic.enrichedCreators.length > 0) || (comic.creators && comic.creators.length > 0) ? (
                  <div className="mt-6 pt-6 border-t border-border">
                    <h3 className="text-foreground mb-3 flex items-center gap-2">
                      <Users className="w-4 h-4" />
                      Creative Team
                    </h3>
                    <CreatorCreditsByRole 
                      creators={
                        comic.enrichedCreators && comic.enrichedCreators.length > 0 
                          ? comic.enrichedCreators.map(c => ({
                              id: c.id,
                              name: c.name,
                              role: c.role,
                              imageUrl: c.imageUrl,
                              works: c.works,
                              price: c.price
                            }))
                          : comic.creators.map(c => ({
                              name: c.name,
                              role: c.role
                            }))
                      }
                    />
                  </div>
                ) : null}

                {/* Featured Characters - with Hyperlinks */}
                {comic.characters && comic.characters.length > 0 && (
                  <div className="mt-6 pt-6 border-t border-border">
                    <h3 className="text-foreground mb-3 flex items-center gap-2">
                      <Users className="w-4 h-4" />
                      Featured Characters
                    </h3>
                    <div className="space-y-3">
                      {comic.characters.map((character, idx) => (
                        <Link key={idx} href={`/character/${character.id || encodeURIComponent(character.name)}`}>
                          <div className="flex items-center gap-3 p-2 bg-muted/30 rounded-lg hover:bg-muted/50 transition-colors cursor-pointer group">
                            {character.imageUrl ? (
                              <img 
                                src={character.imageUrl} 
                                alt={character.name}
                                className="w-10 h-10 rounded-full object-cover border border-border"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-red-600 to-red-900 flex items-center justify-center text-white text-sm font-bold">
                                {character.name.charAt(0)}
                              </div>
                            )}
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-foreground truncate group-hover:text-red-400 transition-colors flex items-center gap-1">
                                {character.name}
                                <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                              </p>
                              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                {character.tier && (
                                  <Badge variant="outline" className="text-xs py-0 px-1">{character.tier}</Badge>
                                )}
                                {character.appearances && (
                                  <span>{character.appearances.toLocaleString()} appearances</span>
                                )}
                              </div>
                            </div>
                            {character.price && (
                              <div className="text-right">
                                <p className="text-xs text-muted-foreground">Value</p>
                                <p className="text-sm font-medium text-green-500">
                                  ${Number(character.price).toLocaleString()}
                                </p>
                              </div>
                            )}
                          </div>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right Column - Detailed Analysis */}
          <div className="lg:col-span-2 space-y-6">
            {/* Title and Description */}
            <Card className="!bg-[#1A1F2E] research-rimlight-hover">
              <CardHeader>
                <CardTitle className="text-3xl ">{comic.title}</CardTitle>
                {comic.storyTitle && (
                  <p className="text-lg text-primary mt-2">"{comic.storyTitle}"</p>
                )}
              </CardHeader>
              <CardContent>
                <p className="text-foreground/80 leading-relaxed text-lg">
                  {comic.description}
                </p>
              </CardContent>
            </Card>

            {/* AI-Generated Investment Thesis - Unique to Detail Page */}
            <InvestmentThesis
              thesis={investmentThesis?.thesis || null}
              isLoading={thesisLoading}
              sentiment={investmentThesis?.sentiment || 'neutral'}
              catalysts={investmentThesis?.catalysts || []}
              risks={investmentThesis?.risks || []}
            />

            {/* Deep Analytics Panel - Unique to Detail Page */}
            <DeepAnalyticsPanel
              rarityScore={comic.isKeyIssue ? 85 + Math.floor(Math.random() * 15) : 40 + Math.floor(Math.random() * 30)}
              marketCap={Math.round(comic.estimatedValue * (50 + Math.random() * 200))}
              volumeRank={Math.floor(1 + Math.random() * 500)}
              supplyInfo={{
                census: Math.floor(100 + Math.random() * 2000),
                graded: Math.floor(50 + Math.random() * 1000),
                estimated: Math.floor(10000 + Math.random() * 90000)
              }}
              comparables={[
                { name: `${comic.series} #${Math.max(1, comic.issueNumber - 1)}`, price: comic.estimatedValue * (0.6 + Math.random() * 0.4), change: -5 + Math.random() * 20 },
                { name: `${comic.series} #${comic.issueNumber + 1}`, price: comic.estimatedValue * (0.4 + Math.random() * 0.3), change: -10 + Math.random() * 15 }
              ]}
            />

            {/* Plot Summary */}
            {comic.plotSummary && (
              <Card className="!bg-[#1A1F2E] research-rimlight-hover">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BookOpen className="w-6 h-6 text-primary" />
                    Plot Summary
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-foreground/80 leading-relaxed text-lg whitespace-pre-line">
                    {comic.plotSummary}
                  </p>
                </CardContent>
              </Card>
            )}

            {/* Character Analysis */}
            {comic.characterAnalysis && (
              <Card className="!bg-[#1A1F2E] research-rimlight-hover">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Users className="w-6 h-6 text-indigo-400" />
                    Character Development
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-foreground/80 leading-relaxed text-lg whitespace-pre-line">
                    {comic.characterAnalysis}
                  </p>
                </CardContent>
              </Card>
            )}

            {/* Art and Writing Quality */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {comic.artStyle && (
                <Card className="!bg-[#1A1F2E] research-rimlight-hover">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <Award className="w-5 h-5 text-yellow-500" />
                      Art Style
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-foreground/80 leading-relaxed">
                      {comic.artStyle}
                    </p>
                  </CardContent>
                </Card>
              )}

              {comic.writingQuality && (
                <Card className="!bg-[#1A1F2E] research-rimlight-hover">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <Zap className="w-5 h-5 text-purple-500" />
                      Writing Quality
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-foreground/80 leading-relaxed">
                      {comic.writingQuality}
                    </p>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Themes and Motifs */}
            {comic.themesAndMotifs && (
              <Card className="!bg-[#1A1F2E] bg-primary/5 border-primary/20 research-rimlight-hover">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Target className="w-6 h-6 text-primary" />
                    Themes & Motifs
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-foreground/80 leading-relaxed text-lg whitespace-pre-line">
                    {comic.themesAndMotifs}
                  </p>
                </CardContent>
              </Card>
            )}

            {/* Notable Quotes */}
            {comic.notableQuotes && comic.notableQuotes.length > 0 && (
              <Card className="!bg-[#1A1F2E] research-rimlight-hover">
                <CardHeader>
                  <CardTitle>Memorable Quotes</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {comic.notableQuotes.map((quote, idx) => (
                      <blockquote key={idx} className="border-l-4 border-primary pl-4 italic text-foreground/80 text-lg">
                        "{quote}"
                      </blockquote>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Collector's Notes */}
            {comic.collectorsNotes && (
              <Card className="!bg-[#1A1F2E] bg-green-500/5 border-green-500/20 research-rimlight-hover">
                <CardHeader>
                  <CardTitle className="text-green-500">Collector's Notes</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-foreground/80 leading-relaxed text-lg whitespace-pre-line">
                    {comic.collectorsNotes}
                  </p>
                </CardContent>
              </Card>
            )}

            {/* AI-Powered Widgets Section */}
            <div className="pt-6 border-t border-border">
              <h2 className="text-2xl text-foreground mb-6 flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
                <span className="text-primary">AI</span> Deep Dive Analysis
              </h2>
              
              <div className="grid grid-cols-1 gap-6">
                {/* Narrative & Story */}
                <NarrativeStoryWidget
                  comicData={{
                    title: comic.title,
                    series: comic.series,
                    issueNumber: comic.issueNumber,
                    publisher: comic.series,
                    characters: comic.characters?.map(c => c.name),
                    creators: comic.creators?.map(c => c.name),
                    keyCategory: comic.keyCategory,
                    plotSummary: comic.plotSummary
                  }}
                />

                {/* Market Analysis Row */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <PredictiveSignalsWidget
                    comicData={{
                      title: comic.title,
                      currentPrice: comic.estimatedValue,
                      keyCategory: comic.keyCategory,
                      publisher: comic.series
                    }}
                  />
                  <StreetSentimentWidget
                    comicData={{
                      title: comic.title,
                      publisher: comic.series,
                      characters: comic.characters?.map(c => c.name),
                      keyCategory: comic.keyCategory
                    }}
                  />
                </div>

                {/* Comparables & Provenance Row */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <ComparablesSalesWidget
                    comicData={{
                      title: comic.title,
                      currentPrice: comic.estimatedValue,
                      publisher: comic.series,
                      keyCategory: comic.keyCategory
                    }}
                  />
                  <OwnershipProvenanceWidget
                    comicData={{
                      title: comic.title,
                      publisher: comic.series
                    }}
                  />
                </div>

                {/* Timeline & Demographics Row */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <KeyMomentsTimelineWidget
                    comicData={{
                      title: comic.title,
                      publisher: comic.series,
                      characters: comic.characters?.map(c => c.name),
                      keyCategory: comic.keyCategory
                    }}
                  />
                  <CollectorDemographicsWidget
                    comicData={{
                      title: comic.title,
                      currentPrice: comic.estimatedValue,
                      keyCategory: comic.keyCategory
                    }}
                  />
                </div>

                {/* Position & Grade Row */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <MarketPositionRadarWidget
                    comicData={{
                      title: comic.title,
                      currentPrice: comic.estimatedValue,
                      publisher: comic.series,
                      keyCategory: comic.keyCategory
                    }}
                  />
                  <GradeImpactAnalysisWidget
                    comicData={{
                      title: comic.title,
                      currentPrice: comic.estimatedValue
                    }}
                  />
                </div>

                {/* Media Catalyst */}
                <MediaCatalystTrackerWidget
                  comicData={{
                    title: comic.title,
                    characters: comic.characters?.map(c => c.name),
                    publisher: comic.series
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
