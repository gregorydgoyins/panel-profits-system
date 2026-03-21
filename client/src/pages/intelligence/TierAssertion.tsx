import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { 
  Lock, 
  Unlock, 
  Save, 
  AlertTriangle, 
  CheckCircle2,
  Shield,
  Scale,
  Eye,
  Building2,
  FileText,
  Brain,
  AlertCircle,
  XCircle
} from 'lucide-react';

interface Publisher {
  id: string;
  slug: string;
  displayName: string;
  primaryRegion: string;
  ownershipType: string;
  decision: {
    id: string;
    tier: string;
    capMultiplier: number;
    status: string;
    lockedAt: string | null;
  } | null;
}

interface TierConfig {
  tiers: { value: string; label: string; multiplier: number }[];
  evidenceDomains: string[];
  primaryDrivers: string[];
  countervailingFactors: string[];
  evidenceSufficiencyOptions: string[];
  requiredConfirmationTemplate: string;
  tierLabels: Record<string, string>;
  constraints: {
    minEvidenceDomains: number;
    maxPrimaryDrivers: number;
    minCountervailingFactors: number;
  };
}

interface PrimaryDriver {
  driver: string;
  justification: string;
  confidence: 'low' | 'medium' | 'high';
}

interface CountervailingFactor {
  factor: string;
  explanation: string;
}

interface AIReviewFlag {
  type: 'missing_domain' | 'overreliance' | 'weak_counterbalance' | 'uncertainty_ignored' | 'structural_gap';
  message: string;
}

interface AIReviewResult {
  review_status: 'PASS' | 'NEEDS_ATTENTION' | 'INVALID';
  confidence_level?: 'high' | 'medium' | 'low';
  flags: AIReviewFlag[];
  observations: string[];
  ai_boundary_check?: {
    tier_suggestion_made: boolean;
    comparative_claim_made: boolean;
    automation_attempted: boolean;
  };
  reviewedAt?: string;
  note?: string;
  error?: string;
  // Legacy fields for backward compatibility
  completeness?: string;
  gaps?: string[];
  warnings?: string[];
}

interface Decision {
  id: string;
  publisherId: string;
  tier: string;
  capMultiplier: number;
  evidenceDomainsAcknowledged: string[];
  primaryDrivers: PrimaryDriver[];
  countervailingFactors: CountervailingFactor[];
  evidenceSufficiency: string;
  evidenceSufficiencyExplanation: string;
  typedConfirmation: string;
  aiReviewResult: AIReviewResult | null;
  status: string;
  decidedBy: string;
  decidedAt: string;
  lockedAt: string | null;
  lockedBy: string | null;
}

interface EvidenceContext {
  publisher: {
    id: string;
    displayName: string;
    slug: string;
    region: string;
    ownership: string;
  };
  evidenceContext: {
    publisherValuation: { section: string; status: string }[];
    calibrationNotes: { category: string; notes: string; date: string }[];
    relatedAnchors: { id: string; name: string; type: string; hasEvidence: boolean }[];
  };
  priorDecisions: { tier: string; cap_multiplier: number; locked_at: string }[];
}

const ADMIN_HEADER = { 'X-Tier-Admin-Override': 'true' };

export default function TierAssertion() {
  const queryClient = useQueryClient();
  const [selectedPublisherId, setSelectedPublisherId] = useState<string | null>(null);
  const [showLockConfirmation, setShowLockConfirmation] = useState(false);
  
  const [formState, setFormState] = useState<{
    tier: string;
    evidenceDomainsAcknowledged: string[];
    primaryDrivers: PrimaryDriver[];
    countervailingFactors: CountervailingFactor[];
    evidenceSufficiency: string;
    evidenceSufficiencyExplanation: string;
    typedConfirmation: string;
    overrideUncertainty: boolean;
    overrideJustification: string;
  }>({
    tier: '',
    evidenceDomainsAcknowledged: [],
    primaryDrivers: [],
    countervailingFactors: [],
    evidenceSufficiency: '',
    evidenceSufficiencyExplanation: '',
    typedConfirmation: '',
    overrideUncertainty: false,
    overrideJustification: '',
  });

  const { data: config } = useQuery<TierConfig>({
    queryKey: ['tier-assertion-config'],
    queryFn: async () => {
      const res = await fetch('/api/admin/tier-assertion/config', { headers: ADMIN_HEADER });
      if (!res.ok) throw new Error('Failed to load config');
      return res.json();
    },
  });

  const { data: publishersData } = useQuery<{ publishers: Publisher[] }>({
    queryKey: ['tier-assertion-publishers'],
    queryFn: async () => {
      const res = await fetch('/api/admin/tier-assertion/publishers', { headers: ADMIN_HEADER });
      if (!res.ok) throw new Error('Failed to load publishers');
      return res.json();
    },
  });

  const { data: decisionData, refetch: refetchDecision } = useQuery<{ decision: Decision | null; isLocked: boolean }>({
    queryKey: ['tier-assertion-decision', selectedPublisherId],
    queryFn: async () => {
      if (!selectedPublisherId) return { decision: null, isLocked: false };
      const res = await fetch(`/api/admin/tier-assertion/decisions/${selectedPublisherId}`, { headers: ADMIN_HEADER });
      if (!res.ok) throw new Error('Failed to load decision');
      return res.json();
    },
    enabled: !!selectedPublisherId,
  });

  const { data: contextData } = useQuery<EvidenceContext>({
    queryKey: ['tier-assertion-context', selectedPublisherId],
    queryFn: async () => {
      if (!selectedPublisherId) return null;
      const res = await fetch(`/api/admin/tier-assertion/context/${selectedPublisherId}`, { headers: ADMIN_HEADER });
      if (!res.ok) throw new Error('Failed to load context');
      return res.json();
    },
    enabled: !!selectedPublisherId,
  });

  useEffect(() => {
    if (decisionData?.decision) {
      const d = decisionData.decision;
      setFormState({
        tier: d.tier || '',
        evidenceDomainsAcknowledged: d.evidenceDomainsAcknowledged || [],
        primaryDrivers: d.primaryDrivers || [],
        countervailingFactors: d.countervailingFactors || [],
        evidenceSufficiency: d.evidenceSufficiency || '',
        evidenceSufficiencyExplanation: d.evidenceSufficiencyExplanation || '',
        typedConfirmation: d.typedConfirmation || '',
        overrideUncertainty: false,
        overrideJustification: '',
      });
    } else {
      setFormState({
        tier: '',
        evidenceDomainsAcknowledged: [],
        primaryDrivers: [],
        countervailingFactors: [],
        evidenceSufficiency: '',
        evidenceSufficiencyExplanation: '',
        typedConfirmation: '',
        overrideUncertainty: false,
        overrideJustification: '',
      });
    }
  }, [decisionData]);

  const saveDraftMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/admin/tier-assertion/decisions', {
        method: 'POST',
        headers: { ...ADMIN_HEADER, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          publisherId: selectedPublisherId,
          ...formState,
          decidedBy: 'admin',
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to save');
      }
      return res.json();
    },
    onSuccess: () => {
      refetchDecision();
      queryClient.invalidateQueries({ queryKey: ['tier-assertion-publishers'] });
    },
  });

  const aiReviewMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/admin/tier-assertion/ai-review', {
        method: 'POST',
        headers: { ...ADMIN_HEADER, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          decisionId: decisionData?.decision?.id,
          tier: formState.tier,
          evidenceDomainsAcknowledged: formState.evidenceDomainsAcknowledged,
          primaryDrivers: formState.primaryDrivers,
          countervailingFactors: formState.countervailingFactors,
          evidenceSufficiency: formState.evidenceSufficiency,
          evidenceContext: contextData?.evidenceContext,
        }),
      });
      if (!res.ok) throw new Error('AI review failed');
      return res.json();
    },
    onSuccess: () => {
      refetchDecision();
    },
  });

  const lockMutation = useMutation({
    mutationFn: async () => {
      if (!decisionData?.decision?.id) throw new Error('No decision to lock');
      const res = await fetch(`/api/admin/tier-assertion/decisions/${decisionData.decision.id}/lock`, {
        method: 'POST',
        headers: { ...ADMIN_HEADER, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          confirmLock: true,
          lockedBy: 'admin',
          overrideUncertainty: formState.overrideUncertainty,
          overrideJustification: formState.overrideJustification,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.errors?.join(', ') || err.error || 'Failed to lock');
      }
      return res.json();
    },
    onSuccess: () => {
      setShowLockConfirmation(false);
      refetchDecision();
      queryClient.invalidateQueries({ queryKey: ['tier-assertion-publishers'] });
    },
  });

  const isLocked = decisionData?.isLocked || false;
  const selectedPublisher = publishersData?.publishers.find(p => p.id === selectedPublisherId);

  // Compute expected confirmation text based on selected tier
  const getExpectedConfirmation = () => {
    if (!config?.requiredConfirmationTemplate || !formState.tier) return '';
    const tierLabel = config.tierLabels?.[formState.tier] || formState.tier;
    return config.requiredConfirmationTemplate.replace('[TIER]', tierLabel);
  };
  const expectedConfirmation = getExpectedConfirmation();

  // Check if AI review requires override
  const aiNeedsOverride = decisionData?.decision?.aiReviewResult && 
    (decisionData.decision.aiReviewResult.review_status === 'NEEDS_ATTENTION' || 
     decisionData.decision.aiReviewResult.completeness === 'needs_attention');

  const canLock = (() => {
    if (!decisionData?.decision) return false;
    if (!formState.tier) return false;
    if (formState.evidenceDomainsAcknowledged.length < (config?.constraints.minEvidenceDomains || 3)) return false;
    if (formState.countervailingFactors.length < (config?.constraints.minCountervailingFactors || 1)) return false;
    if (!formState.evidenceSufficiency) return false;
    if (!expectedConfirmation || formState.typedConfirmation !== expectedConfirmation) return false;
    // If AI flagged issues, require override checkbox + justification
    if (aiNeedsOverride && !formState.overrideUncertainty) return false;
    if (aiNeedsOverride && formState.overrideUncertainty && formState.overrideJustification.length < 10) return false;
    return true;
  })();

  const lockValidationErrors = (() => {
    const errors: string[] = [];
    if (!decisionData?.decision) errors.push('Save draft first');
    if (!formState.tier) errors.push('Select a tier');
    if (formState.evidenceDomainsAcknowledged.length < (config?.constraints.minEvidenceDomains || 3)) {
      errors.push(`Acknowledge at least ${config?.constraints.minEvidenceDomains || 3} evidence domains`);
    }
    if (formState.countervailingFactors.length < (config?.constraints.minCountervailingFactors || 1)) {
      errors.push('Add at least 1 countervailing factor');
    }
    if (!formState.evidenceSufficiency) errors.push('Declare evidence sufficiency');
    if (!expectedConfirmation || formState.typedConfirmation !== expectedConfirmation) errors.push('Type confirmation exactly');
    if (aiNeedsOverride && !formState.overrideUncertainty) {
      errors.push('Acknowledge AI-flagged issues (check override box)');
    }
    if (aiNeedsOverride && formState.overrideUncertainty && formState.overrideJustification.length < 10) {
      errors.push('Provide override justification (min 10 characters)');
    }
    return errors;
  })();

  const toggleDomain = (domain: string) => {
    if (isLocked) return;
    setFormState(prev => ({
      ...prev,
      evidenceDomainsAcknowledged: prev.evidenceDomainsAcknowledged.includes(domain)
        ? prev.evidenceDomainsAcknowledged.filter(d => d !== domain)
        : [...prev.evidenceDomainsAcknowledged, domain],
    }));
  };

  const addPrimaryDriver = () => {
    if (isLocked || formState.primaryDrivers.length >= 3) return;
    setFormState(prev => ({
      ...prev,
      primaryDrivers: [...prev.primaryDrivers, { driver: '', justification: '', confidence: 'medium' }],
    }));
  };

  const updatePrimaryDriver = (index: number, field: keyof PrimaryDriver, value: string) => {
    if (isLocked) return;
    setFormState(prev => ({
      ...prev,
      primaryDrivers: prev.primaryDrivers.map((d, i) => i === index ? { ...d, [field]: value } : d),
    }));
  };

  const removePrimaryDriver = (index: number) => {
    if (isLocked) return;
    setFormState(prev => ({
      ...prev,
      primaryDrivers: prev.primaryDrivers.filter((_, i) => i !== index),
    }));
  };

  const addCountervailingFactor = () => {
    if (isLocked) return;
    setFormState(prev => ({
      ...prev,
      countervailingFactors: [...prev.countervailingFactors, { factor: '', explanation: '' }],
    }));
  };

  const updateCountervailingFactor = (index: number, field: keyof CountervailingFactor, value: string) => {
    if (isLocked) return;
    setFormState(prev => ({
      ...prev,
      countervailingFactors: prev.countervailingFactors.map((f, i) => i === index ? { ...f, [field]: value } : f),
    }));
  };

  const removeCountervailingFactor = (index: number) => {
    if (isLocked) return;
    setFormState(prev => ({
      ...prev,
      countervailingFactors: prev.countervailingFactors.filter((_, i) => i !== index),
    }));
  };

  const formatDomain = (d: string) => d.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  const formatDriver = (d: string) => d.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-6">
      <header className="mb-6">
        <h1 className="text-2xl font-light text-zinc-100 mb-2 flex items-center gap-2">
          <Scale className="w-6 h-6 text-amber-500" />
          Publisher Tier Assertion
        </h1>
        <p className="text-sm text-zinc-500">
          Phase 8 — Human Authority. Tier = Cap Multiplier Only. No scoring. No inference.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Badge variant="outline" className="text-amber-500 border-amber-700 text-xs">
            <Shield className="w-3 h-3 mr-1" />
            Admin Only
          </Badge>
          <Badge variant="outline" className="text-zinc-500 border-zinc-700 text-xs">
            Immutable When Locked
          </Badge>
          <Badge variant="outline" className="text-zinc-500 border-zinc-700 text-xs">
            AI Assists Rationale, Never Decides
          </Badge>
        </div>
      </header>

      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-3">
          <Card className="bg-zinc-900 border-zinc-800">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-zinc-400 flex items-center gap-2">
                <Building2 className="w-4 h-4" />
                Publishers
              </CardTitle>
            </CardHeader>
            <CardContent className="max-h-[70vh] overflow-y-auto space-y-1">
              {publishersData?.publishers.map(pub => (
                <button
                  key={pub.id}
                  onClick={() => setSelectedPublisherId(pub.id)}
                  className={`w-full text-left p-2 rounded text-sm transition-colors ${
                    selectedPublisherId === pub.id 
                      ? 'bg-amber-900/30 border border-amber-700' 
                      : 'hover:bg-zinc-800 border border-transparent'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="truncate">{pub.displayName}</span>
                    {pub.decision?.status === 'locked' ? (
                      <Lock className="w-3 h-3 text-green-500 flex-shrink-0" />
                    ) : pub.decision ? (
                      <Unlock className="w-3 h-3 text-amber-500 flex-shrink-0" />
                    ) : null}
                  </div>
                  {pub.decision && (
                    <div className="text-xs text-zinc-500 mt-0.5">
                      {pub.decision.tier.replace(/_/g, ' ')} (×{pub.decision.capMultiplier})
                    </div>
                  )}
                </button>
              ))}
            </CardContent>
          </Card>
        </div>

        <div className="col-span-6">
          {!selectedPublisherId ? (
            <Card className="bg-zinc-900 border-zinc-800 h-full flex items-center justify-center">
              <CardContent className="text-center text-zinc-500">
                <Scale className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p>Select a publisher to begin tier assertion</p>
              </CardContent>
            </Card>
          ) : (
            <Card className="bg-zinc-900 border-zinc-800">
              <CardHeader className="pb-3 border-b border-zinc-800">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg font-medium flex items-center gap-2">
                    <FileText className="w-5 h-5 text-amber-500" />
                    {selectedPublisher?.displayName}
                  </CardTitle>
                  {isLocked ? (
                    <Badge className="bg-green-900/50 text-green-400 border-green-700">
                      <Lock className="w-3 h-3 mr-1" />
                      Locked
                    </Badge>
                  ) : (
                    <Badge className="bg-amber-900/50 text-amber-400 border-amber-700">
                      <Unlock className="w-3 h-3 mr-1" />
                      Draft
                    </Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent className="p-4 space-y-6 max-h-[65vh] overflow-y-auto">
                <div className={isLocked ? 'opacity-60 pointer-events-none' : ''}>
                  <Label className="text-sm font-medium text-zinc-300 mb-3 block">
                    Tier Selection <span className="text-red-400">*</span>
                  </Label>
                  <p className="text-xs text-zinc-500 mb-3">
                    AI NEVER touches this field. Humans decide.
                  </p>
                  <RadioGroup
                    value={formState.tier}
                    onValueChange={(v) => setFormState(prev => ({ ...prev, tier: v }))}
                    className="grid grid-cols-2 gap-3"
                  >
                    {config?.tiers.map(t => (
                      <div key={t.value} className="flex items-center space-x-2">
                        <RadioGroupItem value={t.value} id={t.value} />
                        <Label htmlFor={t.value} className="text-sm cursor-pointer">
                          {t.label.replace(/\b\w/g, c => c.toUpperCase())} 
                          <span className="text-amber-500 ml-1">×{t.multiplier}</span>
                        </Label>
                      </div>
                    ))}
                  </RadioGroup>
                </div>

                <div className={isLocked ? 'opacity-60 pointer-events-none' : ''}>
                  <Label className="text-sm font-medium text-zinc-300 mb-2 block">
                    Evidence Domains Acknowledged <span className="text-red-400">*</span>
                    <span className="text-zinc-500 font-normal ml-2">(min 3)</span>
                  </Label>
                  <div className="grid grid-cols-2 gap-2">
                    {config?.evidenceDomains.map(domain => (
                      <div key={domain} className="flex items-center space-x-2">
                        <Checkbox
                          id={domain}
                          checked={formState.evidenceDomainsAcknowledged.includes(domain)}
                          onCheckedChange={() => toggleDomain(domain)}
                        />
                        <Label htmlFor={domain} className="text-xs cursor-pointer">
                          {formatDomain(domain)}
                        </Label>
                      </div>
                    ))}
                  </div>
                </div>

                <div className={isLocked ? 'opacity-60 pointer-events-none' : ''}>
                  <div className="flex items-center justify-between mb-2">
                    <Label className="text-sm font-medium text-zinc-300">
                      Primary Drivers <span className="text-zinc-500 font-normal">(up to 3)</span>
                    </Label>
                    {formState.primaryDrivers.length < 3 && (
                      <Button size="sm" variant="outline" onClick={addPrimaryDriver}>
                        + Add Driver
                      </Button>
                    )}
                  </div>
                  <div className="space-y-3">
                    {formState.primaryDrivers.map((pd, idx) => (
                      <div key={idx} className="bg-zinc-800/50 rounded p-3 space-y-2">
                        <div className="flex items-center gap-2">
                          <Select
                            value={pd.driver}
                            onValueChange={(v) => updatePrimaryDriver(idx, 'driver', v)}
                          >
                            <SelectTrigger className="flex-1 h-8 text-xs">
                              <SelectValue placeholder="Select driver" />
                            </SelectTrigger>
                            <SelectContent>
                              {config?.primaryDrivers.map(d => (
                                <SelectItem key={d} value={d}>{formatDriver(d)}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <Button size="sm" variant="ghost" onClick={() => removePrimaryDriver(idx)}>×</Button>
                        </div>
                        <Textarea
                          placeholder="Justification (required)"
                          value={pd.justification}
                          onChange={(e) => updatePrimaryDriver(idx, 'justification', e.target.value)}
                          className="text-xs min-h-[60px]"
                        />
                        <div className="flex items-center gap-2 text-xs text-zinc-400">
                          <span>Confidence:</span>
                          <RadioGroup
                            value={pd.confidence}
                            onValueChange={(v) => updatePrimaryDriver(idx, 'confidence', v)}
                            className="flex gap-3"
                          >
                            {['low', 'medium', 'high'].map(c => (
                              <div key={c} className="flex items-center space-x-1">
                                <RadioGroupItem value={c} id={`conf-${idx}-${c}`} />
                                <Label htmlFor={`conf-${idx}-${c}`} className="text-xs capitalize cursor-pointer">{c}</Label>
                              </div>
                            ))}
                          </RadioGroup>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className={isLocked ? 'opacity-60 pointer-events-none' : ''}>
                  <div className="flex items-center justify-between mb-2">
                    <Label className="text-sm font-medium text-zinc-300">
                      Countervailing Factors <span className="text-red-400">*</span>
                      <span className="text-zinc-500 font-normal ml-2">(at least 1)</span>
                    </Label>
                    <Button size="sm" variant="outline" onClick={addCountervailingFactor}>
                      + Add Factor
                    </Button>
                  </div>
                  <p className="text-xs text-zinc-500 mb-2">
                    Prevents "Publisher X is big, end of story" reasoning.
                  </p>
                  <div className="space-y-3">
                    {formState.countervailingFactors.map((cf, idx) => (
                      <div key={idx} className="bg-zinc-800/50 rounded p-3 space-y-2">
                        <div className="flex items-center gap-2">
                          <Select
                            value={cf.factor}
                            onValueChange={(v) => updateCountervailingFactor(idx, 'factor', v)}
                          >
                            <SelectTrigger className="flex-1 h-8 text-xs">
                              <SelectValue placeholder="Select factor" />
                            </SelectTrigger>
                            <SelectContent>
                              {config?.countervailingFactors.map(f => (
                                <SelectItem key={f} value={f}>{formatDriver(f)}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <Button size="sm" variant="ghost" onClick={() => removeCountervailingFactor(idx)}>×</Button>
                        </div>
                        <Textarea
                          placeholder="Explanation (required)"
                          value={cf.explanation}
                          onChange={(e) => updateCountervailingFactor(idx, 'explanation', e.target.value)}
                          className="text-xs min-h-[60px]"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className={isLocked ? 'opacity-60 pointer-events-none' : ''}>
                  <Label className="text-sm font-medium text-zinc-300 mb-2 block">
                    Evidence Sufficiency Declaration <span className="text-red-400">*</span>
                  </Label>
                  <RadioGroup
                    value={formState.evidenceSufficiency}
                    onValueChange={(v) => setFormState(prev => ({ ...prev, evidenceSufficiency: v }))}
                    className="space-y-2"
                  >
                    {config?.evidenceSufficiencyOptions.map(opt => (
                      <div key={opt} className="flex items-center space-x-2">
                        <RadioGroupItem value={opt} id={opt} />
                        <Label htmlFor={opt} className="text-xs cursor-pointer">
                          {opt === 'sufficient_to_lock' && 'Evidence is sufficient to lock'}
                          {opt === 'incomplete_but_risk_managed' && 'Evidence is incomplete but risk-managed by cap'}
                          {opt === 'weak_chosen_conservatively' && 'Evidence is weak; tier chosen conservatively'}
                        </Label>
                      </div>
                    ))}
                  </RadioGroup>
                  {formState.evidenceSufficiency && formState.evidenceSufficiency !== 'sufficient_to_lock' && (
                    <Textarea
                      placeholder="Explain why evidence is incomplete/weak and how the tier choice accounts for this"
                      value={formState.evidenceSufficiencyExplanation}
                      onChange={(e) => setFormState(prev => ({ ...prev, evidenceSufficiencyExplanation: e.target.value }))}
                      className="mt-2 text-xs min-h-[60px]"
                    />
                  )}
                </div>

                <div className={isLocked ? 'opacity-60 pointer-events-none' : ''}>
                  <Label className="text-sm font-medium text-zinc-300 mb-2 block">
                    Typed Confirmation <span className="text-red-400">*</span>
                  </Label>
                  <p className="text-xs text-zinc-500 mb-2 italic">
                    Type the following exactly to enable locking:
                  </p>
                  {formState.tier ? (
                    <p className="text-xs text-amber-400 mb-2 p-2 bg-amber-900/20 rounded border border-amber-800">
                      "{expectedConfirmation}"
                    </p>
                  ) : (
                    <p className="text-xs text-zinc-500 mb-2 p-2 bg-zinc-800 rounded border border-zinc-700 italic">
                      Select a tier first to see confirmation text
                    </p>
                  )}
                  <Textarea
                    placeholder="Type the confirmation text exactly..."
                    value={formState.typedConfirmation}
                    onChange={(e) => setFormState(prev => ({ ...prev, typedConfirmation: e.target.value }))}
                    className="text-xs min-h-[80px]"
                    disabled={!formState.tier}
                  />
                  {formState.typedConfirmation && expectedConfirmation && formState.typedConfirmation === expectedConfirmation && (
                    <div className="flex items-center gap-1 text-green-400 text-xs mt-1">
                      <CheckCircle2 className="w-3 h-3" />
                      Confirmation matches
                    </div>
                  )}
                </div>

                {decisionData?.decision?.aiReviewResult && (
                  <div className="bg-zinc-800/50 rounded p-3 space-y-3">
                    <div className="flex items-center gap-2">
                      <Brain className="w-4 h-4 text-indigo-400" />
                      <span className="text-sm font-medium text-zinc-300">AI Governance Review</span>
                      <Badge className={
                        decisionData.decision.aiReviewResult.review_status === 'PASS' || decisionData.decision.aiReviewResult.completeness === 'pass'
                          ? 'bg-green-900/50 text-green-400' 
                          : decisionData.decision.aiReviewResult.review_status === 'INVALID'
                          ? 'bg-red-900/50 text-red-400'
                          : 'bg-amber-900/50 text-amber-400'
                      }>
                        {decisionData.decision.aiReviewResult.review_status === 'PASS' || decisionData.decision.aiReviewResult.completeness === 'pass' 
                          ? 'Pass' 
                          : decisionData.decision.aiReviewResult.review_status === 'INVALID'
                          ? 'Invalid'
                          : 'Needs Attention'}
                      </Badge>
                      {decisionData.decision.aiReviewResult.confidence_level && (
                        <Badge variant="outline" className="text-xs">
                          Confidence: {decisionData.decision.aiReviewResult.confidence_level}
                        </Badge>
                      )}
                    </div>
                    
                    {decisionData.decision.aiReviewResult.flags?.length > 0 && (
                      <div className="space-y-1">
                        <span className="text-xs text-zinc-400">Flags:</span>
                        {decisionData.decision.aiReviewResult.flags.map((flag, i) => (
                          <div key={i} className="text-xs text-amber-400 flex items-start gap-2 pl-2">
                            <AlertCircle className="w-3 h-3 flex-shrink-0 mt-0.5" />
                            <span>
                              <span className="text-zinc-500">[{flag.type}]</span> {flag.message}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                    
                    {decisionData.decision.aiReviewResult.observations?.length > 0 && (
                      <div className="space-y-1">
                        <span className="text-xs text-zinc-400">Observations:</span>
                        {decisionData.decision.aiReviewResult.observations.map((obs, i) => (
                          <div key={i} className="text-xs text-zinc-300 flex items-start gap-2 pl-2">
                            <Eye className="w-3 h-3 flex-shrink-0 mt-0.5 text-zinc-500" />
                            {obs}
                          </div>
                        ))}
                      </div>
                    )}
                    
                    {decisionData.decision.aiReviewResult.ai_boundary_check && (
                      <div className="text-xs text-zinc-500 flex items-center gap-2 pt-2 border-t border-zinc-700">
                        <Shield className="w-3 h-3" />
                        Boundary Check: {
                          !decisionData.decision.aiReviewResult.ai_boundary_check.tier_suggestion_made &&
                          !decisionData.decision.aiReviewResult.ai_boundary_check.comparative_claim_made &&
                          !decisionData.decision.aiReviewResult.ai_boundary_check.automation_attempted
                            ? <span className="text-green-400">Clean</span>
                            : <span className="text-red-400">Violation Detected</span>
                        }
                      </div>
                    )}
                    
                    {decisionData.decision.aiReviewResult.note && (
                      <p className="text-xs text-zinc-500 italic">{decisionData.decision.aiReviewResult.note}</p>
                    )}
                  </div>
                )}
                
                {!isLocked && decisionData?.decision?.aiReviewResult && 
                 (decisionData.decision.aiReviewResult.review_status === 'NEEDS_ATTENTION' || 
                  decisionData.decision.aiReviewResult.completeness === 'needs_attention') && (
                  <div className="bg-amber-900/20 border border-amber-800 rounded p-3 space-y-2">
                    <div className="flex items-start gap-2">
                      <Checkbox
                        id="override-uncertainty"
                        checked={formState.overrideUncertainty}
                        onCheckedChange={(checked) => setFormState(prev => ({ ...prev, overrideUncertainty: !!checked }))}
                      />
                      <Label htmlFor="override-uncertainty" className="text-xs text-amber-400 cursor-pointer">
                        I acknowledge the AI flagged issues and choose to proceed with locking despite uncertainty
                      </Label>
                    </div>
                    {formState.overrideUncertainty && (
                      <Textarea
                        placeholder="Explain why you are overriding the AI review concerns..."
                        value={formState.overrideJustification}
                        onChange={(e) => setFormState(prev => ({ ...prev, overrideJustification: e.target.value }))}
                        className="text-xs min-h-[60px]"
                      />
                    )}
                  </div>
                )}

                {!isLocked && lockValidationErrors.length > 0 && (
                  <div className="bg-zinc-800/50 rounded p-3 border border-zinc-700">
                    <div className="flex items-center gap-2 mb-2 text-zinc-400">
                      <AlertCircle className="w-4 h-4" />
                      <span className="text-sm font-medium">Required for Locking</span>
                    </div>
                    <ul className="space-y-1 text-xs text-zinc-500">
                      {lockValidationErrors.map((err, i) => (
                        <li key={i} className="flex items-center gap-2">
                          <XCircle className="w-3 h-3 text-red-500" />
                          {err}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="flex gap-2 pt-4 border-t border-zinc-800">
                  {!isLocked && (
                    <>
                      <Button 
                        variant="outline" 
                        className="flex-1"
                        onClick={() => saveDraftMutation.mutate()}
                        disabled={saveDraftMutation.isPending || !formState.tier}
                      >
                        <Save className="w-4 h-4 mr-2" />
                        {saveDraftMutation.isPending ? 'Saving...' : 'Save Draft'}
                      </Button>
                      <Button 
                        variant="outline" 
                        onClick={() => aiReviewMutation.mutate()}
                        disabled={aiReviewMutation.isPending}
                      >
                        <Brain className="w-4 h-4 mr-2" />
                        AI Review
                      </Button>
                      <Button 
                        variant="default"
                        className={canLock ? "bg-amber-600 hover:bg-amber-700" : "bg-zinc-700 cursor-not-allowed"}
                        onClick={() => canLock && setShowLockConfirmation(true)}
                        disabled={!canLock}
                        title={!canLock ? lockValidationErrors.join(', ') : 'Lock decision permanently'}
                      >
                        <Lock className="w-4 h-4 mr-2" />
                        Lock
                      </Button>
                    </>
                  )}
                </div>

                {showLockConfirmation && (
                  <div className="bg-red-900/20 border border-red-800 rounded p-4 space-y-3">
                    <div className="flex items-center gap-2 text-red-400">
                      <AlertTriangle className="w-5 h-5" />
                      <span className="font-medium">Confirm Lock — This is IRREVERSIBLE</span>
                    </div>
                    <p className="text-xs text-zinc-400">
                      Once locked, this tier decision cannot be edited, deleted, or superseded.
                      The decision will be permanently recorded for audit purposes.
                    </p>
                    <div className="flex gap-2">
                      <Button 
                        variant="outline" 
                        onClick={() => setShowLockConfirmation(false)}
                      >
                        Cancel
                      </Button>
                      <Button 
                        variant="destructive"
                        onClick={() => lockMutation.mutate()}
                        disabled={lockMutation.isPending}
                      >
                        {lockMutation.isPending ? 'Locking...' : 'Confirm Lock'}
                      </Button>
                    </div>
                    {lockMutation.error && (
                      <div className="text-xs text-red-400">
                        {(lockMutation.error as Error).message}
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        <div className="col-span-3">
          <Card className="bg-zinc-900 border-zinc-800">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-zinc-400 flex items-center gap-2">
                <Eye className="w-4 h-4" />
                Read-Only Context
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-xs max-h-[70vh] overflow-y-auto">
              {!selectedPublisherId ? (
                <p className="text-zinc-500 text-center py-8">Select a publisher to view context</p>
              ) : contextData ? (
                <>
                  <div>
                    <div className="text-zinc-400 font-medium mb-2">Publisher Info</div>
                    <div className="bg-zinc-800/50 rounded p-2 space-y-1">
                      <div>Region: <span className="text-zinc-300">{contextData.publisher.region}</span></div>
                      <div>Ownership: <span className="text-zinc-300">{contextData.publisher.ownership}</span></div>
                    </div>
                  </div>

                  <div>
                    <div className="text-zinc-400 font-medium mb-2">Valuation Evidence</div>
                    <div className="space-y-1">
                      {contextData.evidenceContext.publisherValuation.map(pv => (
                        <div key={pv.section} className="flex items-center justify-between bg-zinc-800/50 rounded px-2 py-1">
                          <span>{formatDomain(pv.section)}</span>
                          <Badge variant="outline" className={
                            pv.status === 'available' ? 'border-green-700 text-green-400' :
                            pv.status === 'partial' ? 'border-amber-700 text-amber-400' :
                            'border-zinc-700 text-zinc-500'
                          }>
                            {pv.status}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </div>

                  {contextData.evidenceContext.calibrationNotes.length > 0 && (
                    <div>
                      <div className="text-zinc-400 font-medium mb-2">Calibration Notes</div>
                      {contextData.evidenceContext.calibrationNotes.map((cn, i) => (
                        <div key={i} className="bg-zinc-800/50 rounded p-2 mb-1">
                          <div className="text-amber-400">{cn.category}</div>
                          <div className="text-zinc-300">{cn.notes}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  {contextData.evidenceContext.relatedAnchors.length > 0 && (
                    <div>
                      <div className="text-zinc-400 font-medium mb-2">Related Anchors</div>
                      <div className="space-y-1">
                        {contextData.evidenceContext.relatedAnchors.map(a => (
                          <div key={a.id} className="flex items-center justify-between bg-zinc-800/50 rounded px-2 py-1">
                            <span>{a.name}</span>
                            <span className="text-zinc-500">{a.type}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {contextData.priorDecisions.length > 0 && (
                    <div>
                      <div className="text-zinc-400 font-medium mb-2">Prior Decisions</div>
                      {contextData.priorDecisions.map((pd, i) => (
                        <div key={i} className="bg-zinc-800/50 rounded p-2 flex items-center justify-between">
                          <span>{pd.tier.replace(/_/g, ' ')} (×{pd.cap_multiplier})</span>
                          <Lock className="w-3 h-3 text-green-500" />
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="bg-amber-900/20 border border-amber-800 rounded p-2 text-amber-400">
                    <div className="flex items-center gap-1 mb-1">
                      <AlertTriangle className="w-3 h-3" />
                      <span className="font-medium">Constraints</span>
                    </div>
                    <ul className="text-xs space-y-0.5 text-zinc-400">
                      <li>• No scores displayed</li>
                      <li>• No rankings</li>
                      <li>• No tier recommendations</li>
                      <li>• Context is read-only</li>
                    </ul>
                  </div>
                </>
              ) : (
                <p className="text-zinc-500 text-center py-8">Loading context...</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <footer className="mt-6 p-4 bg-zinc-900/50 rounded border border-zinc-800 text-xs text-zinc-500">
        <p className="mb-2">
          <strong>Phase 8 Design Intent:</strong> Human Authority. Tier = Cap Multiplier Only.
        </p>
        <p>
          Evidence informs. Humans decide. Markets react. Math obeys caps.
          Locked decisions are immutable and auditable.
        </p>
      </footer>
    </div>
  );
}
