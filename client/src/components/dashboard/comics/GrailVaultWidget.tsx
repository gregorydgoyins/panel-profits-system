import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Crown, Gem, TrendingUp, Lock } from 'lucide-react';
import { Link } from 'wouter';
import { calculatePriceChange } from '@/lib/pricing';
import { WidgetInfoButton } from '../shared/WidgetInfoButton';

interface GrailComic {
  id: string;
  title: string;
  series: string;
  issueNumber: number;
  coverUrl: string | null;
  estimatedValue: number;
  isKeyIssue: boolean;
  hasRealCover: boolean;
  publisher?: string;
  era?: string;
}

export function GrailVaultWidget() {
  const { data } = useQuery<{ data: GrailComic[] }>({
    queryKey: ['/api/comic-covers/random?limit=5'],
    refetchInterval: 120000
  });

  const grails = (data?.data || [])
    .sort((a, b) => b.estimatedValue - a.estimatedValue)
    .slice(0, 5);

  const topGrail = grails[0];
  const otherGrails = grails.slice(1);

  return (
    <Card 
      className="h-full !bg-gradient-to-br from-[#1A1F2E] via-[#1E2338] to-[#252B3C] overflow-hidden flex flex-col rounded-lg trading-rimlight-hover" 
      data-testid="widget-grail-vault"
      data-category="trading"
    >
      <CardHeader className="pb-2 pt-3 px-4 space-y-0 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '18pt' }}>
            <WidgetInfoButton widgetId="grail-vault" categoryColor="#F97316" />
            <Crown className="w-5 h-5 text-indigo-400" />
            Grail Vault
          </div>
          <span style={{ 
            fontSize: '12px', 
            backgroundColor: 'rgba(99, 102, 241, 0.2)', 
            color: 'rgb(129, 140, 248)', 
            border: '1px solid rgba(99, 102, 241, 0.5)', 
            padding: '4px 8px', 
            borderRadius: '4px',
            display: 'flex',
            alignItems: 'center',
            gap: '4px'
          }}>
            <Lock className="w-3 h-3" />Premium
          </span>
        </div>
        <p className="text-muted-foreground text-sm mt-1" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
          Ultra-rare collectibles
        </p>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden px-4 pb-4 pt-2">
        <div 
          className="h-full flex gap-3 rounded-md p-2"
          style={{
            border: '2px solid rgba(245, 158, 11, 0.4)',
            transition: 'box-shadow 0.15s, border-color 0.15s'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = 'rgb(245, 158, 11)';
            e.currentTarget.style.boxShadow = '0 0 0 2px rgb(245, 158, 11)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = 'rgba(245, 158, 11, 0.4)';
            e.currentTarget.style.boxShadow = 'none';
          }}
        >
          {topGrail && (
            <Link href={`/issue/${topGrail.id}`} className="flex-1">
              <div 
                className="relative h-full rounded-lg overflow-hidden cursor-pointer group"
                style={{
                  border: '2px solid rgba(56, 189, 248, 0.4)',
                  transition: 'box-shadow 0.15s, border-color 0.15s'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = 'rgb(56, 189, 248)';
                  e.currentTarget.style.boxShadow = '0 0 0 2px rgb(56, 189, 248)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = 'rgba(56, 189, 248, 0.4)';
                  e.currentTarget.style.boxShadow = 'none';
                }}
              >
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-transparent z-10" />
                {topGrail.hasRealCover && topGrail.coverUrl ? (
                  <img
                    src={topGrail.coverUrl}
                    alt={topGrail.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-indigo-900/30 to-indigo-800/30 flex items-center justify-center">
                    <Gem className="w-16 h-16 text-indigo-500/50" />
                  </div>
                )}
                <div className="absolute top-3 left-3 z-20">
                  <span style={{ 
                    backgroundColor: 'rgb(99, 102, 241)', 
                    color: 'white', 
                    padding: '4px 8px', 
                    borderRadius: '4px', 
                    fontSize: '12px', 
                    fontWeight: 'bold',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}>
                    <Crown className="w-3 h-3" />#1 GRAIL
                  </span>
                </div>
                <div className="absolute bottom-0 left-0 right-0 p-4 z-20">
                  <p className="text-white text-lg font-semibold line-clamp-2" style={{ fontFamily: 'Hind, sans-serif' }}>
                    {topGrail.title}
                  </p>
                  <div className="flex items-center gap-2 mt-2">
                    <span className="text-sky-400 text-2xl font-bold" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                      {topGrail.estimatedValue ? `$${topGrail.estimatedValue.toFixed(2)}` : 'Rare Find'}
                    </span>
                    <div className="flex items-center text-green-400 text-sm">
                      <TrendingUp className="w-4 h-4 mr-1" />
                      +{calculatePriceChange({ id: topGrail.id, estimatedValue: topGrail.estimatedValue, isKeyIssue: topGrail.isKeyIssue, era: topGrail.era, publisher: topGrail.publisher }).toFixed(1)}%
                    </div>
                  </div>
                </div>
              </div>
            </Link>
          )}
          
          <div className="w-32 flex flex-col gap-2">
            {otherGrails.map((comic, idx) => (
              <Link key={comic.id} href={`/issue/${comic.id}`} className="flex-1">
                <div 
                  className="relative h-full rounded-lg overflow-hidden cursor-pointer group bg-black/50"
                  style={{
                    border: '2px solid rgba(56, 189, 248, 0.4)',
                    transition: 'box-shadow 0.15s, border-color 0.15s'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = 'rgb(56, 189, 248)';
                    e.currentTarget.style.boxShadow = '0 0 0 2px rgb(56, 189, 248)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = 'rgba(56, 189, 248, 0.4)';
                    e.currentTarget.style.boxShadow = 'none';
                  }}
                >
                  <div className="absolute top-1 left-1 z-10 bg-indigo-600/90 text-white text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center">
                    {idx + 2}
                  </div>
                  {comic.hasRealCover && comic.coverUrl ? (
                    <img
                      src={comic.coverUrl}
                      alt={comic.title}
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-indigo-900/20 to-indigo-800/20 flex items-center justify-center">
                      <Gem className="w-6 h-6 text-indigo-500/30" />
                    </div>
                  )}
                  <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/90 to-transparent p-1.5">
                    <p className="text-sky-400 text-xs font-semibold">
                      {comic.estimatedValue ? `$${comic.estimatedValue.toFixed(2)}` : 'Rare'}
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
