import { useState } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Clock, Sparkles, Loader2, Calendar, Globe, Music, Film } from 'lucide-react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { MetadataCoverRenderer } from '@/components/ui/MetadataCoverRenderer';
import { motion, AnimatePresence } from 'framer-motion';

interface ComicData {
  id: number;
  title: string;
  series?: string;
  issueNumber?: string | number;
  publisher?: string;
  era?: string;
  estimatedValue?: number;
  gradeValue?: string | number;
  gradingCompany?: string;
  keyCategory?: string;
  coverUrl?: string;
  hasRealCover?: boolean;
  yearsOld?: number;
  onsaleDate?: string;
}

interface CulturalContext {
  insight: string;
}

interface KeyIssuesResponse {
  success: boolean;
  data: ComicData[];
  count: number;
}

function extractYear(comic: ComicData): number {
  if (comic.onsaleDate) {
    const date = new Date(comic.onsaleDate);
    if (!isNaN(date.getTime())) {
      return date.getFullYear();
    }
  }
  if (comic.yearsOld) {
    return new Date().getFullYear() - comic.yearsOld;
  }
  return 1960 + Math.floor(Math.random() * 40);
}

export function ProvenanceTimewarpWidget() {
  const [selectedComicId, setSelectedComicId] = useState<number | null>(null);
  const [culturalContext, setCulturalContext] = useState<string | null>(null);

  const { data: keyIssuesResponse, isLoading } = useQuery<KeyIssuesResponse>({
    queryKey: ['/api/comic-covers/key-issues?limit=5'],
    refetchInterval: 120000
  });

  const analyzeCulturalContext = useMutation({
    mutationFn: async (comic: ComicData) => {
      const year = extractYear(comic);
      const response = await fetch('/api/ai/widget-insight', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          widgetType: 'provenance',
          context: {
            comic: {
              title: comic.title,
              series: comic.series,
              issueNumber: comic.issueNumber,
              publisher: comic.publisher,
              year: year,
              keyCategory: comic.keyCategory
            },
            requestedInsight: 'cultural_context',
            prompt: `What was happening in the world in ${year} when "${comic.title}" was published? Include pop culture moments, world events, and why this comic might have resonated with readers at that time.`
          }
        })
      });
      return response.json();
    },
    onSuccess: (data: { success: boolean; data?: CulturalContext }) => {
      if (data.success && data.data?.insight) {
        setCulturalContext(data.data.insight);
      }
    }
  });

  const handleSelectComic = (comic: ComicData) => {
    if (selectedComicId === comic.id) {
      setSelectedComicId(null);
      setCulturalContext(null);
    } else {
      setSelectedComicId(comic.id);
      setCulturalContext(null);
      analyzeCulturalContext.mutate(comic);
    }
  };

  const comics = keyIssuesResponse?.data || [];
  const selectedComic = comics.find((c: ComicData) => c.id === selectedComicId);

  const sortedComics = [...comics].sort((a: ComicData, b: ComicData) => {
    return extractYear(a) - extractYear(b);
  });

  return (
    <Card className="h-full !bg-[#1A1F2E] purple-rimlight-hover overflow-hidden">
      <CardHeader className="pb-2 space-y-0">
        <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '20pt' }}>
          <Clock className="w-5 h-5 text-pink-400" />
          Provenance Timewarp
        </div>
        <p className="text-xs text-gray-400 mt-1" style={{ fontFamily: 'Hind, sans-serif' }}>
          Explore comics through the lens of history
        </p>
      </CardHeader>

      <CardContent className="flex gap-4 h-[calc(100%-80px)]">
        <div className="w-1/3 relative">
          <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-gradient-to-b from-pink-500/60 via-purple-500/40 to-indigo-500/20" />
          
          <div className="space-y-3 relative pl-2">
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-5 h-5 animate-spin text-pink-400" />
              </div>
            ) : (
              sortedComics.map((comic: ComicData, idx: number) => {
                const year = extractYear(comic);
                const isSelected = selectedComicId === comic.id;
                
                return (
                  <motion.div
                    key={comic.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.1 }}
                    className="relative"
                  >
                    <div 
                      className={`absolute left-[6px] w-3 h-3 rounded-full border-2 transition-all duration-300 ${
                        isSelected 
                          ? 'bg-pink-500 border-pink-300 scale-125 shadow-lg shadow-pink-500/50' 
                          : 'bg-[#1A1F2E] border-pink-500/60 hover:bg-pink-500/30'
                      }`}
                    />
                    
                    <button
                      onClick={() => handleSelectComic(comic)}
                      className={`ml-6 p-2 rounded-lg w-full text-left transition-all duration-300 secondary-rimlight secondary-pink ${
                        isSelected 
                          ? 'bg-pink-500/20' 
                          : ''
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Calendar className="w-3 h-3 text-pink-400" />
                        <span className="text-xs font-bold text-pink-300" style={{ fontFamily: 'Hind, sans-serif' }}>
                          {year}
                        </span>
                      </div>
                      <p className="text-xs text-white/80 truncate mt-0.5" style={{ fontFamily: 'Hind, sans-serif' }}>
                        {comic.title}
                      </p>
                      {comic.issueNumber && (
                        <span className="text-[10px] text-gray-500" style={{ fontFamily: 'Hind, sans-serif' }}>
                          #{comic.issueNumber}
                        </span>
                      )}
                    </button>
                  </motion.div>
                );
              })
            )}
          </div>
        </div>

        <div className="w-2/3 flex flex-col">
          <AnimatePresence mode="wait">
            {selectedComic ? (
              <motion.div
                key={selectedComic.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.3 }}
                className="flex flex-col h-full"
              >
                <div className="flex gap-3 mb-3">
                  <div className="w-16 h-24 rounded overflow-hidden flex-shrink-0 border border-pink-500/30">
                    {selectedComic.hasRealCover && selectedComic.coverUrl ? (
                      <img 
                        src={selectedComic.coverUrl} 
                        alt={selectedComic.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <MetadataCoverRenderer 
                        comic={{
                          title: selectedComic.title,
                          series: selectedComic.series,
                          issueNumber: selectedComic.issueNumber,
                          publisher: selectedComic.publisher,
                          era: selectedComic.era,
                          estimatedValue: selectedComic.estimatedValue,
                          gradeValue: selectedComic.gradeValue,
                          gradingCompany: selectedComic.gradingCompany,
                          keyCategory: selectedComic.keyCategory
                        }}
                        size="sm"
                      />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm font-semibold text-white truncate" style={{ fontFamily: 'Hind, sans-serif' }}>
                      {selectedComic.title}
                    </h3>
                    <p className="text-xs text-gray-400" style={{ fontFamily: 'Hind, sans-serif' }}>
                      {selectedComic.publisher} • {extractYear(selectedComic)}
                    </p>
                    {selectedComic.keyCategory && (
                      <span className="inline-block mt-1 px-2 py-0.5 text-[10px] bg-yellow-500/20 text-yellow-300 rounded" style={{ fontFamily: 'Hind, sans-serif' }}>
                        {selectedComic.keyCategory}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex-1 rounded-lg bg-gradient-to-br from-purple-950/40 to-indigo-950/30 border border-purple-500/30 p-3 overflow-auto">
                  <div className="flex items-center gap-2 mb-2">
                    <Sparkles className="w-4 h-4 text-purple-400" />
                    <span className="text-xs font-medium text-purple-300" style={{ fontFamily: 'Hind, sans-serif' }}>
                      Cultural Time Capsule
                    </span>
                  </div>

                  {analyzeCulturalContext.isPending ? (
                    <div className="flex items-center justify-center py-6">
                      <Loader2 className="w-5 h-5 animate-spin text-purple-400" />
                      <span className="ml-2 text-sm text-purple-300" style={{ fontFamily: 'Hind, sans-serif' }}>
                        Traveling through time...
                      </span>
                    </div>
                  ) : culturalContext ? (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.5 }}
                      className="space-y-3"
                    >
                      <p className="text-xs text-gray-300 leading-relaxed" style={{ fontFamily: 'Hind, sans-serif' }}>
                        {culturalContext}
                      </p>
                      
                      <div className="flex gap-2 pt-2 border-t border-purple-500/20">
                        <div className="flex items-center gap-1 px-2 py-1 rounded bg-purple-500/10">
                          <Globe className="w-3 h-3 text-purple-400" />
                          <span className="text-[10px] text-purple-300" style={{ fontFamily: 'Hind, sans-serif' }}>World Events</span>
                        </div>
                        <div className="flex items-center gap-1 px-2 py-1 rounded bg-pink-500/10">
                          <Music className="w-3 h-3 text-pink-400" />
                          <span className="text-[10px] text-pink-300" style={{ fontFamily: 'Hind, sans-serif' }}>Pop Culture</span>
                        </div>
                        <div className="flex items-center gap-1 px-2 py-1 rounded bg-indigo-500/10">
                          <Film className="w-3 h-3 text-indigo-400" />
                          <span className="text-[10px] text-indigo-300" style={{ fontFamily: 'Hind, sans-serif' }}>Entertainment</span>
                        </div>
                      </div>
                    </motion.div>
                  ) : (
                    <div className="text-center py-6">
                      <p className="text-xs text-gray-400" style={{ fontFamily: 'Hind, sans-serif' }}>
                        AI analysis loading...
                      </p>
                    </div>
                  )}
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="placeholder"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex-1 flex flex-col items-center justify-center text-center"
              >
                <div className="w-16 h-16 rounded-full bg-pink-500/10 flex items-center justify-center mb-3">
                  <Clock className="w-8 h-8 text-pink-400/60" />
                </div>
                <p className="text-sm text-gray-400" style={{ fontFamily: 'Hind, sans-serif' }}>
                  Select a comic from the timeline
                </p>
                <p className="text-xs text-gray-500 mt-1" style={{ fontFamily: 'Hind, sans-serif' }}>
                  Discover what was happening in the world when it was published
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </CardContent>
    </Card>
  );
}
