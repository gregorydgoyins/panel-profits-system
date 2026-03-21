import { useState } from 'react';
import { Link } from 'wouter';
import { AlertTriangle, Eye } from 'lucide-react';
import { IntelligenceLayout } from '@/layouts/IntelligenceLayout';
import { IntelligenceGate, InferenceWarningBanner } from '@/components/intelligence/IntelligenceGate';
import { useAccessMatrix, canAccessFeature, CAREER_LEVELS } from '@/hooks/useCareerAccess';
import MarketPulse from './MarketPulse';
import HouseLens from './HouseLens';
import StoryImpact from './StoryImpact';

type TabId = 'market-pulse' | 'house-lens' | 'story-impact';

interface TabConfig {
  id: TabId;
  label: string;
  description: string;
  requiredLevel: number;
  featureKey: 'marketPulse' | 'houseLens' | 'storyImpact';
}

const tabs: TabConfig[] = [
  { 
    id: 'market-pulse', 
    label: 'Market Pulse', 
    description: 'Aggregated NPC pressure vectors and market-wide imbalance signals',
    requiredLevel: CAREER_LEVELS.BROKER,
    featureKey: 'marketPulse',
  },
  { 
    id: 'house-lens', 
    label: 'House Lens', 
    description: 'Inter-House divergence and behavioral patterns by faction',
    requiredLevel: CAREER_LEVELS.BROKER,
    featureKey: 'houseLens',
  },
  { 
    id: 'story-impact', 
    label: 'Story Impact', 
    description: 'News story attribution and causal influence on NPC attention',
    requiredLevel: CAREER_LEVELS.BROKER,
    featureKey: 'storyImpact',
  },
];

function IntelligenceContent() {
  const [activeTab, setActiveTab] = useState<TabId>('market-pulse');
  const { data: accessData } = useAccessMatrix();
  
  const isAdmin = accessData?.isAdmin || false;
  const accessMatrix = accessData?.accessMatrix || null;

  const getTabAccess = (tab: TabConfig) => {
    return canAccessFeature(accessMatrix, tab.featureKey, isAdmin);
  };

  const availableTabs = tabs.filter(tab => {
    const access = getTabAccess(tab);
    return access.allowed;
  });

  if (availableTabs.length === 0) {
    return (
      <div className="text-center py-16">
        <Eye className="w-12 h-12 text-zinc-600 mx-auto mb-4" />
        <p className="text-zinc-500 font-light tracking-wide">
          No intelligence views available at current observation depth.
        </p>
      </div>
    );
  }

  const validActiveTab = availableTabs.find(t => t.id === activeTab) 
    ? activeTab 
    : availableTabs[0].id;

  return (
    <div className="max-w-7xl mx-auto space-y-6 font-light">
      <div className="bg-[#D97706]/20 border border-[#D97706]/50 rounded px-4 py-3 flex items-center gap-3">
        <div className="flex-shrink-0">
          <AlertTriangle className="w-5 h-5 text-[#D97706]" />
        </div>
        <div>
          <p className="text-[#D97706] text-sm tracking-wide">
            <span className="uppercase tracking-widest">Observation Only</span> — Intelligence views display behavioral patterns derived from NPC cognition. 
            These signals do not move prices, execute trades, or affect liquidity. All data is read-only and informational.
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between pt-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded bg-gradient-to-br from-indigo-600 to-purple-700 flex items-center justify-center">
              <Eye className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-2xl text-white tracking-wide">Intelligence Bureau</h1>
          </div>
          <p className="text-gray-500 mt-2 ml-13 text-sm tracking-wide">
            Real-time behavioral intelligence from House-affiliated NPC observation systems
          </p>
        </div>
        <Link href="/" className="text-sm text-indigo-400 hover:text-indigo-300 transition-colors tracking-wide">
          ← Back to Terminal
        </Link>
      </div>

      <InferenceWarningBanner />

      <div className="border-b border-indigo-900/50 pt-4">
        <nav className="flex gap-8" aria-label="Intelligence Tabs">
          {availableTabs.map((tab) => {
            const access = getTabAccess(tab);
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`
                  py-3 text-sm transition-colors relative tracking-wide
                  ${validActiveTab === tab.id 
                    ? 'text-white' 
                    : 'text-gray-500 hover:text-gray-300'}
                `}
                title={tab.description}
              >
                {tab.label}
                {access.accessLevel !== 'full' && (
                  <span className="ml-1 text-xs text-amber-500/60">
                    ({access.accessLevel})
                  </span>
                )}
                {validActiveTab === tab.id && (
                  <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-indigo-500 to-purple-500" />
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="min-h-[500px] pt-2">
        {validActiveTab === 'market-pulse' && <MarketPulse />}
        {validActiveTab === 'house-lens' && <HouseLens />}
        {validActiveTab === 'story-impact' && <StoryImpact />}
      </div>
    </div>
  );
}

export default function IntelligencePage() {
  return (
    <IntelligenceGate requiredLevel={CAREER_LEVELS.BROKER} feature="bureauVisible">
      <IntelligenceLayout>
        <IntelligenceContent />
      </IntelligenceLayout>
    </IntelligenceGate>
  );
}
