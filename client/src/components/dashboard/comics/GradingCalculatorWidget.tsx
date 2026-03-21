import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Calculator, Star } from 'lucide-react';
import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';

const GRADE_MULTIPLIERS: Record<string, number> = {
  '10.0': 15.0,
  '9.9': 10.0,
  '9.8': 6.0,
  '9.6': 4.0,
  '9.4': 3.0,
  '9.2': 2.5,
  '9.0': 2.0,
  '8.5': 1.6,
  '8.0': 1.4,
  '7.5': 1.2,
  '7.0': 1.0,
  '6.5': 0.85,
  '6.0': 0.7,
  '5.0': 0.5,
  '4.0': 0.35,
  '3.0': 0.25,
  '2.0': 0.15,
  '1.0': 0.08,
};

const GRADES = Object.keys(GRADE_MULTIPLIERS);

export function GradingCalculatorWidget() {
  const { data } = useQuery<{ success: boolean; data: any[] }>({
    queryKey: ['/api/assets/trending?limit=1'],
    refetchInterval: 60000
  });

  const asset = data?.data?.[0];
  const supabasePrice = asset?.currentPrice || 500;
  const assetName = asset?.displayName || 'Selected Comic';
  
  const [baseValue, setBaseValue] = useState(supabasePrice);
  const [selectedGrade, setSelectedGrade] = useState('9.0');

  useEffect(() => {
    if (supabasePrice) {
      setBaseValue(Math.round(supabasePrice / GRADE_MULTIPLIERS['9.0']));
    }
  }, [supabasePrice]);

  const calculateValue = (grade: string) => {
    return baseValue * (GRADE_MULTIPLIERS[grade] || 1);
  };

  const getGradeColor = (grade: string) => {
    const numGrade = parseFloat(grade);
    if (numGrade >= 9.8) return 'text-purple-500';
    if (numGrade >= 9.0) return 'text-blue-500';
    if (numGrade >= 8.0) return 'text-green-500';
    if (numGrade >= 6.0) return 'text-yellow-500';
    return 'text-red-500';
  };

  return (
    <Card className="h-full !bg-[#1A1F2E] trading-rimlight-hover overflow-hidden flex flex-col" data-testid="widget-grading-calc">
      <CardHeader className="pb-1 pt-2 px-3 space-y-0 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '16pt' }}>
            <Calculator className="h-4 w-4 text-green-500" />
            Grading Calculator
          </div>
          <Badge variant="outline" className="text-xs">
            CGC
          </Badge>
        </div>
        <p className="text-muted-foreground text-xs truncate" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
          {assetName}
        </p>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden px-3 pb-3 pt-1">
        <div className="h-full flex flex-col">
          <div className="mb-2">
            <label className="text-xs text-muted-foreground">Raw Value ($)</label>
            <input 
              type="number"
              value={baseValue}
              onChange={(e) => setBaseValue(Number(e.target.value) || 0)}
              className="w-full mt-1 px-2 py-1 bg-[#252B3C] border border-border rounded text-sm"
              style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}
            />
          </div>
          
          <div className="flex-1 overflow-y-auto pr-1">
            <div className="grid grid-cols-2 gap-1">
              {GRADES.slice(0, 12).map((grade) => {
                const value = calculateValue(grade);
                const isSelected = grade === selectedGrade;
                return (
                  <div
                    key={grade}
                    onClick={() => setSelectedGrade(grade)}
                    className={`p-1.5 rounded border cursor-pointer transition-colors ${
                      isSelected ? 'border-green-500 bg-green-500/10' : 'border-border hover:border-green-500/50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`text-xs font-medium ${getGradeColor(grade)}`}>{grade}</span>
                      {parseFloat(grade) >= 9.8 && <Star className="w-2.5 h-2.5 text-yellow-500 fill-yellow-500" />}
                    </div>
                    <span className="text-xs text-foreground">
                      ${value.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
          
          <div className="mt-2 pt-2 border-t border-border">
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Selected: {selectedGrade}</span>
              <span className="text-sm text-green-500" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
                ${calculateValue(selectedGrade).toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
