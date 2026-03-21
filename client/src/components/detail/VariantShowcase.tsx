import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Layers, Star, ExternalLink, Image } from 'lucide-react';
import { useState } from 'react';

interface Variant {
  id: string;
  variantName: string;
  issueNumber: string;
  imageUrl: string | null;
  releaseDate: string | null;
  creators: string | null;
  isRare: boolean;
}

interface CoverResponse {
  success: boolean;
  cover_url: string | null;
  series: string;
  issue: string;
  source: string | null;
}

interface VariantShowcaseProps {
  seriesTitle: string;
  issueNumber?: string;
}

export function VariantShowcase({ seriesTitle, issueNumber }: VariantShowcaseProps) {
  const [imageError, setImageError] = useState(false);
  
  const { data: coverData, isLoading: coverLoading } = useQuery<CoverResponse>({
    queryKey: ['/api/covers', seriesTitle, issueNumber],
    queryFn: async () => {
      const cleanSeries = seriesTitle.replace(/^The\s+/i, '').replace(/\s*\(\d{4}\)\s*#?\d*$/i, '').trim();
      const issue = issueNumber || '1';
      const res = await fetch(`/api/covers/${encodeURIComponent(cleanSeries)}/${encodeURIComponent(issue)}`);
      if (!res.ok) throw new Error('Failed to fetch cover');
      return res.json();
    },
    enabled: !!seriesTitle,
  });

  const { data: variantsData, isLoading: variantsLoading } = useQuery<{ data: Variant[], total: number }>({
    queryKey: ['/api/variants', seriesTitle, issueNumber],
    queryFn: async () => {
      const params = new URLSearchParams({ series: seriesTitle });
      if (issueNumber) params.append('issue', issueNumber);
      const res = await fetch(`/api/variants?${params}`);
      if (!res.ok) throw new Error('Failed to fetch variants');
      return res.json();
    },
    enabled: !!seriesTitle,
  });

  const coverUrl = coverData?.cover_url;
  const variants = variantsData?.data || [];
  const totalVariants = variantsData?.total || 0;
  const isLoading = coverLoading || variantsLoading;
  
  const isArchiveOrgUrl = coverUrl?.includes('archive.org');
  const showCoverImage = coverUrl && !imageError && !isArchiveOrgUrl;

  if (isLoading) {
    return (
      <Card className="bg-[#1A1F2E] border-zinc-800">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2 text-white" style={{ fontFamily: 'Hind, sans-serif' }}>
            <Image className="w-4 h-4 text-amber-400" />
            Cover
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-zinc-500 text-sm text-center py-4">Loading cover...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-[#1A1F2E] border-zinc-800">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-white" style={{ fontFamily: 'Hind, sans-serif' }}>
            <Image className="w-4 h-4 text-amber-400" />
            Cover
          </div>
          {totalVariants > 0 && (
            <span className="text-xs text-zinc-500">{totalVariants} variants</span>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {showCoverImage ? (
          <div className="space-y-4">
            <div className="flex justify-center">
              <div className="relative rounded-lg overflow-hidden bg-zinc-800/30 max-w-[200px]">
                <div className="aspect-[2/3] relative">
                  <img
                    src={coverUrl}
                    alt={`${seriesTitle} #${issueNumber || '1'} cover`}
                    className="w-full h-full object-cover"
                    onError={() => setImageError(true)}
                  />
                </div>
              </div>
            </div>
            
            {variants.length > 0 && (
              <div>
                <p className="text-xs text-zinc-500 mb-2">Variant Covers</p>
                <div className="grid grid-cols-3 gap-2">
                  {variants.slice(0, 6).map((variant) => (
                    <div
                      key={variant.id}
                      className="group relative rounded overflow-hidden bg-zinc-800/30 hover:bg-zinc-800/50 transition-colors cursor-pointer"
                    >
                      <div className="aspect-[2/3] relative">
                        {variant.imageUrl ? (
                          <img
                            src={variant.imageUrl}
                            alt={variant.variantName}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <div className="w-full h-full bg-zinc-700 flex items-center justify-center">
                            <Layers className="w-4 h-4 text-zinc-600" />
                          </div>
                        )}
                        {variant.isRare && (
                          <div className="absolute top-0.5 right-0.5 bg-amber-500 text-black text-[8px] px-1 py-0.5 rounded font-medium flex items-center gap-0.5">
                            <Star className="w-2 h-2" />
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : variants.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {variants.slice(0, 6).map((variant) => (
              <div
                key={variant.id}
                className="group relative rounded-lg overflow-hidden bg-zinc-800/30 hover:bg-zinc-800/50 transition-colors cursor-pointer"
              >
                <div className="aspect-[2/3] relative">
                  {variant.imageUrl ? (
                    <img
                      src={variant.imageUrl}
                      alt={variant.variantName}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full bg-zinc-700 flex items-center justify-center">
                      <Layers className="w-8 h-8 text-zinc-600" />
                    </div>
                  )}
                  {variant.isRare && (
                    <div className="absolute top-1 right-1 bg-amber-500 text-black text-[10px] px-1.5 py-0.5 rounded font-medium flex items-center gap-0.5">
                      <Star className="w-2.5 h-2.5" />
                      RARE
                    </div>
                  )}
                </div>
                <div className="p-2">
                  <p className="text-xs text-white font-medium truncate">{variant.variantName}</p>
                  <p className="text-[10px] text-zinc-500 truncate">#{variant.issueNumber}</p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-6">
            <Layers className="w-8 h-8 text-zinc-700 mx-auto mb-2" />
            <p className="text-zinc-500 text-sm">No cover image available</p>
            <p className="text-zinc-600 text-xs mt-1">Cover images coming soon</p>
          </div>
        )}
        
        {totalVariants > 6 && (
          <div className="mt-4 text-center">
            <button className="text-sm text-cyan-400 hover:text-cyan-300 flex items-center gap-1 mx-auto">
              View all {totalVariants} variants
              <ExternalLink className="w-3 h-3" />
            </button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
