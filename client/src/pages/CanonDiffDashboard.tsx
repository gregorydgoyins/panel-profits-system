import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  AlertTriangle, CheckCircle, Database, Eye, RefreshCw,
  TrendingUp, BarChart3, Newspaper, FileText
} from 'lucide-react';

interface CanonDiffResult {
  mode: string;
  canonicalCount: number;
  renderedCount: number;
  delta: number;
  missingIds: string[];
  reason: string | null;
  timestamp: string;
}

interface DiffSummary {
  trading: CanonDiffResult | null;
  portfolio: CanonDiffResult | null;
  news: CanonDiffResult | null;
  ticker: CanonDiffResult | null;
}

export default function CanonDiffDashboard() {
  const [refreshKey, setRefreshKey] = useState(0);

  const { data: diffData, isLoading, refetch } = useQuery<DiffSummary>({
    queryKey: ['/api/canon-diff', refreshKey],
    queryFn: async () => {
      const res = await fetch('/api/canon-diff');
      if (!res.ok) throw new Error('Failed to fetch canon diff');
      return res.json();
    },
    refetchInterval: 60000,
  });

  const handleRefresh = () => {
    setRefreshKey(prev => prev + 1);
    refetch();
  };

  const getDeltaStatus = (delta: number) => {
    if (delta === 0) return { color: 'text-green-400', bg: 'bg-green-500/10', icon: CheckCircle, label: 'ZERO DELTA' };
    if (delta < 100) return { color: 'text-yellow-400', bg: 'bg-yellow-500/10', icon: AlertTriangle, label: 'MINOR GAP' };
    return { color: 'text-red-400', bg: 'bg-red-500/10', icon: AlertTriangle, label: 'SIGNIFICANT GAP' };
  };

  const renderDiffCard = (title: string, icon: React.ReactNode, result: CanonDiffResult | null | undefined) => {
    if (!result) {
      return (
        <Card className="bg-gray-900/80 border-gray-700">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              {icon}
              <CardTitle className="text-lg text-white">{title}</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-gray-400 text-sm">Loading...</div>
          </CardContent>
        </Card>
      );
    }

    const status = getDeltaStatus(result.delta);
    const StatusIcon = status.icon;

    return (
      <Card className={`bg-gray-900/80 border-gray-700 ${status.bg}`}>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {icon}
              <CardTitle className="text-lg text-white">{title}</CardTitle>
            </div>
            <Badge className={`${status.color} ${status.bg} border-0`}>
              <StatusIcon className="w-3 h-3 mr-1" />
              {status.label}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-3 gap-4">
            <div className="text-center p-3 bg-black/40 rounded-lg">
              <div className="text-2xl font-bold text-cyan-400">
                {result.canonicalCount.toLocaleString()}
              </div>
              <div className="text-xs text-gray-400 uppercase tracking-wider">Canonical</div>
            </div>
            <div className="text-center p-3 bg-black/40 rounded-lg">
              <div className="text-2xl font-bold text-white">
                {result.renderedCount.toLocaleString()}
              </div>
              <div className="text-xs text-gray-400 uppercase tracking-wider">Rendered</div>
            </div>
            <div className="text-center p-3 bg-black/40 rounded-lg">
              <div className={`text-2xl font-bold ${status.color}`}>
                {result.delta.toLocaleString()}
              </div>
              <div className="text-xs text-gray-400 uppercase tracking-wider">Delta</div>
            </div>
          </div>

          {result.reason && (
            <div className="text-sm text-gray-400 p-2 bg-black/30 rounded">
              <span className="text-gray-500">Reason:</span> {result.reason}
            </div>
          )}

          {result.missingIds && result.missingIds.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs text-gray-400 uppercase tracking-wider">
                Missing UUIDs ({result.missingIds.length})
              </div>
              <ScrollArea className="h-24 bg-black/40 rounded p-2">
                <div className="space-y-1 font-mono text-xs text-red-400">
                  {result.missingIds.slice(0, 50).map((id, idx) => (
                    <div key={idx} className="truncate">{id}</div>
                  ))}
                  {result.missingIds.length > 50 && (
                    <div className="text-gray-500">...and {result.missingIds.length - 50} more</div>
                  )}
                </div>
              </ScrollArea>
            </div>
          )}

          <div className="text-xs text-gray-500">
            Last checked: {new Date(result.timestamp).toLocaleTimeString()}
          </div>
        </CardContent>
      </Card>
    );
  };

  const totalCanonical = (diffData?.trading?.canonicalCount || 0) + 
                          (diffData?.ticker?.canonicalCount || 0);
  const totalRendered = (diffData?.trading?.renderedCount || 0) + 
                         (diffData?.ticker?.renderedCount || 0);
  const totalDelta = totalCanonical - totalRendered;

  return (
    <div 
      className="min-h-screen p-6"
      style={{ 
        backgroundColor: '#000',
        fontFamily: 'Hind, sans-serif'
      }}
    >
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Database className="w-8 h-8 text-cyan-400" />
            <div>
              <h1 className="text-2xl font-bold text-white" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                Canon Diff Dashboard
              </h1>
              <p className="text-gray-400 text-sm">
                What exists in Supabase vs what the UI shows
              </p>
            </div>
          </div>
          <Button 
            onClick={handleRefresh}
            disabled={isLoading}
            className="bg-cyan-600 hover:bg-cyan-700"
          >
            <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>

        <Card className="bg-gray-900/80 border-gray-700">
          <CardContent className="py-6">
            <div className="grid grid-cols-4 gap-6">
              <div className="text-center">
                <div className="text-3xl font-bold text-cyan-400">
                  {totalCanonical.toLocaleString()}
                </div>
                <div className="text-sm text-gray-400">Total Canonical Records</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-white">
                  {totalRendered.toLocaleString()}
                </div>
                <div className="text-sm text-gray-400">Total Rendered</div>
              </div>
              <div className="text-center">
                <div className={`text-3xl font-bold ${totalDelta === 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {totalDelta.toLocaleString()}
                </div>
                <div className="text-sm text-gray-400">Total Delta</div>
              </div>
              <div className="text-center">
                <div className={`text-3xl font-bold ${totalDelta === 0 ? 'text-green-400' : 'text-yellow-400'}`}>
                  {totalCanonical > 0 ? ((totalRendered / totalCanonical) * 100).toFixed(1) : 0}%
                </div>
                <div className="text-sm text-gray-400">Visibility Rate</div>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {renderDiffCard(
            'Trading / Canon Market',
            <TrendingUp className="w-5 h-5 text-green-400" />,
            diffData?.trading
          )}
          {renderDiffCard(
            'Live Ticker',
            <BarChart3 className="w-5 h-5 text-blue-400" />,
            diffData?.ticker
          )}
          {renderDiffCard(
            'News Feed',
            <Newspaper className="w-5 h-5 text-purple-400" />,
            diffData?.news
          )}
          {renderDiffCard(
            'Portfolio',
            <FileText className="w-5 h-5 text-orange-400" />,
            diffData?.portfolio
          )}
        </div>

        <Card className="bg-gray-900/80 border-gray-700">
          <CardHeader>
            <CardTitle className="text-white flex items-center gap-2">
              <Eye className="w-5 h-5 text-cyan-400" />
              Canon Visibility Invariant
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div className="space-y-2">
                <div className="text-gray-400 uppercase tracking-wider text-xs">Required</div>
                <ul className="space-y-1 text-gray-300">
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-3 h-3 text-green-400" />
                    All data sourced from Supabase
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-3 h-3 text-green-400" />
                    No mock/placeholder data
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-3 h-3 text-green-400" />
                    Missing data labeled as unresolved
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-3 h-3 text-green-400" />
                    Pagination explicit and user-controlled
                  </li>
                </ul>
              </div>
              <div className="space-y-2">
                <div className="text-gray-400 uppercase tracking-wider text-xs">Prohibited</div>
                <ul className="space-y-1 text-gray-300">
                  <li className="flex items-center gap-2">
                    <AlertTriangle className="w-3 h-3 text-red-400" />
                    .slice(0, N) on canonical datasets
                  </li>
                  <li className="flex items-center gap-2">
                    <AlertTriangle className="w-3 h-3 text-red-400" />
                    DEFAULT_LIMIT constants
                  </li>
                  <li className="flex items-center gap-2">
                    <AlertTriangle className="w-3 h-3 text-red-400" />
                    Placeholder text
                  </li>
                  <li className="flex items-center gap-2">
                    <AlertTriangle className="w-3 h-3 text-red-400" />
                    UI-only fallbacks
                  </li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
