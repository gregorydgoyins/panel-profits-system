import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Award, TrendingUp, DollarSign, Sparkles, AlertCircle } from 'lucide-react';

interface GradeValue {
  grade: number;
  label: string;
  estimatedValue: number;
  percentageOfTop: number;
  liquidity: string;
}

interface GradeImpactAnalysisData {
  currentGradeEstimate: number;
  gradeValues: GradeValue[];
  gradeMultipliers: { from: string; to: string; multiplier: number }[];
  gradingRecommendation: string;
  optimalGradeToTarget: number;
  submissionROI: string;
  gradeDistribution: { grade: string; percentage: number }[];
}

interface GradeImpactAnalysisWidgetProps {
  comicData: {
    title: string;
    currentPrice?: number;
  };
}

export default function GradeImpactAnalysisWidget({ comicData }: GradeImpactAnalysisWidgetProps) {
  const [data, setData] = useState<GradeImpactAnalysisData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const fetchGradeImpact = async () => {
      try {
        setError(false);
        const res = await fetch('/api/ai/detail/grade-impact-analysis', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(comicData)
        });
        const result = await res.json();
        if (result.success && result.data) {
          setData(result.data);
        } else {
          setError(true);
        }
      } catch (err) {
        console.error('Failed to fetch grade impact:', err);
        setError(true);
      } finally {
        setLoading(false);
      }
    };
    fetchGradeImpact();
  }, [comicData.title]);

  const getGradeColor = (grade: number) => {
    if (grade >= 9.0) return 'text-emerald-400';
    if (grade >= 7.0) return 'text-blue-400';
    if (grade >= 5.0) return 'text-yellow-400';
    return 'text-red-400';
  };

  if (loading) {
    return (
      <Card className="!bg-[#1A1F2E]">
        <CardHeader>
          <CardTitle className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <Award className="w-5 h-5 text-yellow-400" />
            Grade Impact Analysis
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-4">
            <div className="h-24 bg-muted rounded" />
            <div className="h-32 bg-muted rounded" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error || !data) {
    return (
      <Card className="!bg-[#1A1F2E] border-yellow-500/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <Award className="w-5 h-5 text-yellow-400" />
            Grade Impact Analysis
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3 text-muted-foreground">
            <AlertCircle className="w-5 h-5" />
            <p style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
              Unable to load grade analysis. The AI service may be temporarily unavailable.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="!bg-[#1A1F2E] border-yellow-500/20">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <Award className="w-5 h-5 text-yellow-400" />
            Grade Impact Analysis
          </CardTitle>
          <Badge variant="outline" className="bg-yellow-500/10 text-yellow-400 border-yellow-500/30" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <Sparkles className="w-3 h-3 mr-1" />
            CGC/CBCS
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-muted/30 rounded-lg p-4 text-center">
            <p className="text-sm text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Current Grade Est.</p>
            <p className={`text-3xl ${getGradeColor(data.currentGradeEstimate)}`} style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
              {data.currentGradeEstimate.toFixed(1)}
            </p>
          </div>
          <div className="bg-muted/30 rounded-lg p-4 text-center">
            <p className="text-sm text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Optimal Target</p>
            <p className={`text-3xl ${getGradeColor(data.optimalGradeToTarget)}`} style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
              {data.optimalGradeToTarget.toFixed(1)}
            </p>
          </div>
        </div>

        <div>
          <h4 className="text-sm text-muted-foreground mb-3" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Value by Grade</h4>
          <div className="space-y-2">
            {data.gradeValues.map((gv, idx) => (
              <div key={idx} className="bg-muted/20 rounded-lg p-3">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className={`text-lg font-medium ${getGradeColor(gv.grade)}`} style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
                      {gv.grade.toFixed(1)}
                    </span>
                    <span className="text-xs text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{gv.label}</span>
                  </div>
                  <span className="text-sm text-green-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
                    ${gv.estimatedValue.toFixed(2)}
                  </span>
                </div>
                <div className="h-2 bg-muted rounded-full overflow-hidden mb-1">
                  <div 
                    className="h-full bg-gradient-to-r from-yellow-500 to-green-500"
                    style={{ width: `${gv.percentageOfTop}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{gv.percentageOfTop}% of top grade</span>
                  <Badge variant="outline" className="text-xs" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{gv.liquidity}</Badge>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h4 className="text-sm text-muted-foreground mb-2 flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <TrendingUp className="w-4 h-4" /> Grade Multipliers
          </h4>
          <div className="grid grid-cols-2 gap-2">
            {data.gradeMultipliers.map((gm, idx) => (
              <div key={idx} className="bg-muted/20 rounded p-2 text-center">
                <span className="text-xs text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{gm.from} → {gm.to}</span>
                <p className="text-sm text-green-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{gm.multiplier}x</p>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h4 className="text-sm text-muted-foreground mb-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Census Distribution</h4>
          <div className="flex gap-1 items-end h-16">
            {data.gradeDistribution.map((gd, idx) => (
              <div key={idx} className="flex-1 flex flex-col items-center">
                <div 
                  className="w-full bg-gradient-to-t from-yellow-500 to-yellow-300 rounded-t"
                  style={{ height: `${gd.percentage * 1.5}px`, minHeight: '4px' }}
                />
                <span className="text-xs text-muted-foreground mt-1" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{gd.grade}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-lg p-3">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-sm text-yellow-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Submission ROI</h4>
            <Badge variant="outline" className="bg-green-500/10 text-green-400 border-green-500/30" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
              <DollarSign className="w-3 h-3 mr-1" />
              {data.submissionROI}
            </Badge>
          </div>
          <p className="text-sm text-foreground/80" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{data.gradingRecommendation}</p>
        </div>
      </CardContent>
    </Card>
  );
}
