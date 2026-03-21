import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Star, Sparkles, DollarSign, ShieldCheck } from 'lucide-react';
import { Link } from 'wouter';
import { formatPrice } from '@/lib/utils';
import { WidgetInfoButton } from '../shared/WidgetInfoButton';

interface FirstAppearance {
  id: string;
  title: string;
  series: string;
  issueNumber: number;
  characterDebut: string;
  significance: string;
  coverUrl: string;
  hasRealCover: boolean;
  estimatedValue: number;
  publisher: string;
  dataSource?: string;
}

export function FirstAppearanceBeaconWidget() {
  const { data } = useQuery<{ success: boolean; data: FirstAppearance[] }>({
    queryKey: ['/api/first-appearances?limit=12'],
    refetchInterval: 120000
  });

  const debuts = data?.data || [];

  return (
    <Card 
      className="h-full !bg-gradient-to-br from-[#1A1F2E] via-[#1E2338] to-[#252B3C] overflow-hidden flex flex-col rounded-lg research-rimlight-hover" 
      data-testid="widget-first-appearance"
      data-category="research"
    >
      <CardHeader className="pb-2 pt-3 px-4 space-y-0 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '18pt' }}>
            <WidgetInfoButton widgetId="first-appearance-beacon" categoryColor="#A855F7" />
            <Star className="w-5 h-5 text-fuchsia-400 fill-fuchsia-400" />
            First Appearances
          </div>
          <span style={{ 
            fontSize: '12px', 
            backgroundColor: 'rgba(217, 70, 239, 0.2)', 
            color: 'rgb(232, 121, 249)', 
            border: '1px solid rgba(217, 70, 239, 0.5)', 
            padding: '4px 8px', 
            borderRadius: '4px',
            display: 'flex',
            alignItems: 'center',
            gap: '4px'
          }}>
            <Sparkles className="w-3 h-3" />
            {debuts.length} Debuts
          </span>
        </div>
        <div className="flex items-center justify-between mt-1">
          <p className="text-muted-foreground text-sm" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
            Where legends were born
          </p>
          <div className="flex items-center gap-1 text-[10px] text-emerald-400/80" title="Data verified from comic databases">
            <ShieldCheck className="w-3 h-3" />
            <span style={{ fontFamily: 'Hind, sans-serif' }}>Supabase Verified</span>
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden px-4 pb-4 pt-2">
        <div 
          className="h-full rounded-md p-2 overflow-hidden"
          style={{
            border: '2px solid rgba(45, 212, 191, 0.4)',
            transition: 'box-shadow 0.15s, border-color 0.15s'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = 'rgb(45, 212, 191)';
            e.currentTarget.style.boxShadow = '0 0 0 2px rgb(45, 212, 191)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = 'rgba(45, 212, 191, 0.4)';
            e.currentTarget.style.boxShadow = 'none';
          }}
        >
          <div className="flex gap-3 h-full overflow-hidden">
            <div className="flex-1 grid grid-cols-2 gap-2 overflow-hidden">
              {debuts.slice(0, 4).map((debut) => (
                <Link key={debut.id} href={`/issue/${debut.id}`}>
                  <div 
                    className="relative h-full rounded-lg overflow-hidden cursor-pointer group bg-black"
                    style={{
                      border: '2px solid rgba(167, 139, 250, 0.4)',
                      transition: 'box-shadow 0.15s, border-color 0.15s',
                      maxHeight: '100%'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = 'rgb(167, 139, 250)';
                      e.currentTarget.style.boxShadow = '0 0 0 2px rgb(167, 139, 250)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = 'rgba(167, 139, 250, 0.4)';
                      e.currentTarget.style.boxShadow = 'none';
                    }}
                  >
                    <div className="aspect-[2/3] relative overflow-hidden">
                      {debut.hasRealCover && debut.coverUrl ? (
                        <img
                          src={debut.coverUrl}
                          alt={debut.title}
                          className="absolute inset-0 w-full h-full object-contain p-[1px] group-hover:scale-105 transition-transform"
                          style={{ objectFit: 'contain' }}
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-fuchsia-900/30 to-fuchsia-800/30 flex items-center justify-center">
                          <Star className="w-10 h-10 text-fuchsia-500/50" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent pointer-events-none" />
                      
                      <div className="absolute top-1 left-1 right-1 overflow-hidden">
                        <Badge variant="default" className="bg-fuchsia-500 text-white text-[9px] font-bold px-1.5 py-0.5 max-w-full truncate">
                          1st {debut.characterDebut.length > 12 ? debut.characterDebut.slice(0, 12) + '...' : debut.characterDebut}
                        </Badge>
                      </div>
                    </div>
                    
                    <div className="absolute bottom-0 left-0 right-0 p-1.5 bg-gradient-to-t from-black to-transparent">
                      <p className="text-white text-[10px] font-medium truncate" style={{ fontFamily: 'Hind, sans-serif' }}>
                        {debut.series} #{debut.issueNumber}
                      </p>
                      <span className="text-green-400 text-[10px] font-semibold flex items-center">
                        <DollarSign className="w-2.5 h-2.5" />
                        {formatPrice(debut.estimatedValue)}
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
            
            <div className="w-28 flex flex-col overflow-y-auto overflow-x-hidden scrollbar-thin scrollbar-thumb-fuchsia-500/30 scrollbar-track-transparent pr-1">
              {debuts.slice(4).map((debut) => (
                <Link key={debut.id} href={`/issue/${debut.id}`} className="shrink-0 mb-2">
                  <div 
                    className="relative rounded overflow-hidden cursor-pointer group bg-black"
                    style={{
                      border: '2px solid rgba(167, 139, 250, 0.4)',
                      transition: 'box-shadow 0.15s, border-color 0.15s'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = 'rgb(167, 139, 250)';
                      e.currentTarget.style.boxShadow = '0 0 0 2px rgb(167, 139, 250)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = 'rgba(167, 139, 250, 0.4)';
                      e.currentTarget.style.boxShadow = 'none';
                    }}
                  >
                    <div className="aspect-[2/3] relative overflow-hidden">
                      {debut.hasRealCover && debut.coverUrl ? (
                        <img
                          src={debut.coverUrl}
                          alt={debut.title}
                          className="absolute inset-0 w-full h-full object-contain p-[1px] group-hover:scale-105 transition-transform"
                          style={{ objectFit: 'contain' }}
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-fuchsia-900/30 to-fuchsia-800/30 flex items-center justify-center">
                          <Star className="w-6 h-6 text-fuchsia-500/50" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none" />
                      
                      <div className="absolute bottom-0 left-0 right-0 p-1 overflow-hidden">
                        <p className="text-white text-[8px] font-medium truncate" style={{ fontFamily: 'Hind, sans-serif' }}>
                          {debut.characterDebut.length > 10 ? debut.characterDebut.slice(0, 10) + '...' : debut.characterDebut}
                        </p>
                        <span className="text-green-400 text-[8px] font-semibold">
                          {formatPrice(debut.estimatedValue)}
                        </span>
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
