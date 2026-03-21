import { Badge } from '@/components/ui/badge';

interface AssetProfileTableProps {
  symbol: string;
  assetClass: string;
  assetType: string;
  assetSubclass?: string;
  instrumentType?: string;
  publisher?: string;
  era?: string;
  eraDisplay?: string;
  year?: number;
  series?: string;
  issueNumber?: number;
  gradeLabel?: string;
  gradeValue?: number | null;
  isKey?: boolean;
  keyReason?: string | null;
  scarcityTier?: string;
  marketCap?: number;
  high52Week?: number;
  low52Week?: number;
  liquidityScore?: number;
  volatility?: number;
  creatorDisplay?: string;
}

export function AssetProfileTable({
  symbol,
  assetClass,
  assetType,
  assetSubclass,
  instrumentType,
  publisher,
  era,
  eraDisplay,
  year,
  series,
  issueNumber,
  gradeLabel,
  gradeValue,
  isKey,
  keyReason,
  scarcityTier,
  marketCap,
  high52Week,
  low52Week,
  liquidityScore,
  volatility,
  creatorDisplay
}: AssetProfileTableProps) {
  const rows = [
    { label: 'Symbol', value: symbol, mono: true },
    assetClass && { label: 'Asset Class', value: assetClass },
    assetSubclass && { label: 'Subclass', value: assetSubclass.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase()) },
    instrumentType && { label: 'Instrument Type', value: instrumentType.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()) },
    assetType && { label: 'Type', value: assetType },
    publisher && { label: 'Publisher', value: publisher },
    series && { label: 'Series', value: series },
    issueNumber && { label: 'Issue #', value: `#${issueNumber}`, mono: true },
    (eraDisplay || era) && { label: 'Era', value: eraDisplay || (era ? era.charAt(0).toUpperCase() + era.slice(1) : '') },
    year && { label: 'Year', value: String(year), mono: true },
    gradeLabel && { label: 'Grade', value: gradeValue ? `${gradeLabel} (${gradeValue})` : gradeLabel },
    scarcityTier && { label: 'Scarcity', value: scarcityTier.charAt(0).toUpperCase() + scarcityTier.slice(1), badge: true },
    creatorDisplay && { label: 'Creator(s)', value: creatorDisplay, color: creatorDisplay.includes('Unresolved') ? 'amber' : undefined },
    marketCap !== undefined && { label: 'Market Cap', value: `$${(marketCap / 1000000).toFixed(1)}M`, mono: true },
    high52Week !== undefined && { label: '52W High', value: `$${high52Week.toFixed(2)}`, mono: true, color: 'green' },
    low52Week !== undefined && { label: '52W Low', value: `$${low52Week.toFixed(2)}`, mono: true, color: 'red' },
    liquidityScore !== undefined && { label: 'Liquidity', value: `${(liquidityScore * 100).toFixed(0)}%`, mono: true },
    volatility !== undefined && { label: 'Volatility', value: `${(volatility * 100).toFixed(1)}%`, mono: true },
  ].filter(Boolean) as Array<{ label: string; value: string; mono?: boolean; badge?: boolean; color?: string }>;

  return (
    <div 
      className="rounded-lg p-6"
      style={{ backgroundColor: '#0A0C10', border: '1px solid #1f2937' }}
    >
      <h3 className="text-lg text-white mb-4">
        Asset Profile
      </h3>

      {isKey && keyReason && (
        <div className="mb-4 p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg">
          <div className="flex items-center gap-2 mb-1">
            <Badge className="bg-amber-500 text-black text-xs">KEY ISSUE</Badge>
          </div>
          <p className="text-sm text-amber-200">{keyReason}</p>
        </div>
      )}

      <div className="space-y-0">
        {rows.map((row, idx) => (
          <div
            key={row.label}
            className={`flex items-center justify-between py-2.5 ${
              idx !== rows.length - 1 ? 'border-b border-gray-800' : ''
            }`}
          >
            <span className="text-sm text-gray-400">{row.label}</span>
            {row.badge ? (
              <Badge variant="outline" className="text-xs">{row.value}</Badge>
            ) : (
              <span
                className={`text-sm ${
                  row.color === 'green' ? 'text-green-400' :
                  row.color === 'red' ? 'text-red-400' :
                  row.color === 'amber' ? 'text-amber-400' :
                  'text-white'
                } ${row.mono ? 'font-mono' : ''}`}
              >
                {row.value}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
