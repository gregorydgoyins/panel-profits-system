import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Award, Star, TrendingUp, Sparkles, Loader2 } from 'lucide-react';
import { WidgetInfoButton } from '../shared/WidgetInfoButton';
import { useQuery, useMutation } from '@tanstack/react-query';
import { MetadataCoverRenderer } from '@/components/ui/MetadataCoverRenderer';
import { Link } from 'wouter';
import { useState } from 'react';

interface AIInsight {
  significance: string;
  historicalContext: string;
  priceDrivers: string[];
  investmentOutlook: string;
}

export function KeyIssueShowcaseWidget() {
  const [selectedIssue, setSelectedIssue] = useState<number | null>(null);
  const [aiInsight, setAiInsight] = useState<AIInsight | null>(null);

  const { data: keyIssues } = useQuery<any>({
    queryKey: ['/api/comic-covers/key-issues?limit=3'],
    refetchInterval: 60000
  });

  const analyzeKeyIssue = useMutation({
    mutationFn: async (comic: any) => {
      const response = await fetch('/api/ai/analyze-key-issue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: comic.title,
          issueNumber: comic.issueNumber,
          keyCategory: comic.keyCategory,
          publisher: comic.publisher || 'Marvel',
          year: comic.yearsOld ? new Date().getFullYear() - comic.yearsOld : null,
          characters: comic.characters || []
        })
      });
      return response.json();
    },
    onSuccess: (data) => {
      if (data.success) {
        setAiInsight(data.data);
      }
    }
  });

  const handleAnalyze = (comic: any, idx: number) => {
    if (selectedIssue === idx) {
      setSelectedIssue(null);
      setAiInsight(null);
    } else {
      setSelectedIssue(idx);
      setAiInsight(null);
      analyzeKeyIssue.mutate(comic);
    }
  };

  const issues = keyIssues?.data || [];

  return (
    <Card className="h-full !bg-[#1A1F2E] research-rimlight-hover overflow-hidden">
      <CardHeader className="pb-2 space-y-0">
        <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '20pt' }}>
          <WidgetInfoButton widgetId="key-issue-showcase" categoryColor="#F97316" />
          <Award className="w-5 h-5 text-green-500" />
          Key Issues
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {issues.slice(0, 3).map((comic: any, idx: number) => {
          const isSelected = selectedIssue === idx;
          return (
            <div key={idx}>
              <Link href={`/issue/${comic.id}`}>
                <div className="flex gap-3 p-2 rounded-lg transition-colors cursor-pointer group secondary-rimlight secondary-green">
                  <div className="w-16 h-24 bg-black rounded flex-shrink-0 overflow-hidden transition-all">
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
                          era: comic.era,
                          estimatedValue: comic.estimatedValue,
                          gradeValue: comic.gradeValue,
                          gradingCompany: comic.gradingCompany,
                          keyCategory: comic.keyCategory
                        }}
                        size="sm"
                      />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate group-hover:text-green-400 transition-colors" style={{ fontFamily: 'Hind, sans-serif' }}>
                      {comic.title}
                    </p>
                    <p className="text-xs text-gray-400 truncate" style={{ fontFamily: 'Hind, sans-serif' }}>
                      #{comic.issueNumber}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <div className="flex items-center gap-1 text-green-500">
                        <TrendingUp className="w-3 h-3" />
                        <span className="text-xs font-semibold" style={{ fontFamily: 'Hind, sans-serif' }}>
                          {comic.estimatedValue ? `$${comic.estimatedValue.toFixed(2)}` : 'Key Issue'}
                        </span>
                      </div>
                    </div>
                    {comic.keyCategory && (
                      <div className="flex items-center gap-1 mt-1">
                        <Star className="w-3 h-3 text-white fill-white" />
                        <span className="text-xs text-white/80" style={{ fontFamily: 'Hind, sans-serif' }}>{comic.keyCategory}</span>
                      </div>
                    )}
                    <button
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleAnalyze(comic, idx); }}
                      className="flex items-center gap-1 mt-2 px-2 py-1 rounded bg-purple-500/20 hover:bg-purple-500/40 transition-colors text-purple-300 text-xs"
                    >
                      <Sparkles className="w-3 h-3" />
                      {isSelected ? 'Hide' : 'AI Analysis'}
                    </button>
                  </div>
                </div>
              </Link>
              
              {isSelected && (
                <div className="mx-2 mb-2 p-3 rounded-lg bg-gradient-to-br from-purple-950/40 to-indigo-950/30 border border-purple-500/30">
                  {analyzeKeyIssue.isPending ? (
                    <div className="flex items-center justify-center gap-2 py-4">
                      <Loader2 className="w-4 h-4 animate-spin text-purple-400" />
                      <span className="text-sm text-purple-300">AI analyzing...</span>
                    </div>
                  ) : aiInsight ? (
                    <div className="space-y-2">
                      <p className="text-xs text-gray-300 leading-relaxed">{aiInsight.significance}</p>
                      <p className="text-xs text-gray-400 italic">{aiInsight.historicalContext}</p>
                      <div className="flex flex-wrap gap-1 mt-2">
                        {aiInsight.priceDrivers?.slice(0, 3).map((driver, i) => (
                          <span key={i} className="px-1.5 py-0.5 rounded text-[10px] bg-green-500/20 text-green-300">
                            {driver}
                          </span>
                        ))}
                      </div>
                      <p className="text-xs text-yellow-300 mt-2 font-medium">{aiInsight.investmentOutlook}</p>
                    </div>
                  ) : (
                    <p className="text-xs text-gray-400 text-center py-2">Click to analyze</p>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
