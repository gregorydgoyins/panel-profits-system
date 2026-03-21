import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { 
  ChevronDown, 
  ChevronRight, 
  AlertTriangle, 
  CheckCircle2, 
  XCircle,
  Scale,
  FileText,
  GitCompare,
  Save,
  Lock,
  Unlock,
  History,
  Edit3,
  ShieldCheck
} from 'lucide-react';

interface Publisher {
  id: string;
  display_name: string;
  slug: string;
  primary_region: string;
  ownership_type: string;
}

interface SectionEvidence {
  sectionName: string;
  rawValue: number | null;
  currency: string | null;
  normalizedScore: number | null;
  normalizationMethod: string | null;
  sourceCount: number;
  dataCompleteness: number;
  varianceAcrossSources: number | null;
  aiDisagreementScore: number | null;
  dataMissing: boolean;
}

interface PublisherEvidence {
  publisher: {
    id: string;
    displayName: string;
    slug: string;
    primaryRegion: string;
    ownershipType: string;
  };
  snapshot: {
    snapshotDate: string;
    totalSectionsPresent: number;
    totalSectionsMissing: number;
    overallDataQuality: number;
    notes: string;
  } | null;
  sections: SectionEvidence[];
  currentDecision: {
    id: string;
    tier: string;
    capMultiplier: number;
    rationale: string;
    decidedBy: string;
    decidedAt: string;
    status: string;
    lockedAt: string | null;
    lockedBy: string | null;
  } | null;
}

interface TierSimulation {
  simulation: {
    publisherId: string;
    publisherName: string;
    proposedTier: string;
    proposedCapMultiplier: number;
    currentTier: string | null;
    currentCapMultiplier: number | null;
    wouldChange: boolean;
  };
  tierOptions: {
    tier: string;
    capMultiplier: number;
    isCurrent: boolean;
    isProposed: boolean;
  }[];
  note: string;
}

interface TierDecision {
  id: string;
  publisherId: string;
  publisherName: string;
  tier: string;
  capMultiplier: number;
  rationale: string;
  decidedBy: string;
  decidedAt: string;
  status: string;
  lockedAt: string | null;
  lockedBy: string | null;
}

interface DecisionHistoryEntry {
  id: string;
  decisionId: string;
  previousValues: Record<string, unknown>;
  newValues: Record<string, unknown>;
  changeRationale: string;
  changedBy: string;
  changedAt: string;
}

interface Calibration {
  id: string;
  publisherId: string;
  publisherName: string;
  calibrationCategory: string;
  calibrationLabel: string;
  internalNotes: string | null;
  reviewedBy: string;
  reviewedAt: string;
}

const TIER_LABELS: Record<string, string> = {
  major: 'Major (×10)',
  upper_indie: 'Upper Indie (×6)',
  mid: 'Mid-Tier (×4)',
  micro: 'Micro (×3)',
};

const CALIBRATION_CATEGORIES: Record<string, { label: string; color: string; bgColor: string; description: string }> = {
  dominant_nuanced: { 
    label: 'Clearly Dominant (Nuanced)', 
    color: 'text-blue-400',
    bgColor: 'bg-blue-900/30 border-blue-700',
    description: 'Dominant in most sections, but with nuance worth noting'
  },
  surprising_strength: { 
    label: 'Surprising Strength', 
    color: 'text-amber-400',
    bgColor: 'bg-amber-900/30 border-amber-700',
    description: 'Stronger than expected in specific areas'
  },
  intentionally_undecided: { 
    label: 'Intentionally Undecided', 
    color: 'text-gray-400',
    bgColor: 'bg-gray-800/50 border-gray-600',
    description: 'Evidence insufficient or contradictory - defer decision'
  },
};

const QUICK_NOTES = [
  'Overperforms in licensing',
  'International-heavy, US-light',
  'Catalog monster, low churn',
  'Film/TV driven value',
  'Strong balance sheet, modest output',
  'Evidence contradicts reputation',
  'Data completeness too low',
  'High AI disagreement across sections',
];

const SECTION_LABELS: Record<string, string> = {
  publishing_revenue: 'Publishing Revenue',
  film_tv: 'Film & TV',
  licensing: 'Licensing',
  gaming: 'Gaming',
  international: 'International',
  catalog_depth: 'Catalog Depth',
  balance_sheet: 'Balance Sheet',
};

function NormalizedScoreBar({ score }: { score: number | null }) {
  if (score === null) return <span className="text-gray-500">—</span>;
  const percentage = Math.round(score * 100);
  const bgColor = score >= 0.7 ? 'bg-green-500' : score >= 0.4 ? 'bg-yellow-500' : 'bg-red-500';
  
  return (
    <div className="flex items-center gap-2">
      <div className="w-24 h-2 bg-gray-700 rounded-full overflow-hidden">
        <div className={`h-full ${bgColor}`} style={{ width: `${percentage}%` }} />
      </div>
      <span className="text-xs text-gray-400">{percentage}%</span>
    </div>
  );
}

function DisagreementIndicator({ score }: { score: number | null }) {
  if (score === null) return <span className="text-gray-500">—</span>;
  const isHigh = score > 0.7;
  const percentage = Math.round(score * 100);
  
  return (
    <div className={`flex items-center gap-1 ${isHigh ? 'text-yellow-400' : 'text-gray-400'}`}>
      {isHigh && <AlertTriangle className="w-3 h-3" />}
      <span className="text-xs">{percentage}%</span>
    </div>
  );
}

function StatusBadge({ status, lockedAt, lockedBy }: { status: string; lockedAt?: string | null; lockedBy?: string | null }) {
  if (status === 'locked') {
    return (
      <Badge className="bg-green-700 text-green-100 gap-1">
        <Lock className="w-3 h-3" />
        LOCKED
        {lockedBy && <span className="text-xs opacity-75">by {lockedBy}</span>}
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="text-yellow-400 border-yellow-400 gap-1">
      <Unlock className="w-3 h-3" />
      DRAFT
    </Badge>
  );
}

function SectionRow({ section, expanded, onToggle }: { 
  section: SectionEvidence; 
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="border-b border-gray-800 last:border-0">
      <div 
        className="flex items-center justify-between py-2 px-3 hover:bg-gray-800/50 cursor-pointer"
        onClick={onToggle}
      >
        <div className="flex items-center gap-2">
          {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          <span className="font-medium">{SECTION_LABELS[section.sectionName] || section.sectionName}</span>
          {section.dataMissing && (
            <Badge variant="destructive" className="text-xs">Missing</Badge>
          )}
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="text-sm">
              {section.rawValue !== null 
                ? `${section.currency || '$'}${section.rawValue.toLocaleString()}`
                : '—'
              }
            </div>
          </div>
          <NormalizedScoreBar score={section.normalizedScore} />
          <DisagreementIndicator score={section.aiDisagreementScore} />
        </div>
      </div>
      {expanded && (
        <div className="px-6 py-3 bg-gray-900/50 text-sm">
          <div className="grid grid-cols-3 gap-4">
            <div>
              <span className="text-gray-500">Normalization:</span>{' '}
              <span>{section.normalizationMethod || '—'}</span>
            </div>
            <div>
              <span className="text-gray-500">Sources:</span>{' '}
              <span>{section.sourceCount}</span>
            </div>
            <div>
              <span className="text-gray-500">Completeness:</span>{' '}
              <span>{Math.round((section.dataCompleteness || 0) * 100)}%</span>
            </div>
            <div>
              <span className="text-gray-500">Variance:</span>{' '}
              <span>{section.varianceAcrossSources?.toFixed(2) || '—'}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function LockConfirmDialog({ 
  decisionId, 
  onClose,
  onLocked 
}: { 
  decisionId: string;
  onClose: () => void;
  onLocked: () => void;
}) {
  const queryClient = useQueryClient();
  
  const lockMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/admin/publisher-valuations/tier-decisions/${decisionId}/lock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmLock: true, lockedBy: 'admin' }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to lock');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['publisher-evidence'] });
      queryClient.invalidateQueries({ queryKey: ['tier-decisions'] });
      onLocked();
      onClose();
    },
  });
  
  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50">
      <Card className="bg-gray-900 border-red-800 w-[480px]">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-red-400">
            <ShieldCheck className="w-6 h-6" />
            Lock Decision Permanently?
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="p-4 bg-red-900/30 border border-red-700 rounded-lg">
            <div className="font-bold text-red-400 mb-2">This action is IRREVERSIBLE</div>
            <ul className="text-sm text-gray-300 space-y-1">
              <li>• Once locked, this decision CANNOT be edited</li>
              <li>• Once locked, this decision CANNOT be deleted</li>
              <li>• The evidence snapshot will be pinned permanently</li>
              <li>• This ensures governance intent is frozen</li>
            </ul>
          </div>
          
          <div className="flex gap-3">
            <Button 
              variant="outline" 
              className="flex-1"
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button 
              variant="destructive" 
              className="flex-1 bg-red-700 hover:bg-red-600"
              onClick={() => lockMutation.mutate()}
              disabled={lockMutation.isPending}
            >
              <Lock className="w-4 h-4 mr-2" />
              {lockMutation.isPending ? 'Locking...' : 'Lock Permanently'}
            </Button>
          </div>
          
          {lockMutation.isError && (
            <div className="text-red-400 text-sm">
              Error: {(lockMutation.error as Error).message}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function DecisionHistoryView({ decisionId }: { decisionId: string }) {
  const { data, isLoading } = useQuery<{ 
    decision: { id: string; tier: string; capMultiplier: number; status: string };
    historyCount: number;
    history: DecisionHistoryEntry[];
  }>({
    queryKey: ['decision-history', decisionId],
    queryFn: async () => {
      const res = await fetch(`/api/admin/publisher-valuations/tier-decisions/${decisionId}/history`);
      if (!res.ok) throw new Error('Failed to fetch history');
      return res.json();
    },
    enabled: !!decisionId,
  });
  
  if (isLoading) {
    return <div className="animate-pulse h-32 bg-gray-800 rounded" />;
  }
  
  if (!data || data.historyCount === 0) {
    return (
      <div className="text-gray-500 text-sm p-4 text-center">
        No change history recorded
      </div>
    );
  }
  
  return (
    <div className="space-y-3">
      {data.history.map(entry => (
        <div key={entry.id} className="p-3 bg-gray-800 rounded-lg border-l-2 border-indigo-500">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-gray-400">
              {new Date(entry.changedAt).toLocaleString()} by {entry.changedBy}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <div className="text-gray-500 text-xs mb-1">Before</div>
              <div className="bg-gray-900 p-2 rounded text-red-300 font-mono text-xs">
                {JSON.stringify(entry.previousValues, null, 2)}
              </div>
            </div>
            <div>
              <div className="text-gray-500 text-xs mb-1">After</div>
              <div className="bg-gray-900 p-2 rounded text-green-300 font-mono text-xs">
                {JSON.stringify(entry.newValues, null, 2)}
              </div>
            </div>
          </div>
          <div className="mt-2 text-sm text-yellow-400">
            <span className="text-gray-500">Reason:</span> {entry.changeRationale}
          </div>
        </div>
      ))}
    </div>
  );
}

function EvidenceCard({ publisherId, onDecisionChanged }: { publisherId: string; onDecisionChanged: () => void }) {
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set());
  const [showLockDialog, setShowLockDialog] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  
  const { data: evidence, isLoading } = useQuery<PublisherEvidence>({
    queryKey: ['publisher-evidence', publisherId],
    queryFn: async () => {
      const res = await fetch(`/api/admin/publisher-valuations/publishers/${publisherId}/evidence`);
      if (!res.ok) throw new Error('Failed to fetch evidence');
      return res.json();
    },
    enabled: !!publisherId,
  });
  
  const toggleSection = (sectionName: string) => {
    setExpandedSections(prev => {
      const next = new Set(prev);
      if (next.has(sectionName)) {
        next.delete(sectionName);
      } else {
        next.add(sectionName);
      }
      return next;
    });
  };
  
  if (isLoading) {
    return <div className="animate-pulse h-64 bg-gray-800 rounded-lg" />;
  }
  
  if (!evidence) {
    return <div className="text-gray-500">Select a publisher to view evidence</div>;
  }
  
  const completeness = evidence.snapshot 
    ? Math.round((evidence.snapshot.totalSectionsPresent / 7) * 100)
    : 0;
  
  const isLocked = evidence.currentDecision?.status === 'locked';
  
  return (
    <>
      <Card className="bg-gray-900 border-gray-800">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-xl">{evidence.publisher.displayName}</CardTitle>
              <div className="flex gap-2 mt-1">
                <Badge variant="outline">{evidence.publisher.primaryRegion}</Badge>
                <Badge variant="outline">{evidence.publisher.ownershipType}</Badge>
              </div>
            </div>
            <div className="text-right">
              <div className="text-2xl font-bold">{completeness}%</div>
              <div className="text-xs text-gray-500">Data Complete</div>
            </div>
          </div>
          {evidence.currentDecision && (
            <div className={`mt-3 p-3 rounded border ${isLocked ? 'bg-green-900/20 border-green-700' : 'bg-indigo-900/30 border-indigo-700'}`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {isLocked ? (
                    <Lock className="w-4 h-4 text-green-400" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-indigo-400" />
                  )}
                  <span className="font-medium">Current Decision:</span>
                  <Badge className="bg-indigo-600">{TIER_LABELS[evidence.currentDecision.tier]}</Badge>
                  <StatusBadge 
                    status={evidence.currentDecision.status} 
                    lockedAt={evidence.currentDecision.lockedAt}
                    lockedBy={evidence.currentDecision.lockedBy}
                  />
                </div>
                <div className="flex gap-2">
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => setShowHistory(!showHistory)}
                    className="h-7 text-xs"
                  >
                    <History className="w-3 h-3 mr-1" />
                    History
                  </Button>
                  {!isLocked && (
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => setShowLockDialog(true)}
                      className="h-7 text-xs border-red-700 text-red-400 hover:bg-red-900/30"
                    >
                      <Lock className="w-3 h-3 mr-1" />
                      Lock
                    </Button>
                  )}
                </div>
              </div>
              <div className="text-sm text-gray-400 mt-2">{evidence.currentDecision.rationale}</div>
              <div className="text-xs text-gray-500 mt-1">
                by {evidence.currentDecision.decidedBy} on {new Date(evidence.currentDecision.decidedAt).toLocaleDateString()}
                {isLocked && evidence.currentDecision.lockedAt && (
                  <span className="ml-2 text-green-400">
                    • Locked {new Date(evidence.currentDecision.lockedAt).toLocaleDateString()}
                  </span>
                )}
              </div>
              
              {showHistory && evidence.currentDecision.id && (
                <div className="mt-3 pt-3 border-t border-gray-700">
                  <div className="text-sm font-medium mb-2 flex items-center gap-2">
                    <History className="w-4 h-4" />
                    Change History
                  </div>
                  <DecisionHistoryView decisionId={evidence.currentDecision.id} />
                </div>
              )}
            </div>
          )}
        </CardHeader>
        <CardContent className="p-0">
          <div className="border-t border-gray-800">
            <div className="flex items-center justify-between px-3 py-2 bg-gray-800/50 text-sm font-medium text-gray-400">
              <span>Section</span>
              <div className="flex items-center gap-4">
                <span className="w-24 text-right">Raw Value</span>
                <span className="w-32">Normalized</span>
                <span className="w-12">AI Disagreement</span>
              </div>
            </div>
            {evidence.sections.map(section => (
              <SectionRow 
                key={section.sectionName}
                section={section}
                expanded={expandedSections.has(section.sectionName)}
                onToggle={() => toggleSection(section.sectionName)}
              />
            ))}
          </div>
          {evidence.snapshot?.notes && (
            <div className="p-3 border-t border-gray-800 text-sm text-yellow-400">
              <AlertTriangle className="w-4 h-4 inline mr-2" />
              {evidence.snapshot.notes}
            </div>
          )}
        </CardContent>
      </Card>
      
      {showLockDialog && evidence.currentDecision && (
        <LockConfirmDialog 
          decisionId={evidence.currentDecision.id}
          onClose={() => setShowLockDialog(false)}
          onLocked={onDecisionChanged}
        />
      )}
    </>
  );
}

function SimulationTool({ publisherId, publisherName }: { publisherId: string; publisherName: string }) {
  const [selectedTier, setSelectedTier] = useState<string>('major');
  
  const { data: simulation } = useQuery<TierSimulation>({
    queryKey: ['tier-simulation', publisherId, selectedTier],
    queryFn: async () => {
      const res = await fetch(`/api/admin/publisher-valuations/publishers/${publisherId}/simulate?tier=${selectedTier}`);
      if (!res.ok) throw new Error('Failed to fetch simulation');
      return res.json();
    },
    enabled: !!publisherId && !!selectedTier,
  });
  
  return (
    <Card className="bg-gray-900 border-gray-800">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Scale className="w-5 h-5" />
          Tier Simulation
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div>
            <label className="text-sm text-gray-400 block mb-2">
              If {publisherName} were assigned tier:
            </label>
            <Select value={selectedTier} onValueChange={setSelectedTier}>
              <SelectTrigger className="bg-gray-800 border-gray-700">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(TIER_LABELS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          
          {simulation && (
            <div className="p-4 bg-gray-800 rounded-lg space-y-3">
              <div className="flex justify-between">
                <span className="text-gray-400">Proposed Cap Multiplier:</span>
                <span className="font-bold text-xl">×{simulation.simulation.proposedCapMultiplier}</span>
              </div>
              {simulation.simulation.currentTier && (
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Current:</span>
                  <span>{TIER_LABELS[simulation.simulation.currentTier]} (×{simulation.simulation.currentCapMultiplier})</span>
                </div>
              )}
              {simulation.simulation.wouldChange && (
                <div className="text-yellow-400 text-sm flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" />
                  This would change the current assignment
                </div>
              )}
              <div className="text-xs text-gray-500 mt-2 p-2 bg-gray-900 rounded">
                {simulation.note}
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function CalibrationForm({ 
  publisherId, 
  publisherName,
  currentCalibration,
  onSuccess 
}: { 
  publisherId: string; 
  publisherName: string;
  currentCalibration: Calibration | null;
  onSuccess: () => void;
}) {
  const [category, setCategory] = useState<string>(currentCalibration?.calibrationCategory || '');
  const [notes, setNotes] = useState(currentCalibration?.internalNotes || '');
  const queryClient = useQueryClient();
  
  const saveMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/admin/publisher-valuations/calibrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          publisherId,
          calibrationCategory: category,
          internalNotes: notes || null,
          reviewedBy: 'admin',
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to save calibration');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['publisher-calibration', publisherId] });
      queryClient.invalidateQueries({ queryKey: ['calibrations'] });
      onSuccess();
    },
  });
  
  const addQuickNote = (note: string) => {
    setNotes(prev => prev ? `${prev}\n• ${note}` : `• ${note}`);
  };
  
  return (
    <Card className="bg-gray-900 border-gray-800">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <FileText className="w-5 h-5 text-amber-400" />
          Calibration Review
          <Badge variant="outline" className="ml-2 text-xs border-amber-600 text-amber-400">
            PRE-DECISION
          </Badge>
        </CardTitle>
        <p className="text-xs text-gray-500 mt-1">
          Observe and categorize. This does NOT assign a tier or affect pricing.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {currentCalibration && (
          <div className={`p-3 rounded border ${CALIBRATION_CATEGORIES[currentCalibration.calibrationCategory]?.bgColor || 'bg-gray-800'}`}>
            <div className="flex items-center gap-2 text-sm">
              <span className="text-gray-400">Current:</span>
              <span className={CALIBRATION_CATEGORIES[currentCalibration.calibrationCategory]?.color || 'text-gray-300'}>
                {currentCalibration.calibrationLabel}
              </span>
            </div>
            {currentCalibration.internalNotes && (
              <div className="text-xs text-gray-400 mt-2 whitespace-pre-wrap">
                {currentCalibration.internalNotes}
              </div>
            )}
            <div className="text-xs text-gray-500 mt-2">
              by {currentCalibration.reviewedBy} on {new Date(currentCalibration.reviewedAt).toLocaleDateString()}
            </div>
          </div>
        )}
        
        <div>
          <label className="text-sm text-gray-400 block mb-2">Calibration Category</label>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger className="bg-gray-800 border-gray-700">
              <SelectValue placeholder="Select observation category..." />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(CALIBRATION_CATEGORIES).map(([value, { label, description }]) => (
                <SelectItem key={value} value={value}>
                  <div>
                    <div>{label}</div>
                    <div className="text-xs text-gray-500">{description}</div>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        
        <div>
          <label className="text-sm text-gray-400 block mb-2">Internal Notes (Observations Only)</label>
          <Textarea 
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Record observations about this publisher's evidence..."
            className="bg-gray-800 border-gray-700 min-h-[80px]"
          />
          <div className="flex flex-wrap gap-1 mt-2">
            {QUICK_NOTES.map((note) => (
              <Button
                key={note}
                variant="outline"
                size="sm"
                className="h-6 text-xs border-gray-700 hover:bg-gray-800"
                onClick={() => addQuickNote(note)}
              >
                + {note}
              </Button>
            ))}
          </div>
        </div>
        
        <Button 
          onClick={() => saveMutation.mutate()}
          disabled={!category || saveMutation.isPending}
          className="w-full bg-amber-700 hover:bg-amber-600"
        >
          <FileText className="w-4 h-4 mr-2" />
          {saveMutation.isPending ? 'Saving...' : currentCalibration ? 'Update Calibration' : 'Save Calibration'}
        </Button>
        
        {saveMutation.isError && (
          <div className="text-red-400 text-sm">
            Error: {(saveMutation.error as Error).message}
          </div>
        )}
        
        <div className="text-xs text-gray-500 p-2 bg-gray-800 rounded">
          Calibration is pre-decision observation. It does NOT assign tiers or affect pricing.
        </div>
      </CardContent>
    </Card>
  );
}

function DecisionForm({ 
  publisherId, 
  publisherName,
  currentDecision,
  currentCalibration,
  onSuccess 
}: { 
  publisherId: string; 
  publisherName: string;
  currentDecision: PublisherEvidence['currentDecision'] | null;
  currentCalibration: Calibration | null;
  onSuccess: () => void;
}) {
  const [tier, setTier] = useState<string>('');
  const [rationale, setRationale] = useState('');
  const [changeRationale, setChangeRationale] = useState('');
  const [mode, setMode] = useState<'create' | 'edit'>('create');
  const [overrideUndecided, setOverrideUndecided] = useState(false);
  const queryClient = useQueryClient();
  
  const isIntentionallyUndecided = currentCalibration?.calibrationCategory === 'intentionally_undecided';
  const blockDecision = isIntentionallyUndecided && !overrideUndecided;
  
  const isLocked = currentDecision?.status === 'locked';
  
  const createMutation = useMutation({
    mutationFn: async () => {
      const capMultiplier = { major: 10, upper_indie: 6, mid: 4, micro: 3 }[tier];
      const res = await fetch('/api/admin/publisher-valuations/tier-decisions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          publisherId,
          tier,
          capMultiplier,
          rationale,
          decidedBy: 'admin',
        }),
      });
      if (!res.ok) throw new Error('Failed to record decision');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['publisher-evidence', publisherId] });
      queryClient.invalidateQueries({ queryKey: ['tier-decisions'] });
      setRationale('');
      setTier('');
      onSuccess();
    },
  });
  
  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!currentDecision) throw new Error('No decision to update');
      const capMultiplier = tier ? { major: 10, upper_indie: 6, mid: 4, micro: 3 }[tier] : undefined;
      const res = await fetch(`/api/admin/publisher-valuations/tier-decisions/${currentDecision.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tier: tier || undefined,
          capMultiplier,
          rationale: rationale || undefined,
          changeRationale,
          changedBy: 'admin',
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to update');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['publisher-evidence', publisherId] });
      queryClient.invalidateQueries({ queryKey: ['tier-decisions'] });
      setRationale('');
      setTier('');
      setChangeRationale('');
      setMode('create');
      onSuccess();
    },
  });
  
  if (isLocked) {
    return (
      <Card className="bg-gray-900 border-gray-800">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-gray-500">
            <Lock className="w-5 h-5" />
            Decision Locked
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-6 text-gray-500">
            <Lock className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <div className="font-medium">This decision is immutable</div>
            <div className="text-sm mt-1">
              Locked decisions cannot be edited or superseded.
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }
  
  return (
    <Card className="bg-gray-900 border-gray-800">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {mode === 'edit' ? <Edit3 className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
          {mode === 'edit' ? 'Edit Draft Decision' : 'Record Decision'}
        </CardTitle>
        {currentDecision && currentDecision.status === 'draft' && (
          <div className="flex gap-2 mt-2">
            <Button 
              variant={mode === 'create' ? 'default' : 'outline'} 
              size="sm" 
              onClick={() => setMode('create')}
              className="text-xs"
            >
              New Decision
            </Button>
            <Button 
              variant={mode === 'edit' ? 'default' : 'outline'} 
              size="sm" 
              onClick={() => {
                setMode('edit');
                setTier(currentDecision.tier);
                setRationale(currentDecision.rationale);
              }}
              className="text-xs"
            >
              Edit Current
            </Button>
          </div>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {blockDecision && (
          <div className="p-4 bg-gray-800/50 border border-gray-600 rounded-lg">
            <div className="flex items-center gap-2 text-gray-400 mb-2">
              <AlertTriangle className="w-5 h-5" />
              <span className="font-medium">Publisher marked as Intentionally Undecided</span>
            </div>
            <p className="text-sm text-gray-500 mb-3">
              This publisher has been calibrated as "intentionally undecided" due to insufficient or contradictory evidence.
              Creating a tier decision now is blocked unless you explicitly override.
            </p>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input 
                type="checkbox" 
                checked={overrideUndecided}
                onChange={(e) => setOverrideUndecided(e.target.checked)}
                className="rounded"
              />
              <span className="text-yellow-400">Override: I understand the calibration and want to proceed anyway</span>
            </label>
          </div>
        )}
        
        <div>
          <label className="text-sm text-gray-400 block mb-2">Assign Tier</label>
          <Select value={tier} onValueChange={setTier} disabled={blockDecision}>
            <SelectTrigger className="bg-gray-800 border-gray-700">
              <SelectValue placeholder="Select tier..." />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(TIER_LABELS).map(([value, label]) => (
                <SelectItem key={value} value={value}>{label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        
        <div>
          <label className="text-sm text-gray-400 block mb-2">Rationale</label>
          <Textarea 
            value={rationale}
            onChange={(e) => setRationale(e.target.value)}
            placeholder="Explain the reasoning for this tier assignment..."
            className="bg-gray-800 border-gray-700 min-h-[100px]"
            disabled={blockDecision}
          />
        </div>
        
        {mode === 'edit' && (
          <div>
            <label className="text-sm text-yellow-400 block mb-2">Change Reason (Required)</label>
            <Textarea 
              value={changeRationale}
              onChange={(e) => setChangeRationale(e.target.value)}
              placeholder="Why is this decision being modified?..."
              className="bg-gray-800 border-yellow-700 min-h-[60px]"
            />
          </div>
        )}
        
        {mode === 'create' ? (
          <Button 
            onClick={() => createMutation.mutate()}
            disabled={blockDecision || !tier || !rationale || createMutation.isPending}
            className="w-full"
          >
            <Save className="w-4 h-4 mr-2" />
            {createMutation.isPending ? 'Recording...' : 'Record Decision (Draft)'}
          </Button>
        ) : (
          <Button 
            onClick={() => updateMutation.mutate()}
            disabled={blockDecision || !changeRationale || updateMutation.isPending}
            className="w-full bg-yellow-700 hover:bg-yellow-600"
          >
            <Edit3 className="w-4 h-4 mr-2" />
            {updateMutation.isPending ? 'Updating...' : 'Update Draft Decision'}
          </Button>
        )}
        
        {(createMutation.isError || updateMutation.isError) && (
          <div className="text-red-400 text-sm">
            Error: {((createMutation.error || updateMutation.error) as Error).message}
          </div>
        )}
        
        <div className="text-xs text-gray-500 p-2 bg-gray-800 rounded">
          {mode === 'create' 
            ? 'This records a DRAFT decision. Lock it to make it permanent.'
            : 'Changes to draft decisions are logged with your rationale.'
          }
        </div>
      </CardContent>
    </Card>
  );
}

function ComparisonView({ publisherAId, publisherBId }: { publisherAId: string; publisherBId: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['publisher-compare', publisherAId, publisherBId],
    queryFn: async () => {
      const res = await fetch(`/api/admin/publisher-valuations/compare?a=${publisherAId}&b=${publisherBId}`);
      if (!res.ok) throw new Error('Failed to fetch comparison');
      return res.json();
    },
    enabled: !!publisherAId && !!publisherBId,
  });
  
  if (isLoading) {
    return <div className="animate-pulse h-64 bg-gray-800 rounded-lg" />;
  }
  
  if (!data) return null;
  
  return (
    <Card className="bg-gray-900 border-gray-800">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <GitCompare className="w-5 h-5" />
          Comparison: {data.publisherA.displayName} vs {data.publisherB.displayName}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-3 gap-4 text-sm">
          <div className="font-medium text-gray-400">Section</div>
          <div className="text-center font-medium">{data.publisherA.displayName}</div>
          <div className="text-center font-medium">{data.publisherB.displayName}</div>
          
          {data.publisherA.sections.map((sectionA: SectionEvidence, idx: number) => {
            const sectionB = data.publisherB.sections[idx];
            return (
              <div key={sectionA.sectionName} className="contents">
                <div className="py-2 border-t border-gray-800">
                  {SECTION_LABELS[sectionA.sectionName]}
                </div>
                <div className="py-2 border-t border-gray-800 text-center">
                  {sectionA.dataMissing ? (
                    <XCircle className="w-4 h-4 text-red-400 inline" />
                  ) : (
                    <NormalizedScoreBar score={sectionA.normalizedScore} />
                  )}
                </div>
                <div className="py-2 border-t border-gray-800 text-center">
                  {sectionB.dataMissing ? (
                    <XCircle className="w-4 h-4 text-red-400 inline" />
                  ) : (
                    <NormalizedScoreBar score={sectionB.normalizedScore} />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

function DecisionsList() {
  const { data } = useQuery<{ count: number; decisions: TierDecision[] }>({
    queryKey: ['tier-decisions'],
    queryFn: async () => {
      const res = await fetch('/api/admin/publisher-valuations/tier-decisions');
      if (!res.ok) throw new Error('Failed to fetch decisions');
      return res.json();
    },
  });
  
  if (!data || data.count === 0) {
    return (
      <Card className="bg-gray-900 border-gray-800">
        <CardContent className="py-8 text-center text-gray-500">
          No tier decisions recorded yet
        </CardContent>
      </Card>
    );
  }
  
  return (
    <Card className="bg-gray-900 border-gray-800">
      <CardHeader>
        <CardTitle>Recent Decisions ({data.count})</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {data.decisions.slice(0, 10).map(decision => (
            <div key={decision.id} className={`p-3 rounded-lg ${decision.status === 'locked' ? 'bg-green-900/20 border border-green-800' : 'bg-gray-800'}`}>
              <div className="flex items-center justify-between">
                <div className="font-medium">{decision.publisherName}</div>
                <div className="flex items-center gap-2">
                  <Badge className="bg-indigo-600">{TIER_LABELS[decision.tier]}</Badge>
                  <StatusBadge status={decision.status} />
                </div>
              </div>
              <div className="text-sm text-gray-400 mt-1 line-clamp-2">{decision.rationale}</div>
              <div className="text-xs text-gray-500 mt-2">
                by {decision.decidedBy} on {new Date(decision.decidedAt).toLocaleDateString()}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export default function PublisherGovernance() {
  const [selectedPublisher, setSelectedPublisher] = useState<Publisher | null>(null);
  const [comparePublisher, setComparePublisher] = useState<Publisher | null>(null);
  const [showComparison, setShowComparison] = useState(false);
  const queryClient = useQueryClient();
  
  const { data: publishers } = useQuery<{ count: number; publishers: Publisher[] }>({
    queryKey: ['curated-publishers'],
    queryFn: async () => {
      const res = await fetch('/api/admin/publisher-valuations/publishers');
      if (!res.ok) throw new Error('Failed to fetch publishers');
      return res.json();
    },
  });
  
  const { data: evidence } = useQuery<PublisherEvidence>({
    queryKey: ['publisher-evidence', selectedPublisher?.id],
    queryFn: async () => {
      const res = await fetch(`/api/admin/publisher-valuations/publishers/${selectedPublisher?.id}/evidence`);
      if (!res.ok) throw new Error('Failed to fetch evidence');
      return res.json();
    },
    enabled: !!selectedPublisher?.id,
  });
  
  const { data: calibrationData } = useQuery<{ calibration: Calibration | null }>({
    queryKey: ['publisher-calibration', selectedPublisher?.id],
    queryFn: async () => {
      const res = await fetch(`/api/admin/publisher-valuations/calibrations/${selectedPublisher?.id}`);
      if (!res.ok) throw new Error('Failed to fetch calibration');
      return res.json();
    },
    enabled: !!selectedPublisher?.id,
  });
  
  const handleDecisionChanged = () => {
    if (selectedPublisher) {
      queryClient.invalidateQueries({ queryKey: ['publisher-evidence', selectedPublisher.id] });
      queryClient.invalidateQueries({ queryKey: ['publisher-calibration', selectedPublisher.id] });
    }
    queryClient.invalidateQueries({ queryKey: ['tier-decisions'] });
    queryClient.invalidateQueries({ queryKey: ['calibrations'] });
  };
  
  return (
    <div className="min-h-screen bg-black text-white p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Publisher Tier Governance</h1>
            <p className="text-gray-400 mt-1">
              Review evidence and make tier decisions. No auto-tiering, no pricing propagation.
            </p>
          </div>
          <Badge variant="outline" className="text-yellow-400 border-yellow-400">
            GOVERNANCE ONLY
          </Badge>
        </div>
        
        <div className="grid grid-cols-12 gap-6">
          <div className="col-span-3 space-y-4">
            <Card className="bg-gray-900 border-gray-800">
              <CardHeader>
                <CardTitle className="text-lg">Publishers</CardTitle>
              </CardHeader>
              <CardContent className="p-0 max-h-[600px] overflow-y-auto">
                {publishers?.publishers.map(pub => (
                  <div
                    key={pub.id}
                    onClick={() => setSelectedPublisher(pub)}
                    className={`px-4 py-3 cursor-pointer border-l-2 hover:bg-gray-800/50 ${
                      selectedPublisher?.id === pub.id 
                        ? 'border-indigo-500 bg-gray-800/50' 
                        : 'border-transparent'
                    }`}
                  >
                    <div className="font-medium">{pub.display_name}</div>
                    <div className="text-xs text-gray-500">{pub.primary_region} • {pub.ownership_type}</div>
                  </div>
                ))}
              </CardContent>
            </Card>
            
            {selectedPublisher && (
              <div className="space-y-2">
                <label className="text-sm text-gray-400">Compare with:</label>
                <Select 
                  value={comparePublisher?.id || ''} 
                  onValueChange={(id) => {
                    const pub = publishers?.publishers.find(p => p.id === id);
                    setComparePublisher(pub || null);
                  }}
                >
                  <SelectTrigger className="bg-gray-800 border-gray-700">
                    <SelectValue placeholder="Select publisher..." />
                  </SelectTrigger>
                  <SelectContent>
                    {publishers?.publishers
                      .filter(p => p.id !== selectedPublisher.id)
                      .map(pub => (
                        <SelectItem key={pub.id} value={pub.id}>
                          {pub.display_name}
                        </SelectItem>
                      ))
                    }
                  </SelectContent>
                </Select>
                {comparePublisher && (
                  <Button 
                    variant="outline" 
                    className="w-full"
                    onClick={() => setShowComparison(!showComparison)}
                  >
                    <GitCompare className="w-4 h-4 mr-2" />
                    {showComparison ? 'Hide Comparison' : 'Show Comparison'}
                  </Button>
                )}
              </div>
            )}
          </div>
          
          <div className="col-span-6 space-y-6">
            {selectedPublisher ? (
              <>
                <EvidenceCard 
                  publisherId={selectedPublisher.id} 
                  onDecisionChanged={handleDecisionChanged}
                />
                {showComparison && comparePublisher && (
                  <ComparisonView 
                    publisherAId={selectedPublisher.id} 
                    publisherBId={comparePublisher.id} 
                  />
                )}
              </>
            ) : (
              <Card className="bg-gray-900 border-gray-800">
                <CardContent className="py-16 text-center text-gray-500">
                  Select a publisher from the list to view evidence
                </CardContent>
              </Card>
            )}
          </div>
          
          <div className="col-span-3 space-y-6">
            {selectedPublisher && (
              <>
                <CalibrationForm 
                  publisherId={selectedPublisher.id}
                  publisherName={selectedPublisher.display_name}
                  currentCalibration={calibrationData?.calibration || null}
                  onSuccess={handleDecisionChanged}
                />
                <SimulationTool 
                  publisherId={selectedPublisher.id} 
                  publisherName={selectedPublisher.display_name}
                />
                <DecisionForm 
                  publisherId={selectedPublisher.id}
                  publisherName={selectedPublisher.display_name}
                  currentDecision={evidence?.currentDecision || null}
                  currentCalibration={calibrationData?.calibration || null}
                  onSuccess={handleDecisionChanged}
                />
              </>
            )}
            <DecisionsList />
          </div>
        </div>
      </div>
    </div>
  );
}
