import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'wouter';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ChevronLeft, ChevronRight, Database, BookOpen, Layers, Tag, User, Calendar, DollarSign, TrendingUp, AlertCircle } from 'lucide-react';

interface CanonAsset {
  id: string;
  asset_id: string;
  asset_class: string;
  asset_subclass: string;
  instrument_type: string;
  asset_type: string;
  symbol: string;
  display_name: string;
  series: string;
  issue_number: number;
  current_price: number;
  whole_asset_value: number;
  share_price: number;
  publisher: string;
  era: string;
  era_display: string;
  year: number;
  is_key: boolean;
  key_score: number;
  key_reason: string | null;
  grade_value: number | null;
  grade_label: string;
  scarcity_tier: string;
  cover_image_url: string;
  creators: string[] | null;
  creator_resolved: boolean;
  creator_display: string;
}

interface CanonMarketResponse {
  success: boolean;
  data: CanonAsset[];
  count: number;
  total: number;
  page: number;
  per_page: number;
  total_pages: number;
  mode: string;
  source: string;
  filters_applied: {
    publisher: string | null;
    era: string | null;
    is_key: boolean | null;
  };
}

const ERAS = ['all', 'golden', 'silver', 'bronze', 'copper', 'modern'] as const;
const PUBLISHERS = ['all', 'Marvel Comics', 'DC Comics', 'Image Comics', 'Dark Horse Comics', 'IDW Publishing', 'Archie Comics', 'Valiant Comics', 'Independent'] as const;

const scarcityColors: Record<string, string> = {
  legendary: 'bg-amber-500/20 text-amber-300 border-amber-500/50',
  epic: 'bg-purple-500/20 text-purple-300 border-purple-500/50',
  rare: 'bg-blue-500/20 text-blue-300 border-blue-500/50',
  uncommon: 'bg-green-500/20 text-green-300 border-green-500/50',
  common: 'bg-gray-500/20 text-gray-300 border-gray-500/50',
};

const eraColors: Record<string, string> = {
  golden: 'bg-yellow-500/20 text-yellow-300',
  silver: 'bg-gray-400/20 text-gray-300',
  bronze: 'bg-orange-700/20 text-orange-300',
  copper: 'bg-amber-700/20 text-amber-300',
  modern: 'bg-cyan-500/20 text-cyan-300',
};

export default function CanonMarketPage() {
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(50);
  const [eraFilter, setEraFilter] = useState<string>('all');
  const [publisherFilter, setPublisherFilter] = useState<string>('all');
  const [keyOnly, setKeyOnly] = useState<boolean | null>(null);

  const queryParams = new URLSearchParams({
    page: page.toString(),
    per_page: perPage.toString(),
    ...(eraFilter !== 'all' && { era: eraFilter }),
    ...(publisherFilter !== 'all' && { publisher: publisherFilter }),
    ...(keyOnly !== null && { is_key: keyOnly.toString() }),
  });

  const { data, isLoading, error, refetch } = useQuery<CanonMarketResponse>({
    queryKey: ['canon-market', page, perPage, eraFilter, publisherFilter, keyOnly],
    queryFn: async () => {
      const res = await fetch(`/api/market/canon?${queryParams}`);
      if (!res.ok) throw new Error('Failed to fetch canon market');
      return res.json();
    },
  });

  const handlePageChange = (newPage: number) => {
    if (newPage >= 1 && (!data || newPage <= data.total_pages)) {
      setPage(newPage);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-white flex items-center gap-3">
              <Database className="w-8 h-8 text-amber-500" />
              Canon Market
            </h1>
            <p className="text-muted-foreground mt-1">
              Full-depth canonical asset registry - {data?.total?.toLocaleString() || '...'} total records
            </p>
          </div>
          <Badge variant="outline" className="text-amber-500 border-amber-500/50">
            Mode: {data?.mode?.toUpperCase() || 'CANON'}
          </Badge>
        </div>

        <Card className="bg-zinc-900/50 border-zinc-800">
          <CardHeader className="pb-4">
            <CardTitle className="text-lg flex items-center gap-2">
              <Layers className="w-5 h-5 text-blue-400" />
              Filters
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Era</label>
                <Select value={eraFilter} onValueChange={(v) => { setEraFilter(v); setPage(1); }}>
                  <SelectTrigger className="bg-zinc-800 border-zinc-700">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ERAS.map(era => (
                      <SelectItem key={era} value={era}>
                        {era === 'all' ? 'All Eras' : `${era.charAt(0).toUpperCase()}${era.slice(1)} Age`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Publisher</label>
                <Select value={publisherFilter} onValueChange={(v) => { setPublisherFilter(v); setPage(1); }}>
                  <SelectTrigger className="bg-zinc-800 border-zinc-700">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PUBLISHERS.map(pub => (
                      <SelectItem key={pub} value={pub}>
                        {pub === 'all' ? 'All Publishers' : pub}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Key Issues</label>
                <Select 
                  value={keyOnly === null ? 'all' : keyOnly.toString()} 
                  onValueChange={(v) => { setKeyOnly(v === 'all' ? null : v === 'true'); setPage(1); }}
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Issues</SelectItem>
                    <SelectItem value="true">Key Issues Only</SelectItem>
                    <SelectItem value="false">Non-Key Only</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Per Page</label>
                <Select value={perPage.toString()} onValueChange={(v) => { setPerPage(parseInt(v)); setPage(1); }}>
                  <SelectTrigger className="bg-zinc-800 border-zinc-700">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="25">25</SelectItem>
                    <SelectItem value="50">50</SelectItem>
                    <SelectItem value="100">100</SelectItem>
                    <SelectItem value="250">250</SelectItem>
                    <SelectItem value="500">500</SelectItem>
                    <SelectItem value="1000">1000</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-end">
                <Button 
                  variant="outline" 
                  onClick={() => refetch()} 
                  className="w-full border-zinc-700"
                >
                  Refresh
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {isLoading && (
          <div className="flex items-center justify-center py-20">
            <div className="animate-spin w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full" />
            <span className="ml-3 text-muted-foreground">Loading canonical data...</span>
          </div>
        )}

        {error && (
          <Card className="bg-red-950/30 border-red-800">
            <CardContent className="py-8 text-center">
              <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
              <p className="text-red-400">Failed to load canonical market data</p>
              <p className="text-sm text-muted-foreground mt-2">{(error as Error).message}</p>
            </CardContent>
          </Card>
        )}

        {data?.data && (
          <>
            <div className="grid grid-cols-1 gap-4">
              {data.data.map((asset) => (
                <Link key={asset.id} href={`/asset/${asset.id}`}>
                  <Card className="bg-zinc-900/50 border-zinc-800 hover:border-zinc-600 transition-colors cursor-pointer">
                    <CardContent className="p-4">
                      <div className="flex items-start gap-4">
                        <div className="w-16 h-24 bg-zinc-800 rounded overflow-hidden flex-shrink-0">
                          <img 
                            src={asset.cover_image_url} 
                            alt={asset.display_name}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = 'https://placehold.co/400x600/333/666?text=No+Cover';
                            }}
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <h3 className="font-semibold text-white truncate">{asset.display_name}</h3>
                              <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                                <span className="font-mono text-amber-500">{asset.symbol}</span>
                                <span>|</span>
                                <span>{asset.publisher}</span>
                              </div>
                            </div>
                            <div className="text-right flex-shrink-0">
                              <div className="text-lg font-bold text-green-400">${asset.current_price.toFixed(2)}</div>
                              <div className="text-xs text-muted-foreground">WAV: ${asset.whole_asset_value.toLocaleString()}</div>
                            </div>
                          </div>
                          
                          <div className="mt-3 flex flex-wrap gap-2">
                            <Badge className={`text-xs ${eraColors[asset.era] || 'bg-zinc-700'}`}>
                              <Calendar className="w-3 h-3 mr-1" />
                              {asset.era_display}
                            </Badge>
                            <Badge variant="outline" className="text-xs border-zinc-600">
                              <Tag className="w-3 h-3 mr-1" />
                              {asset.asset_class}/{asset.asset_subclass}
                            </Badge>
                            <Badge variant="outline" className="text-xs border-zinc-600">
                              <Layers className="w-3 h-3 mr-1" />
                              {asset.instrument_type}
                            </Badge>
                            <Badge className={`text-xs ${scarcityColors[asset.scarcity_tier] || 'bg-zinc-700'}`}>
                              {asset.scarcity_tier}
                            </Badge>
                            {asset.is_key && (
                              <Badge className="text-xs bg-amber-500/20 text-amber-300 border-amber-500/50">
                                <TrendingUp className="w-3 h-3 mr-1" />
                                Key Issue ({asset.key_score})
                              </Badge>
                            )}
                          </div>

                          <div className="mt-2 flex items-center gap-4 text-xs">
                            <span className={`flex items-center gap-1 ${asset.creator_resolved ? 'text-green-400' : 'text-amber-400'}`}>
                              <User className="w-3 h-3" />
                              {asset.creator_display}
                            </span>
                            <span className="text-muted-foreground">
                              Grade: {asset.grade_label}
                            </span>
                            {asset.key_reason && (
                              <span className="text-amber-400 truncate max-w-xs">
                                {asset.key_reason}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>

            <Card className="bg-zinc-900/50 border-zinc-800">
              <CardContent className="py-4">
                <div className="flex items-center justify-between">
                  <div className="text-sm text-muted-foreground">
                    Showing {((page - 1) * perPage) + 1} - {Math.min(page * perPage, data.total)} of {data.total.toLocaleString()} records
                  </div>
                  <div className="flex items-center gap-2">
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => handlePageChange(page - 1)}
                      disabled={page === 1}
                      className="border-zinc-700"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </Button>
                    <span className="text-sm px-3">
                      Page {page} of {data.total_pages.toLocaleString()}
                    </span>
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => handlePageChange(page + 1)}
                      disabled={page >= data.total_pages}
                      className="border-zinc-700"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
