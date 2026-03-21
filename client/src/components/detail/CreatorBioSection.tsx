import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Users, Pencil, Palette, BookOpen } from 'lucide-react';
import { Link } from 'wouter';

interface Creator {
  id: string;
  name: string;
  role: 'writer' | 'artist' | 'penciller' | 'inker' | 'colorist' | 'cover_artist' | 'editor';
  bio?: string;
  imageUrl?: string;
  notableWorks?: string[];
  activeYears?: string;
  wikiUrl?: string;
}

interface CreatorBioSectionProps {
  assetId: string;
  seriesTitle?: string;
  issueNumber?: string;
}

export function CreatorBioSection({ assetId, seriesTitle, issueNumber }: CreatorBioSectionProps) {
  const { data, isLoading } = useQuery<{ data: Creator[] }>({
    queryKey: ['/api/creators', assetId],
    queryFn: async () => {
      const res = await fetch(`/api/creators/${assetId}`);
      if (!res.ok) throw new Error('Failed to fetch creator data');
      return res.json();
    },
    enabled: !!assetId,
  });

  const creators = data?.data || [];

  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'writer':
        return BookOpen;
      case 'artist':
      case 'penciller':
      case 'cover_artist':
        return Palette;
      case 'inker':
      case 'colorist':
        return Pencil;
      default:
        return Users;
    }
  };

  const getRoleLabel = (role: string) => {
    const labels: Record<string, string> = {
      writer: 'Writer',
      artist: 'Artist',
      penciller: 'Penciller',
      inker: 'Inker',
      colorist: 'Colorist',
      cover_artist: 'Cover Artist',
      editor: 'Editor',
    };
    return labels[role] || role;
  };

  const getRoleColor = (role: string) => {
    const colors: Record<string, string> = {
      writer: 'text-blue-400 bg-blue-500/10',
      artist: 'text-purple-400 bg-purple-500/10',
      penciller: 'text-pink-400 bg-pink-500/10',
      inker: 'text-cyan-400 bg-cyan-500/10',
      colorist: 'text-orange-400 bg-orange-500/10',
      cover_artist: 'text-amber-400 bg-amber-500/10',
      editor: 'text-zinc-400 bg-zinc-500/10',
    };
    return colors[role] || 'text-zinc-400 bg-zinc-500/10';
  };

  if (isLoading) {
    return (
      <Card className="bg-[#1A1F2E] border-zinc-800">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2 text-white" style={{ fontFamily: 'Hind, sans-serif' }}>
            <Users className="w-4 h-4 text-indigo-400" />
            Creative Team
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-zinc-500 text-sm text-center py-4">Loading creator information...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-[#1A1F2E] border-zinc-800">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-white" style={{ fontFamily: 'Hind, sans-serif' }}>
            <Users className="w-4 h-4 text-indigo-400" />
            Creative Team
          </div>
          {seriesTitle && issueNumber && (
            <span className="text-xs text-zinc-500">{seriesTitle} #{issueNumber}</span>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {creators.length > 0 ? (
          creators.map((creator) => {
            const RoleIcon = getRoleIcon(creator.role);
            const roleColorClass = getRoleColor(creator.role);
            return (
              <div key={creator.id} className="flex gap-3 p-3 rounded-lg bg-zinc-800/30">
                <div className="w-12 h-12 rounded-full bg-zinc-700 flex items-center justify-center overflow-hidden shrink-0">
                  {creator.imageUrl ? (
                    <img src={creator.imageUrl} alt={creator.name} className="w-full h-full object-cover" />
                  ) : (
                    <Users className="w-6 h-6 text-zinc-500" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <Link href={`/creator/${encodeURIComponent(creator.name)}`}>
                      <span className="text-white truncate cursor-pointer hover:text-cyan-400 transition-colors" style={{ fontWeight: 400 }}>
                        {creator.name}
                      </span>
                    </Link>
                  </div>
                  <div className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs mt-1 ${roleColorClass}`}>
                    <RoleIcon className="w-3 h-3" />
                    <span>{getRoleLabel(creator.role)}</span>
                  </div>
                  {creator.bio && (
                    <p className="text-xs text-zinc-500 mt-2 line-clamp-2">{creator.bio}</p>
                  )}
                  {creator.activeYears && (
                    <p className="text-xs text-zinc-600 mt-1">Active: {creator.activeYears}</p>
                  )}
                  {creator.notableWorks && creator.notableWorks.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {creator.notableWorks.slice(0, 3).map((work, i) => (
                        <span key={i} className="text-xs px-1.5 py-0.5 rounded bg-zinc-700 text-zinc-400">
                          {work}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        ) : (
          <div className="text-center py-6">
            <Users className="w-8 h-8 text-zinc-700 mx-auto mb-2" />
            <p className="text-zinc-500 text-sm">Creator information not available</p>
            <p className="text-zinc-600 text-xs mt-1">We're working on adding creator data</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
