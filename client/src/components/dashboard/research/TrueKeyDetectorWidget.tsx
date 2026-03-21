import React, { useState } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { useMutation } from '@tanstack/react-query';
import { Sparkles, Crown, Shield, Sword, MapPin, Cog, Users, TrendingUp, Loader2, Search, Zap } from 'lucide-react';
import { WidgetInfoButton } from '../shared/WidgetInfoButton';

interface TrueKeyScore {
  entityName: string;
  entityType: string;
  tier: string;
  score: number;
  signals: {
    mediaAppearances: number;
    merchandiseReach: number;
    crossoverEvents: number;
    culturalRecognition: number;
    derivativeCharacters: number;
    historicalSignificance: number;
  };
  rationale: string;
}

interface AnalysisResult {
  success: boolean;
  data?: {
    entity: {
      name: string;
      type: string;
      publisher: string;
    };
    classification: {
      tier: string;
      confidence: number;
      reasoning: string;
    };
    signals: {
      mediaAppearances: number;
      merchandiseReach: number;
      crossoverEvents: number;
      culturalRecognition: number;
      derivativeCharacters: number;
      historicalSignificance: number;
    };
    score: number;
    isTrueKey: boolean;
    relatedAssets: string[];
  };
}

const ENTITY_TYPE_ICONS: Record<string, any> = {
  hero: Crown,
  villain: Sword,
  sidekick: Shield,
  location: MapPin,
  gadget: Cog,
  team: Users,
};

const TIER_COLORS: Record<string, string> = {
  'S-TIER': 'text-yellow-400',
  'A-TIER': 'text-purple-400',
  'B-TIER': 'text-blue-400',
  'C-TIER': 'text-green-400',
  'D-TIER': 'text-gray-400',
};

const TIER_GLOW: Record<string, string> = {
  'S-TIER': 'secondary-rimlight secondary-yellow',
  'A-TIER': 'secondary-rimlight secondary-purple',
  'B-TIER': 'secondary-rimlight secondary-blue',
  'C-TIER': 'secondary-rimlight secondary-green',
  'D-TIER': 'secondary-rimlight secondary-white',
};

export function TrueKeyDetectorWidget() {
  const [searchQuery, setSearchQuery] = useState('');
  const [result, setResult] = useState<AnalysisResult['data'] | null>(null);

  const analyzeMutation = useMutation({
    mutationFn: async (entityName: string) => {
      const response = await fetch('/api/true-key/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entityName, entityType: 'auto' })
      });
      return response.json() as Promise<AnalysisResult>;
    },
    onSuccess: (data) => {
      if (data.success && data.data) {
        setResult(data.data);
      }
    }
  });

  const handleAnalyze = () => {
    if (searchQuery.trim()) {
      analyzeMutation.mutate(searchQuery.trim());
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleAnalyze();
    }
  };

  const IconComponent = result ? (ENTITY_TYPE_ICONS[result.entity.type] || Crown) : Crown;
  const tierColor = result ? (TIER_COLORS[result.classification.tier] || 'text-gray-400') : 'text-gray-400';
  const tierGlow = result ? (TIER_GLOW[result.classification.tier] || 'secondary-rimlight secondary-white') : '';

  return (
    <Card className="h-full !bg-[#1A1F2E] cyan-rimlight-hover overflow-hidden flex flex-col">
      <CardHeader className="pb-2 space-y-0">
        <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '20pt' }}>
          <WidgetInfoButton widgetId="true-key-detector" categoryColor="#A855F7" />
          <Sparkles className="w-5 h-5 text-pink-500" />
          True Key Detector
        </div>
        <p className="text-xs text-gray-500 mt-1" style={{ fontFamily: 'Hind, sans-serif' }}>
          AI-powered franchise value analysis
        </p>
      </CardHeader>
      
      <CardContent className="flex-1 flex flex-col gap-3 overflow-hidden">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Enter character, team, or asset..."
              className="w-full pl-9 pr-3 py-2 bg-slate-800/50 rounded-lg text-sm text-white placeholder:text-gray-500 focus:outline-none secondary-rimlight secondary-pink"
              style={{ fontFamily: 'Hind, sans-serif' }}
            />
          </div>
          <button
            onClick={handleAnalyze}
            disabled={!searchQuery.trim() || analyzeMutation.isPending}
            className="px-4 py-2 bg-pink-500/20 hover:bg-pink-500/40 disabled:bg-slate-700/50 disabled:text-gray-500 text-pink-300 rounded-lg transition-colors flex items-center gap-2 secondary-rimlight secondary-pink"
            style={{ fontFamily: 'Hind, sans-serif' }}
          >
            {analyzeMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Zap className="w-4 h-4" />
            )}
            Analyze
          </button>
        </div>

        {analyzeMutation.isPending && (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <Loader2 className="w-8 h-8 text-pink-500 animate-spin mx-auto mb-2" />
              <p className="text-sm text-gray-400" style={{ fontFamily: 'Hind, sans-serif' }}>
                Analyzing entity signals...
              </p>
            </div>
          </div>
        )}

        {result && !analyzeMutation.isPending && (
          <div className="flex-1 overflow-y-auto space-y-3">
            <div className={`p-3 rounded-lg bg-slate-800/50 ${tierGlow}`}>
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-lg bg-slate-700/50 ${tierColor}`}>
                  <IconComponent className="w-6 h-6" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-white text-lg" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                      {result.entity.name}
                    </span>
                    <span className={`px-2 py-0.5 rounded text-xs ${tierColor} bg-slate-700/50`} style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                      {result.classification.tier}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-gray-400" style={{ fontFamily: 'Hind, sans-serif' }}>
                    <span className="capitalize">{result.entity.type}</span>
                    <span>•</span>
                    <span>{result.entity.publisher}</span>
                  </div>
                </div>
                <div className="text-right">
                  <div className={`text-2xl ${tierColor}`} style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                    {result.score.toFixed(1)}
                  </div>
                  <div className="text-xs text-gray-500" style={{ fontFamily: 'Hind, sans-serif' }}>
                    TK Score
                  </div>
                </div>
              </div>
            </div>

            {result.isTrueKey && (
              <div className="flex items-center gap-2 p-2 rounded-lg bg-yellow-500/10 border border-yellow-500/30">
                <Crown className="w-4 h-4 text-yellow-400" />
                <span className="text-yellow-400 text-sm" style={{ fontFamily: 'Hind, sans-serif' }}>
                  TRUE KEY FRANCHISE ASSET
                </span>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
              {Object.entries(result.signals).map(([key, value]) => {
                const labels: Record<string, string> = {
                  mediaAppearances: 'Media',
                  merchandiseReach: 'Merch',
                  crossoverEvents: 'Crossovers',
                  culturalRecognition: 'Culture',
                  derivativeCharacters: 'Derivatives',
                  historicalSignificance: 'History',
                };
                return (
                  <div key={key} className="p-2 rounded bg-slate-800/30 text-center secondary-rimlight secondary-white">
                    <div className="text-lg text-white" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                      {value}
                    </div>
                    <div className="text-[10px] text-gray-500" style={{ fontFamily: 'Hind, sans-serif' }}>
                      {labels[key] || key}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="p-2 rounded bg-slate-800/30">
              <div className="text-xs text-gray-400 mb-1" style={{ fontFamily: 'Hind, sans-serif' }}>
                AI Analysis:
              </div>
              <p className="text-xs text-gray-300 leading-relaxed" style={{ fontFamily: 'Hind, sans-serif' }}>
                {result.classification.reasoning}
              </p>
            </div>

            {result.relatedAssets && result.relatedAssets.length > 0 && (
              <div className="p-2 rounded bg-slate-800/30">
                <div className="text-xs text-gray-400 mb-2" style={{ fontFamily: 'Hind, sans-serif' }}>
                  Related Assets:
                </div>
                <div className="flex flex-wrap gap-1">
                  {result.relatedAssets.slice(0, 8).map((asset, idx) => (
                    <span 
                      key={idx} 
                      className="px-2 py-0.5 rounded text-xs bg-pink-500/20 text-pink-300 secondary-rimlight secondary-pink"
                      style={{ fontFamily: 'Hind, sans-serif' }}
                    >
                      {asset}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {!result && !analyzeMutation.isPending && (
          <div className="flex-1 flex flex-col justify-center px-2">
            <div className="text-center text-gray-500 mb-4">
              <Crown className="w-10 h-10 mx-auto mb-2 opacity-30" />
              <p className="text-sm" style={{ fontFamily: 'Hind, sans-serif' }}>
                Enter a character or entity name
              </p>
              <p className="text-xs mt-1 mb-3" style={{ fontFamily: 'Hind, sans-serif' }}>
                e.g., Spider-Man, Batcave, Mjolnir
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-800/30 border border-pink-500/20">
              <p className="text-xs text-gray-400 leading-relaxed" style={{ fontFamily: 'Hind, sans-serif' }}>
                <span className="text-pink-400 font-medium">What is a True Key?</span> True Keys are franchise-defining assets - characters, locations, or items that drive merchandise, media, and cultural recognition. Our AI analyzes 6 key signals to score each entity's investment potential from S-Tier (legendary) to D-Tier (niche). High-scoring True Keys historically correlate with stronger comic valuations.
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
