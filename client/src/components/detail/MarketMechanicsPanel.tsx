interface MarketMechanicsPanelProps {
  metrics: {
    label: string;
    value: string;
    sublabel?: string;
  }[];
  title?: string;
}

export function MarketMechanicsPanel({ metrics, title = 'Market Mechanics' }: MarketMechanicsPanelProps) {
  return (
    <div className="section-card p-4">
      <div className="mb-4">
        <span className="text-xs text-white/50 uppercase tracking-wider">{title}</span>
      </div>
      
      <div className="space-y-0">
        {metrics.map((metric, idx) => (
          <div key={idx} className="metric-row">
            <div className="flex flex-col">
              <span className="metric-label">{metric.label}</span>
              {metric.sublabel && (
                <span className="text-[10px] text-white/30 mt-0.5">{metric.sublabel}</span>
              )}
            </div>
            <span className="metric-value">{metric.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
