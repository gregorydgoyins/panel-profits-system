interface NarrativePoint {
  text: string;
}

interface NarrativeContextRibbonProps {
  title?: string;
  points: NarrativePoint[];
}

export function NarrativeContextRibbon({ 
  title = 'Value Rationale', 
  points 
}: NarrativeContextRibbonProps) {
  if (points.length === 0) return null;

  return (
    <div className="section-card p-4">
      <div className="mb-3">
        <span className="text-xs text-white/50 uppercase tracking-wider">{title}</span>
      </div>
      
      <div className="space-y-2">
        {points.slice(0, 5).map((point, idx) => (
          <div key={idx} className="flex items-start gap-2">
            <span className="text-white/30 text-xs mt-0.5">•</span>
            <p className="text-sm text-white/70 leading-relaxed">{point.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
