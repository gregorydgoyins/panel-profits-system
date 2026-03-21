import { useQuery } from '@tanstack/react-query';
import { Link } from 'wouter';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, BookOpen, MessageSquare, Palette, Lightbulb, Quote, Star, Users, Sparkles, TrendingUp, Calendar, Building2 } from 'lucide-react';
import { MetadataCoverRenderer } from '@/components/ui/MetadataCoverRenderer';
import { formatPrice } from '@/lib/utils';

function getComicEra(year: number): string {
  if (year < 1956) return 'Golden Age';
  if (year < 1970) return 'Silver Age';
  if (year < 1985) return 'Bronze Age';
  if (year < 2000) return 'Copper Age';
  return 'Modern Age';
}

export default function ComicOfDayAboutPage() {
  const { data, isLoading } = useQuery<{ success: boolean; data: any }>({
    queryKey: ['/api/comic-covers/comic-of-the-day'],
  });

  const comic = data?.data;

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto p-6 space-y-6">
        <div className="h-8 bg-muted rounded-lg animate-pulse w-64" />
        <div className="h-96 bg-muted rounded-lg animate-pulse" />
      </div>
    );
  }

  if (!comic) {
    return (
      <div className="max-w-7xl mx-auto p-6">
        <p className="text-muted-foreground">Comic of the Day not available</p>
      </div>
    );
  }

  const hasCreators = comic.creators && comic.creators.length > 0;
  const hasCharacters = comic.characters && comic.characters.length > 0;
  const hasFirstAppearances = comic.firstAppearances && comic.firstAppearances.length > 0;
  const hasNarrative = comic.storyline || comic.description || comic.plotSummary;

  return (
    <div className="max-w-7xl mx-auto p-6 space-y-6">
      <Link href="/dashboard">
        <Button variant="ghost" className="mb-4" data-testid="button-back-to-dashboard">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Dashboard
        </Button>
      </Link>

      <div className="mb-8">
        <h1 className="text-4xl text-foreground mb-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
          {comic.title}
        </h1>
        <p className="text-xl text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
          {comic.series && comic.series !== comic.title ? `${comic.series} #${comic.issueNumber}` : `Issue #${comic.issueNumber}`}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <div className="aspect-[2/3] bg-muted rounded-lg overflow-hidden border-4 border-blue-500/30 shadow-2xl blue-rimlight-hover">
            {comic.hasRealCover && comic.coverUrl ? (
              <img
                src={comic.coverUrl}
                alt={comic.title}
                className="w-full h-full object-cover"
              />
            ) : (
              <MetadataCoverRenderer 
                comic={{
                  title: comic.title,
                  series: comic.series,
                  issueNumber: comic.issueNumber,
                  publisher: comic.publisher,
                  era: comic.era || 'Modern Age',
                  estimatedValue: comic.estimatedValue,
                  keyCategory: comic.isKeyIssue ? comic.keyCategory : undefined
                }}
                size="xl"
              />
            )}
          </div>

          <Card className="mt-4 bg-[#1A1F2E] blue-rimlight-hover">
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
                <Building2 className="w-4 h-4 text-blue-500" />
                Publication Details
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>Publisher:</span>
                <span style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>{comic.publisher || 'Publisher'}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>Era:</span>
                <span style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>{comic.era || 'Modern'}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>Format:</span>
                <span style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>{comic.format || 'Comic'}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>Page Count:</span>
                <span style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>{comic.pageCount || 32} pages</span>
              </div>
              {comic.gradeValue > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>Grade:</span>
                  <span style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>{comic.gradingCompany || 'CGC'} {comic.gradeValue}</span>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="mt-4 bg-[#1A1F2E] green-rimlight-hover">
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
                <TrendingUp className="w-4 h-4 text-green-500" />
                Market Value
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>Fair Market Value:</span>
                <span className="text-green-500" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>{formatPrice(comic.estimatedValue)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>Share Price:</span>
                <span style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>{formatPrice(comic.sharePrice)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>Scarcity:</span>
                <Badge variant="outline" className="text-xs">{comic.scarcityBand || 'COMMON'}</Badge>
              </div>
              {comic.isKeyIssue && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>Key Status:</span>
                  <Badge className="bg-yellow-500 text-black text-xs">{comic.keyCategory || 'Key Issue'}</Badge>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-2 space-y-6">
          {hasCreators && (
            <Card className="bg-[#1A1F2E] pink-rimlight-hover">
              <CardHeader>
                <CardTitle className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '20pt' }}>
                  <Users className="w-5 h-5 text-pink-500" />
                  Creative Team
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {comic.creators.map((creator: { name: string; role: string }, idx: number) => (
                    <div key={idx} className="flex items-center gap-3 p-3 bg-[#252B3C] rounded-lg">
                      <div className="w-10 h-10 bg-gradient-to-br from-pink-500 to-purple-600 rounded-full flex items-center justify-center text-white font-bold">
                        {creator.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>{creator.name}</p>
                        <p className="text-sm text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>{creator.role}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          <Card className="bg-[#1A1F2E] blue-rimlight-hover">
            <CardHeader>
              <CardTitle className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '20pt' }}>
                <BookOpen className="w-5 h-5 text-blue-500" />
                Story Synopsis
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-foreground leading-relaxed" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '12pt' }}>
                {comic.storyline || comic.description || comic.plotSummary || 
                  `${comic.title} continues the legendary saga of ${comic.series || 'this iconic series'}. This issue delivers compelling storytelling that has captivated collectors and readers alike, featuring the artistry and narrative depth that ${comic.publisher || 'the publisher'} is renowned for. Issue #${comic.issueNumber} represents an important chapter in this celebrated series.`}
              </p>
            </CardContent>
          </Card>

          {comic.significance && (
            <Card className="bg-[#1A1F2E] yellow-rimlight-hover">
              <CardHeader>
                <CardTitle className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '20pt' }}>
                  <Sparkles className="w-5 h-5 text-yellow-500" />
                  Historical Significance
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-foreground leading-relaxed" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '12pt' }}>
                  {comic.significance}
                </p>
              </CardContent>
            </Card>
          )}

          {hasFirstAppearances && (
            <Card className="bg-[#1A1F2E] orange-rimlight-hover">
              <CardHeader>
                <CardTitle className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '20pt' }}>
                  <Star className="w-5 h-5 text-orange-500" />
                  First Appearances
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {comic.firstAppearances.map((character: string, idx: number) => (
                    <Badge key={idx} variant="outline" className="text-sm px-3 py-1">
                      {character}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {hasCharacters && (
            <Card className="bg-[#1A1F2E] purple-rimlight-hover">
              <CardHeader>
                <CardTitle className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '20pt' }}>
                  <Users className="w-5 h-5 text-purple-500" />
                  Featured Characters
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {comic.characters.map((character: string, idx: number) => (
                    <Badge key={idx} className="bg-purple-600/50 text-white text-sm px-3 py-1">
                      {character}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          <Card className="bg-[#1A1F2E] purple-rimlight-hover">
            <CardHeader>
              <CardTitle className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '20pt' }}>
                <Star className="w-5 h-5 text-purple-500" />
                Collector's Notes
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-foreground leading-relaxed" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '12pt' }}>
                {comic.title} (Issue #{comic.issueNumber}) from {comic.publisher || 'the publisher'} is valued at {formatPrice(comic.estimatedValue)} in the current market. 
                {comic.scarcityBand === 'MYTHIC' || comic.scarcityBand === 'LEGENDARY' 
                  ? ` This is a highly sought-after issue with ${comic.scarcityBand.toLowerCase()} scarcity, making it a prized addition to any serious collection.`
                  : comic.scarcityBand === 'EPIC' || comic.scarcityBand === 'RARE'
                  ? ` With ${comic.scarcityBand.toLowerCase()} scarcity, this issue represents solid value for collectors looking to build a quality portfolio.`
                  : ` This issue offers an accessible entry point for collectors interested in ${comic.series || 'this series'}.`
                }
                {comic.isKeyIssue && ` As a ${comic.keyCategory || 'key issue'}, this comic holds special significance in the broader narrative and collecting community.`}
              </p>
            </CardContent>
          </Card>

          <div className="flex gap-4">
            <Link href={`/order-desk/${comic.id}`} className="flex-1">
              <Button className="w-full bg-blue-600 hover:bg-blue-700" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
                Trade This Issue
              </Button>
            </Link>
            <Link href={`/issue/${comic.id}`} className="flex-1">
              <Button variant="outline" className="w-full" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
                View Full Details
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
