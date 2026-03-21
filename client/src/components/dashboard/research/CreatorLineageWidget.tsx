import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Pen, TrendingUp, Award, Palette } from 'lucide-react';

interface Creator {
  id: string;
  name: string;
  role: string;
  appearances: number;
  coverUrl: string;
  notableWorks: string[];
  trending: boolean;
}

export function CreatorLineageWidget() {
  const { data } = useQuery<{ success: boolean; data: Creator[] }>({
    queryKey: ['/api/creators/spotlight?limit=5'],
    refetchInterval: 120000
  });

  const creators = data?.data || [];

  const getRoleIcon = (role: string) => {
    if (role?.toLowerCase().includes('writer')) return <Pen className="w-3 h-3" />;
    if (role?.toLowerCase().includes('artist')) return <Palette className="w-3 h-3" />;
    return <Award className="w-3 h-3" />;
  };

  return (
    <Card className="h-full !bg-[#1A1F2E] dashboard-rimlight-hover overflow-hidden flex flex-col" data-testid="widget-creator-lineage">
      <CardHeader className="pb-2 pt-3 px-4 space-y-0 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '18pt' }}>
            <Pen className="w-5 h-5 text-cyan-500" />
            Creator Lineage
          </div>
          <Badge className="bg-cyan-500/20 text-cyan-400 border-cyan-500/50 text-sm px-2 py-1">
            Legends
          </Badge>
        </div>
        <p className="text-muted-foreground text-sm mt-1" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
          Masters behind the art
        </p>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden px-4 pb-4 pt-2">
        <div className="flex flex-col gap-2 h-full">
          {creators.slice(0, 5).map((creator, idx) => (
            <div 
              key={creator.id} 
              className="flex items-center gap-3 p-2 rounded-lg bg-[#252B3C] hover:bg-[#2A3042] transition-colors cursor-pointer secondary-rimlight secondary-cyan"
            >
              <div className="relative w-12 h-12 rounded-lg overflow-hidden bg-gradient-to-br from-cyan-900/30 to-blue-900/30 shrink-0">
                {creator.coverUrl ? (
                  <img
                    src={creator.coverUrl}
                    alt={creator.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    {getRoleIcon(creator.role)}
                  </div>
                )}
                <div className="absolute top-0 left-0 bg-cyan-600/90 text-white text-xs font-bold w-5 h-5 flex items-center justify-center">
                  {idx + 1}
                </div>
              </div>
              
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h4 className="text-white text-sm font-medium truncate" style={{ fontFamily: 'Hind, sans-serif' }}>
                    {creator.name}
                  </h4>
                  {creator.trending && (
                    <TrendingUp className="w-3 h-3 text-green-400 shrink-0" />
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-xs px-1.5 py-0">
                    {getRoleIcon(creator.role)}
                    <span className="ml-1">{creator.role}</span>
                  </Badge>
                </div>
              </div>
              
              <div className="text-right shrink-0">
                <div className="text-cyan-400 text-sm font-semibold" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                  {creator.appearances}
                </div>
                <div className="text-muted-foreground text-xs">issues</div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
