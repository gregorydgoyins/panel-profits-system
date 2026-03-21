import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { BookOpen, Sparkles, Users } from 'lucide-react';
import { Link } from 'wouter';
import { WidgetInfoButton } from '../shared/WidgetInfoButton';

interface NarrativeComic {
  id: string;
  title: string;
  series: string;
  issueNumber: number;
  storyline: string;
  significance: string;
  characters: string[];
  coverUrl: string;
  hasRealCover: boolean;
  estimatedValue: number;
  era: string;
}

export function NarrativeIntelWidget() {
  const { data } = useQuery<{ success: boolean; data: NarrativeComic[] }>({
    queryKey: ['/api/narratives/spotlight?limit=4'],
    refetchInterval: 90000
  });

  const narratives = data?.data || [];

  const getSignificanceBadge = (sig: string) => {
    const s = sig?.toUpperCase() || '';
    if (s.includes('FIRST')) return { label: 'First Appearance', color: 'bg-purple-500/20 text-purple-400 border-purple-500/50' };
    if (s.includes('KEY') || s.includes('STORYLINE')) return { label: 'Key Storyline', color: 'bg-blue-500/20 text-blue-400 border-blue-500/50' };
    if (s.includes('ICONIC')) return { label: 'Iconic', color: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/50' };
    if (s.includes('BATTLE')) return { label: 'Key Battle', color: 'bg-red-500/20 text-red-400 border-red-500/50' };
    return { label: 'Notable', color: 'bg-green-500/20 text-green-400 border-green-500/50' };
  };

  return (
    <Card 
      className="h-full !bg-[#1A1F2E] overflow-hidden flex flex-col rounded-lg analytics-rimlight-hover" 
      data-testid="widget-narrative-intel"
      data-category="analytics"
    >
      <CardHeader className="pb-2 pt-3 px-4 space-y-0 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '18pt' }}>
            <WidgetInfoButton widgetId="narrative-intel" categoryColor="#A855F7" />
            <BookOpen className="w-5 h-5 text-white" />
            Narrative Intel
          </div>
          <span style={{ 
            fontSize: '12px', 
            backgroundColor: 'rgba(255, 255, 255, 0.15)', 
            color: 'rgb(255, 255, 255)', 
            border: '1px solid rgba(255, 255, 255, 0.5)', 
            padding: '4px 8px', 
            borderRadius: '4px',
            display: 'flex',
            alignItems: 'center',
            gap: '4px'
          }}>
            <Sparkles className="w-3 h-3" />Storylines
          </span>
        </div>
        <p className="text-muted-foreground text-sm mt-1" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
          Key moments in comic history
        </p>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden px-4 pb-4 pt-2">
        <div 
          className="h-full rounded-md p-2"
          style={{
            border: '2px solid rgba(236, 72, 153, 0.4)',
            transition: 'box-shadow 0.15s, border-color 0.15s'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = 'rgb(236, 72, 153)';
            e.currentTarget.style.boxShadow = '0 0 0 2px rgb(236, 72, 153)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = 'rgba(236, 72, 153, 0.4)';
            e.currentTarget.style.boxShadow = 'none';
          }}
        >
          <div className="grid grid-cols-2 grid-rows-2 gap-3 h-full overflow-hidden">
            {narratives.slice(0, 4).map((comic) => {
              const badge = getSignificanceBadge(comic.significance);
              return (
                <Link key={comic.id} href={`/narrative/${comic.id}`}>
                  <div 
                    className="relative rounded-lg overflow-hidden cursor-pointer group bg-[#252B3C] flex flex-col"
                    style={{
                      border: '2px solid rgba(196, 181, 253, 0.4)',
                      transition: 'box-shadow 0.15s, border-color 0.15s',
                      height: '100%',
                      maxHeight: '100%',
                      minHeight: 0
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = 'rgb(196, 181, 253)';
                      e.currentTarget.style.boxShadow = '0 0 0 2px rgb(196, 181, 253)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = 'rgba(196, 181, 253, 0.4)';
                      e.currentTarget.style.boxShadow = 'none';
                    }}
                  >
                    <div className="absolute inset-0 overflow-hidden">
                      {comic.hasRealCover && comic.coverUrl ? (
                        <img
                          src={comic.coverUrl}
                          alt={comic.title}
                          className="w-full h-full object-cover opacity-40 group-hover:opacity-60 transition-opacity"
                        />
                      ) : null}
                      <div className="absolute inset-0 bg-gradient-to-t from-[#1A1F2E] via-[#1A1F2E]/80 to-transparent" />
                    </div>
                    
                    <div className="relative flex-1 p-3 flex flex-col min-h-0 overflow-hidden">
                      <Badge className={`self-start text-xs mb-2 shrink-0 ${badge.color}`}>
                        {badge.label}
                      </Badge>
                      
                      <h4 className="text-white text-sm font-medium line-clamp-2 mb-1 shrink-0" style={{ fontFamily: 'Hind, sans-serif' }}>
                        {comic.title}
                      </h4>
                      
                      <p className="text-muted-foreground text-xs line-clamp-2 flex-1 min-h-0 overflow-hidden" style={{ fontFamily: 'Hind, sans-serif' }}>
                        {comic.storyline}
                      </p>
                      
                      <div className="flex items-center justify-between mt-2 pt-2 border-t border-white/10 shrink-0">
                        <div className="flex items-center gap-1 text-white">
                          <Users className="w-3 h-3" />
                          <span className="text-xs">{comic.characters?.length || 0}</span>
                        </div>
                        <span className="text-green-400 text-xs font-semibold">
                          ${comic.estimatedValue?.toFixed(2) || '0.00'}
                        </span>
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
