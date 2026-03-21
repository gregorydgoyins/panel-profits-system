import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { 
  Grid3X3,
  Layers,
  User,
  AlertTriangle,
  HelpCircle,
  CheckCircle,
  XCircle,
  Minus,
  GitCompare,
  ArrowRight
} from 'lucide-react';

interface ComponentData {
  rawValue: number | null;
  normalizedValue: number | null;
  disagreement: number | null;
  variance: number | null;
  status: 'available' | 'high_disagreement' | 'incomplete' | 'structurally_unknowable' | 'missing';
  uncertaintyLabel: string | null;
}

interface AnchorProfile {
  anchorId: string;
  anchorType: string;
  components: Record<string, ComponentData>;
  gaps?: { component: string; reason: string }[];
  unknowables?: { component: string; reason: string }[];
  strengths?: { component: string; value: number }[];
}

interface InterpretationData {
  phase: number;
  isolationMarker: string;
  constraints: {
    noComposites: boolean;
    noTotals: boolean;
    noAverages: boolean;
    noExport: boolean;
    noPricingFeed: boolean;
    noGovernanceFeed: boolean;
    adminOnly: boolean;
  };
  componentOrder: string[];
  anchors: { name: string; type: string; id: string }[];
  matrix: Record<string, AnchorProfile>;
  componentView: Record<string, Array<ComponentData & { anchorName: string; anchorType: string }>>;
  anchorView: Record<string, AnchorProfile>;
  designTone: {
    institutional: boolean;
    forensic: boolean;
    calm: boolean;
    noPersuasion: boolean;
  };
  note: string;
}

const COMPONENT_LABELS: Record<string, string> = {
  publishing_power: 'Publishing Power',
  media_power: 'Media Power',
  licensing_power: 'Licensing Power',
  gaming_power: 'Gaming Power',
  international_power: 'International Power',
  longevity: 'Longevity',
  rights_clarity: 'Rights Clarity',
  scarcity_uniqueness: 'Scarcity/Uniqueness',
};

const StatusBadge = ({ status, label }: { status: string; label: string | null }) => {
  switch (status) {
    case 'available':
      return null;
    case 'high_disagreement':
      return (
        <Badge variant="outline" className="text-amber-400 border-amber-400/50 text-xs">
          <AlertTriangle className="w-3 h-3 mr-1" />
          High disagreement
        </Badge>
      );
    case 'incomplete':
      return (
        <Badge variant="outline" className="text-zinc-400 border-zinc-500/50 text-xs">
          <Minus className="w-3 h-3 mr-1" />
          Evidence incomplete
        </Badge>
      );
    case 'structurally_unknowable':
      return (
        <Badge variant="outline" className="text-red-400 border-red-500/50 text-xs">
          <XCircle className="w-3 h-3 mr-1" />
          Structurally not applicable
        </Badge>
      );
    case 'missing':
      return (
        <Badge variant="outline" className="text-zinc-500 border-zinc-600/50 text-xs">
          <HelpCircle className="w-3 h-3 mr-1" />
          No data
        </Badge>
      );
    default:
      return null;
  }
};

const StatusIcon = ({ status }: { status: string }) => {
  switch (status) {
    case 'available':
      return <CheckCircle className="w-4 h-4 text-emerald-500" />;
    case 'high_disagreement':
      return <AlertTriangle className="w-4 h-4 text-amber-400" />;
    case 'incomplete':
      return <Minus className="w-4 h-4 text-zinc-400" />;
    case 'structurally_unknowable':
      return <XCircle className="w-4 h-4 text-red-400" />;
    case 'missing':
      return <HelpCircle className="w-4 h-4 text-zinc-500" />;
    default:
      return <HelpCircle className="w-4 h-4 text-zinc-500" />;
  }
};

const STATUS_LABELS: Record<string, string> = {
  available: 'Evidence available',
  high_disagreement: 'Sources disagree',
  incomplete: 'Incomplete',
  structurally_unknowable: 'Not applicable',
  missing: 'No data',
};

const CellValue = ({ data }: { data: ComponentData }) => {
  return (
    <div className="text-center py-2 flex flex-col items-center gap-1">
      <StatusIcon status={data.status} />
      <div className="text-xs text-zinc-400">{STATUS_LABELS[data.status] || 'Unknown'}</div>
      {data.uncertaintyLabel && data.status !== 'available' && (
        <div className="text-xs text-zinc-500 italic max-w-[100px] truncate" title={data.uncertaintyLabel}>
          {data.uncertaintyLabel}
        </div>
      )}
    </div>
  );
};

const MatrixView = ({ data }: { data: InterpretationData }) => {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-zinc-700">
            <th className="text-left p-3 text-zinc-400 font-normal text-sm sticky left-0 bg-zinc-900">
              Anchor
            </th>
            {data.componentOrder.map((comp) => (
              <th key={comp} className="text-center p-3 text-zinc-400 font-normal text-xs min-w-[120px]">
                {COMPONENT_LABELS[comp] || comp}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.anchors.map((anchor) => {
            const profile = data.matrix[anchor.name];
            return (
              <tr key={anchor.id} className="border-b border-zinc-800 hover:bg-zinc-800/30">
                <td className="p-3 sticky left-0 bg-zinc-900">
                  <div className="font-medium text-zinc-200">{anchor.name}</div>
                  <div className="text-xs text-zinc-500">{anchor.type}</div>
                </td>
                {data.componentOrder.map((comp) => {
                  const compData = profile?.components[comp];
                  return (
                    <td key={comp} className="p-2 border-l border-zinc-800">
                      {compData ? (
                        <CellValue data={compData} />
                      ) : (
                        <div className="text-center text-zinc-600">—</div>
                      )}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="mt-4 p-3 bg-zinc-800/50 rounded text-xs text-zinc-500">
        No totals. No averages. No composite scores. Human interpretation only.
      </div>
    </div>
  );
};

const ComponentCentricView = ({ data }: { data: InterpretationData }) => {
  const [selectedComponent, setSelectedComponent] = useState(data.componentOrder[0]);
  const componentData = data.componentView[selectedComponent] || [];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <label className="text-sm text-zinc-400">Select Component:</label>
        <Select value={selectedComponent} onValueChange={setSelectedComponent}>
          <SelectTrigger className="w-64 bg-zinc-800 border-zinc-700">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {data.componentOrder.map((comp) => (
              <SelectItem key={comp} value={comp}>
                {COMPONENT_LABELS[comp] || comp}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Card className="bg-zinc-900 border-zinc-700">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg text-zinc-200">
            {COMPONENT_LABELS[selectedComponent]} — All Anchors
          </CardTitle>
          <p className="text-xs text-zinc-500">Unsorted. No ranking implied.</p>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3">
            {componentData.map((item) => {
              const bgOpacity = item.status === 'available' ? 'bg-zinc-800' :
                               item.status === 'high_disagreement' ? 'bg-amber-900/20' :
                               item.status === 'structurally_unknowable' ? 'bg-red-900/10' :
                               'bg-zinc-800/50';
              return (
                <div key={item.anchorName} className={`p-4 rounded ${bgOpacity} border border-zinc-700`}>
                  <div className="flex justify-between items-center">
                    <div>
                      <div className="font-medium text-zinc-200">{item.anchorName}</div>
                      <div className="text-xs text-zinc-500">{item.anchorType}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusIcon status={item.status} />
                      <span className="text-sm text-zinc-400">{STATUS_LABELS[item.status]}</span>
                    </div>
                  </div>
                  {item.uncertaintyLabel && item.status !== 'available' && (
                    <div className="mt-2 text-xs text-zinc-500 italic">{item.uncertaintyLabel}</div>
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

const AnchorCentricView = ({ data }: { data: InterpretationData }) => {
  const [selectedAnchor, setSelectedAnchor] = useState(data.anchors[0]?.name || '');
  const anchorProfile = data.anchorView[selectedAnchor];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <label className="text-sm text-zinc-400">Select Anchor:</label>
        <Select value={selectedAnchor} onValueChange={setSelectedAnchor}>
          <SelectTrigger className="w-64 bg-zinc-800 border-zinc-700">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {data.anchors.map((anchor) => (
              <SelectItem key={anchor.id} value={anchor.name}>
                {anchor.name} ({anchor.type})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {anchorProfile && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card className="bg-zinc-900 border-zinc-700">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg text-zinc-200 flex items-center gap-2">
                <User className="w-5 h-5" />
                {selectedAnchor}
              </CardTitle>
              <p className="text-xs text-zinc-500">{anchorProfile.anchorType}</p>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {data.componentOrder.map((comp) => {
                  const compData = anchorProfile.components[comp];
                  if (!compData) return null;
                  
                  return (
                    <div key={comp} className="flex justify-between items-center py-2 border-b border-zinc-800 last:border-0">
                      <div className="text-sm text-zinc-300">{COMPONENT_LABELS[comp]}</div>
                      <div className="flex items-center gap-2">
                        <StatusIcon status={compData.status} />
                        <span className="text-xs text-zinc-400">{STATUS_LABELS[compData.status]}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <div className="space-y-4">
            {anchorProfile.strengths && anchorProfile.strengths.length > 0 && (
              <Card className="bg-zinc-900 border-zinc-700">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-zinc-400 flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-400" />
                    Notable Evidence Available
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-1">
                    {anchorProfile.strengths.map((s) => (
                      <li key={s.component} className="text-sm text-emerald-300 flex items-center gap-2">
                        <CheckCircle className="w-3 h-3" />
                        {COMPONENT_LABELS[s.component]}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}

            {anchorProfile.gaps && anchorProfile.gaps.length > 0 && (
              <Card className="bg-zinc-900 border-zinc-700">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-zinc-400 flex items-center gap-2">
                    <Minus className="w-4 h-4 text-zinc-400" />
                    Gaps (evidence incomplete)
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-1">
                    {anchorProfile.gaps.map((g) => (
                      <li key={g.component} className="text-sm text-zinc-400">
                        {COMPONENT_LABELS[g.component]}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}

            {anchorProfile.unknowables && anchorProfile.unknowables.length > 0 && (
              <Card className="bg-zinc-900 border-red-900/30">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-zinc-400 flex items-center gap-2">
                    <XCircle className="w-4 h-4 text-red-400" />
                    Structurally Unknowable
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2">
                    {anchorProfile.unknowables.map((u) => (
                      <li key={u.component} className="text-sm">
                        <div className="text-zinc-300">{COMPONENT_LABELS[u.component]}</div>
                        <div className="text-xs text-zinc-500 italic">{u.reason}</div>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

interface ComparisonResult {
  anchorA: { status: string; reason: string | null };
  anchorB: { status: string; reason: string | null };
  callout: string | null;
}

interface ComparisonData {
  phase: number;
  isolationMarker: string;
  anchorA: { id: string; name: string; type: string };
  anchorB: { id: string; name: string; type: string };
  componentOrder: string[];
  comparison: Record<string, ComparisonResult>;
  note: string;
}

const CompareView = ({ anchors }: { anchors: { name: string; type: string; id: string }[] }) => {
  const [selectedA, setSelectedA] = useState(anchors[0]?.id || '');
  const [selectedB, setSelectedB] = useState(anchors[1]?.id || '');

  const { data: comparisonData, isLoading, error } = useQuery<ComparisonData>({
    queryKey: ['anchor-comparison', selectedA, selectedB],
    queryFn: async () => {
      if (!selectedA || !selectedB || selectedA === selectedB) return null;
      const res = await fetch(`/api/admin/anchors/compare-qualitative?anchorA=${selectedA}&anchorB=${selectedB}`, {
        headers: { 'X-AVE-Admin-Override': 'true' },
      });
      if (!res.ok) throw new Error('Failed to fetch comparison');
      return res.json();
    },
    enabled: !!selectedA && !!selectedB && selectedA !== selectedB,
  });

  const anchorAName = anchors.find(a => a.id === selectedA)?.name || 'Anchor A';
  const anchorBName = anchors.find(a => a.id === selectedB)?.name || 'Anchor B';

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          <label className="text-sm text-zinc-400">Anchor A:</label>
          <Select value={selectedA} onValueChange={setSelectedA}>
            <SelectTrigger className="w-48 bg-zinc-800 border-zinc-700">
              <SelectValue placeholder="Select anchor" />
            </SelectTrigger>
            <SelectContent>
              {anchors.map((anchor) => (
                <SelectItem key={anchor.id} value={anchor.id} disabled={anchor.id === selectedB}>
                  {anchor.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <ArrowRight className="w-5 h-5 text-zinc-600" />

        <div className="flex items-center gap-2">
          <label className="text-sm text-zinc-400">Anchor B:</label>
          <Select value={selectedB} onValueChange={setSelectedB}>
            <SelectTrigger className="w-48 bg-zinc-800 border-zinc-700">
              <SelectValue placeholder="Select anchor" />
            </SelectTrigger>
            <SelectContent>
              {anchors.map((anchor) => (
                <SelectItem key={anchor.id} value={anchor.id} disabled={anchor.id === selectedA}>
                  {anchor.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {selectedA === selectedB && (
        <div className="p-4 bg-zinc-800/50 rounded border border-zinc-700 text-zinc-400 text-sm">
          Select two different anchors to compare.
        </div>
      )}

      {isLoading && (
        <div className="p-4 text-zinc-400">Loading comparison...</div>
      )}

      {error && (
        <div className="p-4 text-red-400">Error loading comparison data.</div>
      )}

      {comparisonData && (
        <Card className="bg-zinc-900 border-zinc-700">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg text-zinc-200">
              Side-by-Side Comparison
            </CardTitle>
            <p className="text-xs text-zinc-500">
              No ranking. No winner. Qualitative status only.
            </p>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {comparisonData.componentOrder.map((comp) => {
                const result = comparisonData.comparison[comp];
                if (!result) return null;

                return (
                  <div key={comp} className="p-4 bg-zinc-800/50 rounded border border-zinc-700">
                    <div className="font-medium text-zinc-200 mb-3">
                      {COMPONENT_LABELS[comp] || comp}
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4 mb-3">
                      <div className="p-3 bg-zinc-900 rounded border border-zinc-700">
                        <div className="text-xs text-zinc-500 mb-1">{anchorAName}</div>
                        <div className="flex items-center gap-2">
                          <StatusIcon status={result.anchorA.status} />
                          <span className="text-sm text-zinc-300">
                            {STATUS_LABELS[result.anchorA.status] || result.anchorA.status}
                          </span>
                        </div>
                        {result.anchorA.reason && result.anchorA.status !== 'available' && (
                          <div className="text-xs text-zinc-500 mt-1 italic">{result.anchorA.reason}</div>
                        )}
                      </div>

                      <div className="p-3 bg-zinc-900 rounded border border-zinc-700">
                        <div className="text-xs text-zinc-500 mb-1">{anchorBName}</div>
                        <div className="flex items-center gap-2">
                          <StatusIcon status={result.anchorB.status} />
                          <span className="text-sm text-zinc-300">
                            {STATUS_LABELS[result.anchorB.status] || result.anchorB.status}
                          </span>
                        </div>
                        {result.anchorB.reason && result.anchorB.status !== 'available' && (
                          <div className="text-xs text-zinc-500 mt-1 italic">{result.anchorB.reason}</div>
                        )}
                      </div>
                    </div>

                    {result.callout && (
                      <div className="text-xs text-indigo-300 bg-indigo-900/20 px-3 py-2 rounded border border-indigo-800/30">
                        {result.callout}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-6 p-3 bg-zinc-800/30 rounded text-xs text-zinc-500 border border-zinc-700/50">
              This comparison shows evidence status only. Draw your own conclusions.
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default function AnchorInterpretation() {
  const { data, isLoading, error } = useQuery<InterpretationData>({
    queryKey: ['anchor-interpretation'],
    queryFn: async () => {
      const res = await fetch('/api/admin/anchors/interpretation', {
        headers: { 'X-AVE-Admin-Override': 'true' },
      });
      if (!res.ok) throw new Error('Failed to fetch interpretation data');
      return res.json();
    },
  });

  if (isLoading) {
    return (
      <div className="p-8 text-zinc-400">
        Loading anchor interpretation data...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-8 text-red-400">
        Error loading interpretation data. Admin access required.
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-6">
      <div className="max-w-7xl mx-auto">
        <header className="mb-8">
          <h1 className="text-2xl font-light text-zinc-100 mb-2">
            Anchor Interpretation
          </h1>
          <p className="text-sm text-zinc-500">
            Phase 6–7 — Human-only comparison. No synthesis. No composite scores. No rankings.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant="outline" className="text-zinc-500 border-zinc-700 text-xs">
              Admin Only
            </Badge>
            <Badge variant="outline" className="text-zinc-500 border-zinc-700 text-xs">
              No Export
            </Badge>
            <Badge variant="outline" className="text-zinc-500 border-zinc-700 text-xs">
              No Pricing Feed
            </Badge>
            <Badge variant="outline" className="text-zinc-500 border-zinc-700 text-xs">
              No Governance Feed
            </Badge>
          </div>
        </header>

        <Tabs defaultValue="matrix" className="space-y-6">
          <TabsList className="bg-zinc-900 border border-zinc-700">
            <TabsTrigger value="matrix" className="data-[state=active]:bg-zinc-800">
              <Grid3X3 className="w-4 h-4 mr-2" />
              Matrix
            </TabsTrigger>
            <TabsTrigger value="component" className="data-[state=active]:bg-zinc-800">
              <Layers className="w-4 h-4 mr-2" />
              By Component
            </TabsTrigger>
            <TabsTrigger value="anchor" className="data-[state=active]:bg-zinc-800">
              <User className="w-4 h-4 mr-2" />
              By Anchor
            </TabsTrigger>
            <TabsTrigger value="compare" className="data-[state=active]:bg-zinc-800">
              <GitCompare className="w-4 h-4 mr-2" />
              Compare
            </TabsTrigger>
          </TabsList>

          <TabsContent value="matrix">
            <Card className="bg-zinc-900 border-zinc-700">
              <CardHeader>
                <CardTitle className="text-lg text-zinc-200">
                  Anchor × Component Matrix
                </CardTitle>
                <p className="text-xs text-zinc-500">
                  Compare without synthesis. Each cell shows normalized value, raw value, and uncertainty status.
                </p>
              </CardHeader>
              <CardContent>
                <MatrixView data={data} />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="component">
            <ComponentCentricView data={data} />
          </TabsContent>

          <TabsContent value="anchor">
            <AnchorCentricView data={data} />
          </TabsContent>

          <TabsContent value="compare">
            <CompareView anchors={data.anchors} />
          </TabsContent>
        </Tabs>

        <footer className="mt-8 p-4 bg-zinc-900/50 rounded border border-zinc-800 text-xs text-zinc-500">
          <p className="mb-2">
            <strong>Design Intent:</strong> Institutional. Forensic. Calm. No persuasion.
          </p>
          <p>
            This interface exists to let humans answer questions like: "In what ways is Batman stronger than Spider-Man, and in what ways is he not?" — Not: "Which is bigger?"
          </p>
        </footer>
      </div>
    </div>
  );
}
