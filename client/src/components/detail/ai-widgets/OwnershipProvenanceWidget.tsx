import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Crown, Clock, Award, Sparkles, AlertCircle } from 'lucide-react';

interface ProvenanceEvent {
  year: string;
  event: string;
  significance: string;
}

interface NotableOwner {
  name: string;
  role: string;
  period: string;
  impact: string;
}

interface OwnershipProvenanceData {
  provenanceScore: number;
  provenanceEvents: ProvenanceEvent[];
  notableOwners: NotableOwner[];
  authenticityFactors: string[];
  collectingHistory: string;
  valuePremium: string;
  recommendation: string;
}

interface OwnershipProvenanceWidgetProps {
  comicData: {
    title: string;
    publisher?: string;
    year?: number;
  };
}

export default function OwnershipProvenanceWidget({ comicData }: OwnershipProvenanceWidgetProps) {
  const [data, setData] = useState<OwnershipProvenanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const fetchProvenance = async () => {
      try {
        setError(false);
        const res = await fetch('/api/ai/detail/ownership-provenance', {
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
        console.error('Failed to fetch provenance:', err);
        setError(true);
      } finally {
        setLoading(false);
      }
    };
    fetchProvenance();
  }, [comicData.title]);

  if (loading) {
    return (
      <Card className="!bg-[#1A1F2E]">
        <CardHeader>
          <CardTitle className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <Crown className="w-5 h-5 text-amber-400" />
            Ownership & Provenance
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-4">
            <div className="h-16 bg-muted rounded" />
            <div className="h-32 bg-muted rounded" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error || !data) {
    return (
      <Card className="!bg-[#1A1F2E] border-amber-500/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <Crown className="w-5 h-5 text-amber-400" />
            Ownership & Provenance
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3 text-muted-foreground">
            <AlertCircle className="w-5 h-5" />
            <p style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
              Unable to load provenance data. The AI service may be temporarily unavailable.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="!bg-[#1A1F2E] border-amber-500/20">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <Crown className="w-5 h-5 text-amber-400" />
            Ownership & Provenance
          </CardTitle>
          <Badge variant="outline" className="bg-amber-500/10 text-amber-400 border-amber-500/30" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <Sparkles className="w-3 h-3 mr-1" />
            Heritage
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex items-center justify-between bg-muted/30 rounded-lg p-4">
          <div>
            <p className="text-sm text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Provenance Score</p>
            <p className="text-3xl text-amber-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
              {data.provenanceScore}/100
            </p>
          </div>
          <div className="text-right">
            <p className="text-sm text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Value Premium</p>
            <p className="text-lg text-green-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{data.valuePremium}</p>
          </div>
        </div>

        <div>
          <h4 className="text-sm text-muted-foreground mb-3 flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <Clock className="w-4 h-4" /> Provenance Timeline
          </h4>
          <div className="space-y-3">
            {data.provenanceEvents.map((event, idx) => (
              <div key={idx} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <div className="w-3 h-3 rounded-full bg-amber-400" />
                  {idx < data.provenanceEvents.length - 1 && (
                    <div className="w-0.5 h-full bg-amber-400/30" />
                  )}
                </div>
                <div className="flex-1 pb-3">
                  <p className="text-xs text-amber-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{event.year}</p>
                  <p className="text-sm text-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{event.event}</p>
                  <p className="text-xs text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{event.significance}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {data.notableOwners.length > 0 && (
          <div>
            <h4 className="text-sm text-muted-foreground mb-3 flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
              <Award className="w-4 h-4" /> Notable Ownership
            </h4>
            <div className="space-y-2">
              {data.notableOwners.map((owner, idx) => (
                <div key={idx} className="bg-amber-500/5 border border-amber-500/20 rounded-lg p-3">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm text-amber-300" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{owner.name}</span>
                    <Badge variant="outline" className="text-xs" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{owner.role}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{owner.period}</p>
                  <p className="text-xs text-foreground/70 mt-1" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{owner.impact}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div>
          <h4 className="text-sm text-muted-foreground mb-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Authenticity Factors</h4>
          <div className="flex flex-wrap gap-2">
            {data.authenticityFactors.map((factor, idx) => (
              <Badge key={idx} variant="outline" className="bg-amber-500/10 text-amber-300 border-amber-500/30" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
                {factor}
              </Badge>
            ))}
          </div>
        </div>

        <div className="bg-muted/30 rounded-lg p-3">
          <h4 className="text-sm text-muted-foreground mb-1" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Collecting History</h4>
          <p className="text-sm text-foreground/80" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{data.collectingHistory}</p>
        </div>

        <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-3">
          <p className="text-sm text-amber-300" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{data.recommendation}</p>
        </div>
      </CardContent>
    </Card>
  );
}
