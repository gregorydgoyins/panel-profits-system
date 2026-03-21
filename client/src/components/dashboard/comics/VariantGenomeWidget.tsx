import { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Dna, Sparkles, Loader2, AlertTriangle, TrendingUp } from 'lucide-react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { WidgetInfoButton } from '@/components/dashboard/shared/WidgetInfoButton';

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
  printRun?: number;
  variantType?: string;
  cgcCensus?: number;
}

interface ScarcityGene {
  id: string;
  name: string;
  label: string;
  rarity: 'common' | 'scarce' | 'rare' | 'grail';
  value: number;
}

interface KeyIssuesResponse {
  success: boolean;
  data: ComicData[];
  count: number;
}

const RARITY_COLORS = {
  common: { bg: 'bg-green-500', text: 'text-green-400', glow: 'shadow-green-500/50', border: 'border-green-500/60' },
  scarce: { bg: 'bg-yellow-500', text: 'text-yellow-400', glow: 'shadow-yellow-500/50', border: 'border-yellow-500/60' },
  rare: { bg: 'bg-red-500', text: 'text-red-400', glow: 'shadow-red-500/50', border: 'border-red-500/60' },
  grail: { bg: 'bg-purple-500', text: 'text-purple-400', glow: 'shadow-purple-500/50', border: 'border-purple-500/60' }
};

function generateScarcityGenes(comic: ComicData): ScarcityGene[] {
  const genes: ScarcityGene[] = [];
  const value = comic.estimatedValue || 0;
  const keyCategory = comic.keyCategory?.toLowerCase() || '';
  
  if (value < 100 || keyCategory.includes('common')) {
    genes.push({ id: 'print', name: 'PRINT_RUN', label: 'Standard Print', rarity: 'common', value: 30 });
  } else if (value < 1000) {
    genes.push({ id: 'print', name: 'LOW_PRINT_RUN', label: 'Limited Print', rarity: 'scarce', value: 60 });
  } else if (value < 10000) {
    genes.push({ id: 'print', name: 'RARE_PRINT', label: 'Rare Print Run', rarity: 'rare', value: 85 });
  } else {
    genes.push({ id: 'print', name: 'ULTRA_LIMITED', label: 'Ultra Limited', rarity: 'grail', value: 98 });
  }

  if (keyCategory.includes('variant') || keyCategory.includes('incentive')) {
    genes.push({ id: 'variant', name: 'VARIANT_COVER', label: 'Variant Edition', rarity: value > 5000 ? 'grail' : 'rare', value: 75 });
  } else if (keyCategory.includes('first') || keyCategory.includes('origin')) {
    genes.push({ id: 'first', name: 'FIRST_APPEARANCE', label: '1st Appearance', rarity: 'grail', value: 95 });
  } else {
    genes.push({ id: 'standard', name: 'STANDARD_COVER', label: 'Standard Cover', rarity: 'common', value: 25 });
  }

  const grade = parseFloat(String(comic.gradeValue || 0));
  if (grade >= 9.8) {
    genes.push({ id: 'census', name: 'CGC_9.8_CENSUS_LOW', label: 'CGC 9.8 Rare', rarity: 'grail', value: 92 });
  } else if (grade >= 9.4) {
    genes.push({ id: 'census', name: 'HIGH_GRADE_SCARCE', label: 'High Grade', rarity: 'rare', value: 78 });
  } else if (grade >= 8.0) {
    genes.push({ id: 'census', name: 'MID_GRADE', label: 'Mid Grade', rarity: 'scarce', value: 55 });
  } else {
    genes.push({ id: 'census', name: 'CENSUS_AVAILABLE', label: 'Available', rarity: 'common', value: 30 });
  }

  if (keyCategory.includes('newsstand')) {
    genes.push({ id: 'dist', name: 'NEWSSTAND_RARE', label: 'Newsstand', rarity: 'rare', value: 70 });
  }
  
  if (keyCategory.includes('error') || keyCategory.includes('misprint')) {
    genes.push({ id: 'error', name: 'PRODUCTION_ERROR', label: 'Error Variant', rarity: 'grail', value: 88 });
  }

  return genes;
}

function DNAHelix({ genes, isAnimating }: { genes: ScarcityGene[]; isAnimating: boolean }) {
  const nucleotides = genes.length > 0 ? genes : [
    { id: 'placeholder', name: 'ANALYZING', label: 'Scanning...', rarity: 'common' as const, value: 50 }
  ];

  return (
    <div className="relative h-full w-full flex items-center justify-center overflow-hidden">
      <svg viewBox="0 0 200 300" className="w-full h-full max-w-[180px]" preserveAspectRatio="xMidYMid meet">
        <defs>
          <linearGradient id="helixGradient1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#22c55e" stopOpacity="0.8" />
            <stop offset="50%" stopColor="#eab308" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#a855f7" stopOpacity="0.8" />
          </linearGradient>
          <linearGradient id="helixGradient2" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#a855f7" stopOpacity="0.8" />
            <stop offset="50%" stopColor="#ef4444" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#22c55e" stopOpacity="0.8" />
          </linearGradient>
          <filter id="glow">
            <feGaussianBlur stdDeviation="2" result="coloredBlur"/>
            <feMerge>
              <feMergeNode in="coloredBlur"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
        </defs>
        
        {[...Array(8)].map((_, i) => {
          const y = 20 + i * 35;
          const phase = i * 0.8;
          const x1 = 50 + Math.sin(phase) * 40;
          const x2 = 150 - Math.sin(phase) * 40;
          const geneIndex = i % nucleotides.length;
          const gene = nucleotides[geneIndex];
          const color = RARITY_COLORS[gene.rarity];
          
          return (
            <motion.g 
              key={i}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ 
                opacity: 1, 
                scale: 1,
                x: isAnimating ? [0, Math.sin(phase) * 3, 0] : 0
              }}
              transition={{ 
                delay: i * 0.1, 
                duration: 0.5,
                x: { repeat: Infinity, duration: 2, ease: "easeInOut" }
              }}
            >
              <motion.line
                x1={x1}
                y1={y}
                x2={x2}
                y2={y}
                stroke="url(#helixGradient1)"
                strokeWidth="2"
                strokeOpacity="0.4"
                animate={{ 
                  strokeOpacity: isAnimating ? [0.3, 0.6, 0.3] : 0.4 
                }}
                transition={{ repeat: Infinity, duration: 1.5, delay: i * 0.1 }}
              />
              
              <motion.circle
                cx={x1}
                cy={y}
                r="8"
                className={color.bg}
                fill="currentColor"
                filter="url(#glow)"
                animate={{ 
                  r: isAnimating ? [8, 10, 8] : 8,
                  opacity: [0.8, 1, 0.8]
                }}
                transition={{ repeat: Infinity, duration: 1.2, delay: i * 0.15 }}
              />
              
              <motion.circle
                cx={x2}
                cy={y}
                r="8"
                className={color.bg}
                fill="currentColor"
                filter="url(#glow)"
                animate={{ 
                  r: isAnimating ? [8, 10, 8] : 8,
                  opacity: [0.8, 1, 0.8]
                }}
                transition={{ repeat: Infinity, duration: 1.2, delay: i * 0.15 + 0.3 }}
              />
              
              <circle cx={x1} cy={y} r="4" fill="#1A1F2E" />
              <circle cx={x2} cy={y} r="4" fill="#1A1F2E" />
            </motion.g>
          );
        })}
        
        <motion.path
          d={`M 50 20 Q 90 60 50 100 Q 10 140 50 180 Q 90 220 50 260 Q 10 300 50 340`}
          fill="none"
          stroke="url(#helixGradient1)"
          strokeWidth="3"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.5, ease: "easeInOut" }}
        />
        <motion.path
          d={`M 150 20 Q 110 60 150 100 Q 190 140 150 180 Q 110 220 150 260 Q 190 300 150 340`}
          fill="none"
          stroke="url(#helixGradient2)"
          strokeWidth="3"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.5, ease: "easeInOut", delay: 0.2 }}
        />
      </svg>
    </div>
  );
}

export function VariantGenomeWidget() {
  const [selectedComicId, setSelectedComicId] = useState<number | null>(null);
  const [aiInsight, setAiInsight] = useState<string | null>(null);

  const { data: keyIssuesResponse, isLoading } = useQuery<KeyIssuesResponse>({
    queryKey: ['/api/comic-covers/key-issues?limit=6'],
    refetchInterval: 120000
  });

  const analyzeScarcity = useMutation({
    mutationFn: async (comics: ComicData[]) => {
      const response = await fetch('/api/ai/widget-insight', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          widgetType: 'variant_genome',
          context: {
            comics: comics.map(c => ({
              title: c.title,
              issueNumber: c.issueNumber,
              publisher: c.publisher,
              keyCategory: c.keyCategory,
              estimatedValue: c.estimatedValue,
              gradeValue: c.gradeValue
            })),
            requestedInsight: 'scarcity_analysis'
          }
        })
      });
      return response.json();
    },
    onSuccess: (data: { success: boolean; data?: { insight: string } }) => {
      if (data.success && data.data?.insight) {
        setAiInsight(data.data.insight);
      }
    }
  });

  const comics = keyIssuesResponse?.data || [];
  const selectedComic = comics.find((c: ComicData) => c.id === selectedComicId);
  
  const selectedGenes = useMemo(() => {
    if (selectedComic) {
      return generateScarcityGenes(selectedComic);
    }
    return [];
  }, [selectedComic]);

  const handleSelectComic = (comic: ComicData) => {
    if (selectedComicId === comic.id) {
      setSelectedComicId(null);
      setAiInsight(null);
    } else {
      setSelectedComicId(comic.id);
      setAiInsight(null);
      analyzeScarcity.mutate([comic]);
    }
  };

  const overallRarity = useMemo(() => {
    if (selectedGenes.length === 0) return null;
    const avgValue = selectedGenes.reduce((sum, g) => sum + g.value, 0) / selectedGenes.length;
    if (avgValue >= 85) return 'grail';
    if (avgValue >= 65) return 'rare';
    if (avgValue >= 40) return 'scarce';
    return 'common';
  }, [selectedGenes]);

  return (
    <Card className="h-full !bg-[#1A1F2E] green-rimlight-hover overflow-hidden">
      <CardHeader className="pb-2 space-y-0">
        <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '20pt' }}>
          <WidgetInfoButton widgetId="variant-genome-lab" categoryColor="#F97316" />
          <Dna className="w-5 h-5 text-purple-400" />
          Variant Genome Lab
        </div>
        <p className="text-xs text-gray-400 mt-1" style={{ fontFamily: 'Hind, sans-serif' }}>
          Decode the scarcity DNA of key comics
        </p>
      </CardHeader>

      <CardContent className="flex gap-4 h-[calc(100%-90px)]">
        <div className="w-2/5 space-y-1.5 overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-purple-500/30">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-5 h-5 animate-spin text-purple-400" />
            </div>
          ) : comics.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-gray-400">
              <AlertTriangle className="w-6 h-6 mb-2" />
              <span className="text-xs" style={{ fontFamily: 'Hind, sans-serif' }}>No comics available</span>
            </div>
          ) : (
            comics.map((comic: ComicData, idx: number) => {
              const isSelected = selectedComicId === comic.id;
              const genes = generateScarcityGenes(comic);
              const topRarity = genes.reduce((max, g) => 
                g.value > (max?.value || 0) ? g : max, genes[0])?.rarity || 'common';
              const colors = RARITY_COLORS[topRarity];

              return (
                <motion.button
                  key={comic.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.05 }}
                  onClick={() => handleSelectComic(comic)}
                  className={`w-full p-2 rounded-lg text-left transition-all duration-300 secondary-rimlight secondary-purple ${
                    isSelected 
                      ? `bg-purple-500/20` 
                      : ''
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${colors.bg} animate-pulse`} />
                    <p className="text-xs font-medium text-white/90 truncate" style={{ fontFamily: 'Hind, sans-serif' }}>
                      {comic.title}
                    </p>
                  </div>
                  {comic.issueNumber && (
                    <span className="text-[10px] text-gray-500 ml-4" style={{ fontFamily: 'Hind, sans-serif' }}>
                      #{comic.issueNumber}
                    </span>
                  )}
                  {comic.estimatedValue && (
                    <div className="flex items-center gap-1 mt-1 ml-4">
                      <TrendingUp className="w-3 h-3 text-green-400" />
                      <span className="text-[10px] text-green-400" style={{ fontFamily: 'Hind, sans-serif' }}>
                        ${comic.estimatedValue.toLocaleString()}
                      </span>
                    </div>
                  )}
                </motion.button>
              );
            })
          )}
        </div>

        <div className="w-3/5 flex flex-col">
          <AnimatePresence mode="wait">
            {selectedComic ? (
              <motion.div
                key={selectedComic.id}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.3 }}
                className="flex flex-col h-full"
              >
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-semibold text-white truncate" style={{ fontFamily: 'Hind, sans-serif' }}>
                    {selectedComic.title}
                  </h3>
                  {overallRarity && (
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${RARITY_COLORS[overallRarity].bg} text-black`}>
                      {overallRarity}
                    </span>
                  )}
                </div>

                <div className="flex-1 flex gap-3 min-h-0">
                  <div className="w-1/2 h-full">
                    <DNAHelix genes={selectedGenes} isAnimating={true} />
                  </div>

                  <div className="w-1/2 flex flex-col gap-1.5 overflow-y-auto">
                    <span className="text-[10px] text-gray-500 uppercase tracking-wider mb-1" style={{ fontFamily: 'Hind, sans-serif' }}>
                      Scarcity Genes
                    </span>
                    {selectedGenes.map((gene, idx) => {
                      const colors = RARITY_COLORS[gene.rarity];
                      return (
                        <motion.div
                          key={gene.id}
                          initial={{ opacity: 0, x: 10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: idx * 0.1 }}
                          className={`p-1.5 rounded border ${colors.border} bg-black/30`}
                        >
                          <div className="flex items-center justify-between">
                            <span className={`text-[10px] font-mono ${colors.text}`} style={{ fontFamily: 'Hind, sans-serif' }}>
                              {gene.name}
                            </span>
                            <span className="text-[10px] text-gray-500" style={{ fontFamily: 'Hind, sans-serif' }}>
                              {gene.value}%
                            </span>
                          </div>
                          <div className="mt-1 h-1 rounded-full bg-gray-800 overflow-hidden">
                            <motion.div
                              className={`h-full ${colors.bg}`}
                              initial={{ width: 0 }}
                              animate={{ width: `${gene.value}%` }}
                              transition={{ duration: 0.5, delay: idx * 0.1 }}
                            />
                          </div>
                          <span className="text-[9px] text-gray-500 mt-0.5 block" style={{ fontFamily: 'Hind, sans-serif' }}>
                            {gene.label}
                          </span>
                        </motion.div>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-2 rounded-lg bg-gradient-to-br from-purple-950/40 to-indigo-950/30 border border-purple-500/30 p-2">
                  <div className="flex items-center gap-2 mb-1">
                    <Sparkles className="w-3 h-3 text-purple-400" />
                    <span className="text-[10px] font-medium text-purple-300" style={{ fontFamily: 'Hind, sans-serif' }}>
                      AI Scarcity Analysis
                    </span>
                  </div>

                  {analyzeScarcity.isPending ? (
                    <div className="flex items-center gap-2 py-2">
                      <Loader2 className="w-3 h-3 animate-spin text-purple-400" />
                      <span className="text-[10px] text-purple-300" style={{ fontFamily: 'Hind, sans-serif' }}>
                        Analyzing genome sequence...
                      </span>
                    </div>
                  ) : aiInsight ? (
                    <motion.p
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="text-[10px] text-gray-300 leading-relaxed"
                      style={{ fontFamily: 'Hind, sans-serif' }}
                    >
                      {aiInsight}
                    </motion.p>
                  ) : (
                    <p className="text-[10px] text-gray-500" style={{ fontFamily: 'Hind, sans-serif' }}>
                      Select a comic to decode its scarcity DNA
                    </p>
                  )}
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="placeholder"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex-1 flex flex-col items-center justify-center"
              >
                <div className="relative">
                  <DNAHelix genes={[]} isAnimating={false} />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="text-center bg-[#1A1F2E]/80 p-4 rounded-lg">
                      <Dna className="w-8 h-8 text-purple-400/60 mx-auto mb-2" />
                      <p className="text-xs text-gray-400" style={{ fontFamily: 'Hind, sans-serif' }}>
                        Select a comic to analyze
                      </p>
                      <p className="text-[10px] text-gray-500 mt-1" style={{ fontFamily: 'Hind, sans-serif' }}>
                        Decode the genetic scarcity factors
                      </p>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </CardContent>
    </Card>
  );
}
