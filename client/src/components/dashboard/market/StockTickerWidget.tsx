import { useQuery } from '@tanstack/react-query';
import { TrendingUp, TrendingDown, DollarSign, LayoutGrid, List, Play, ChevronLeft, ChevronRight } from 'lucide-react';
import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useLocation } from 'wouter';
import { formatByTickerCompact } from '@/lib/utils';

interface TickerAsset {
  symbol: string;
  name: string;
  titleDisplay: string;      // Line 1: Series #Issue Variant
  gradingDisplay: string;    // Line 2: CGC 9.8 UNIVERSAL
  issueVolume: string;       // #42 or Vol. 2 #42
  variantLabel: string | null; // Newsstand, Direct Edition, etc.
  assetType: 'stock' | 'bond' | 'etf' | 'derivative' | 'gadget' | 'location' | 'franchise' | 'superhero' | 'superteam' | 'keyissue';
  currentPrice: number;
  changePercent: number;
  volume: number;
  category: string;
  publisher: string;
  rarity?: 'mythic' | 'legendary' | 'epic' | 'rare' | 'uncommon' | 'common';
}

type ViewMode = 'scroll' | 'cards' | 'grid';

const RARITY_STYLES: Record<string, { bg: string; border: string; glow: string }> = {
  mythic: { 
    bg: 'bg-gradient-to-r from-amber-500/20 to-orange-500/20', 
    border: 'border-amber-500/50',
    glow: 'shadow-[0_0_8px_rgba(245,158,11,0.4)]'
  },
  legendary: { 
    bg: 'bg-gradient-to-r from-purple-500/20 to-pink-500/20', 
    border: 'border-purple-500/50',
    glow: 'shadow-[0_0_6px_rgba(168,85,247,0.3)]'
  },
  epic: { 
    bg: 'bg-gradient-to-r from-indigo-500/15 to-blue-500/15', 
    border: 'border-indigo-500/40',
    glow: ''
  },
  rare: { 
    bg: 'bg-blue-500/10', 
    border: 'border-blue-500/30',
    glow: ''
  },
  uncommon: { 
    bg: 'bg-green-500/10', 
    border: 'border-green-500/30',
    glow: ''
  },
  common: { 
    bg: 'bg-gray-500/10', 
    border: 'border-gray-500/30',
    glow: ''
  },
};

const ERA_COLORS: Record<string, string> = {
  'Golden Age': 'text-amber-400',
  'Silver Age': 'text-slate-300',
  'Bronze Age': 'text-orange-400',
  'Copper Age': 'text-orange-300',
  'Modern Age': 'text-blue-400',
};

function formatPriceLocal(price: number, symbol?: string): string {
  if (symbol) {
    return formatByTickerCompact(price, symbol);
  }
  if (price >= 1000000) return `$${(price / 1000000).toFixed(2)}M`;
  if (price >= 1000) return `$${(price / 1000).toFixed(2)}K`;
  return `$${price.toFixed(2)}`;
}

const PIXELS_PER_SECOND = 12;
const CARDS_PER_PAGE = 5;

export function StockTickerWidget() {
  const trackRef = useRef<HTMLDivElement>(null);
  const isPausedRef = useRef(false);
  const [isPaused, setIsPaused] = useState(false);
  const positionRef = useRef(0);
  const animationFrameRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  const [, setLocation] = useLocation();
  const [viewMode, setViewMode] = useState<ViewMode>('scroll');
  const [carouselIndex, setCarouselIndex] = useState(0);

  const handleViewModeChange = useCallback((mode: ViewMode) => {
    setViewMode(mode);
    if (mode === 'scroll') {
      isPausedRef.current = false;
      setIsPaused(false);
      positionRef.current = 0;
    }
  }, []);

  const { data: rawData } = useQuery<{ success: boolean; data: any[] }>({
    queryKey: ['/api/ticker/equities'],
    refetchInterval: 10000,
  });
  
  const assets: TickerAsset[] = React.useMemo(() => {
    if (!rawData?.data) return [];
    return rawData.data.map((item: any) => ({
      symbol: item.symbol || '',
      name: item.display_name || '',
      titleDisplay: item.title_display || item.display_name || '',
      gradingDisplay: item.grading_display || item.grade_label || '',
      issueVolume: item.issue_volume || `#${item.issue || '1'}`,
      variantLabel: item.variant_label || null,
      assetType: 'stock' as const,
      currentPrice: item.share_price || 0,
      changePercent: item.delta_percent || 0,
      volume: item.shares_per_lot || 100,
      category: item.era || 'Modern Age',
      publisher: item.publisher || 'Independent',
      rarity: item.scarcity_tier || 'common',
    }));
  }, [rawData]);
  
  const isLoading = !rawData;

  const handleMouseEnter = useCallback(() => {
    if (viewMode === 'scroll') {
      isPausedRef.current = true;
      setIsPaused(true);
    }
  }, [viewMode]);

  const handleMouseLeave = useCallback(() => {
    if (viewMode === 'scroll') {
      isPausedRef.current = false;
      setIsPaused(false);
    }
  }, [viewMode]);

  useEffect(() => {
    if (viewMode !== 'scroll') {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
      return;
    }

    const track = trackRef.current;
    if (!track || assets.length === 0) return;

    lastTimeRef.current = performance.now();
    positionRef.current = 0;
    
    const animate = (currentTime: number) => {
      const deltaTime = currentTime - lastTimeRef.current;
      lastTimeRef.current = currentTime;
      
      if (track && !isPausedRef.current) {
        const pixelsToMove = (PIXELS_PER_SECOND * deltaTime) / 1000;
        positionRef.current -= pixelsToMove;
        
        const trackWidth = track.scrollWidth / 2;
        if (trackWidth > 0 && Math.abs(positionRef.current) >= trackWidth) {
          positionRef.current = 0;
        }
        
        track.style.transform = `translateX(${positionRef.current}px)`;
      }
      
      animationFrameRef.current = requestAnimationFrame(animate);
    };

    animationFrameRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
    };
  }, [assets.length, viewMode]);

  const handleAssetClick = useCallback((e: React.MouseEvent, asset: TickerAsset) => {
    e.preventDefault();
    e.stopPropagation();
    setLocation(`/ticker/${encodeURIComponent(asset.symbol)}`);
  }, [setLocation]);

  const handlePrevPage = useCallback(() => {
    setCarouselIndex(prev => Math.max(0, prev - CARDS_PER_PAGE));
  }, []);

  const handleNextPage = useCallback(() => {
    setCarouselIndex(prev => Math.min(assets.length - CARDS_PER_PAGE, prev + CARDS_PER_PAGE));
  }, [assets.length]);

  if (isLoading || assets.length === 0) {
    return (
      <div className="w-full bg-card border-b border-border h-10 flex items-center justify-center">
        <div className="text-muted-foreground text-sm font-mono">
          Loading stock prices...
        </div>
      </div>
    );
  }

  const duplicatedAssets = [...assets, ...assets];
  const visibleCards = assets.slice(carouselIndex, carouselIndex + CARDS_PER_PAGE);

  const renderAssetItem = (asset: TickerAsset, index: number, compact: boolean = true) => {
    const rarityStyle = asset.rarity ? RARITY_STYLES[asset.rarity] : RARITY_STYLES.common;
    const eraColor = ERA_COLORS[asset.category] || 'text-foreground';
    
    if (compact) {
      return (
        <button
          key={`${asset.symbol}-${index}`}
          onClick={(e) => handleAssetClick(e, asset)}
          className={`inline-flex items-center gap-3 px-4 h-full border-r border-border/30 
            hover:bg-primary/20 transition-all cursor-pointer group
            ${rarityStyle.bg} ${rarityStyle.glow}`}
          title={`${asset.titleDisplay} - ${asset.gradingDisplay}`}
        >
          {/* Line 1: Title + Variant */}
          <div className="flex flex-col items-start min-w-[140px]">
            <span className={`text-xs font-semibold text-white truncate max-w-[140px]`}>
              {asset.titleDisplay}
            </span>
            {/* Line 2: Grading Info */}
            <span className="text-[9px] text-gray-400 truncate max-w-[140px]">
              {asset.gradingDisplay}
            </span>
          </div>
          
          <span className="font-mono text-sm text-foreground font-medium">
            {formatPriceLocal(asset.currentPrice, asset.symbol)}
          </span>
          
          <div className={`flex items-center gap-0.5 ${
            asset.changePercent > 0 
              ? 'text-green-400' 
              : asset.changePercent < 0 
                ? 'text-red-400' 
                : 'text-yellow-400'
          }`}>
            {asset.changePercent > 0 ? (
              <TrendingUp className="w-3 h-3" />
            ) : asset.changePercent < 0 ? (
              <TrendingDown className="w-3 h-3" />
            ) : null}
            <span className="font-mono text-xs">
              {asset.changePercent > 0 ? '+' : ''}{asset.changePercent.toFixed(2)}%
            </span>
          </div>
          
          {/* Publisher badge */}
          <span className="text-[9px] text-cyan-400/80 font-medium">
            {asset.publisher}
          </span>
        </button>
      );
    }

    return (
      <button
        key={`${asset.symbol}-${index}`}
        onClick={(e) => handleAssetClick(e, asset)}
        className={`flex flex-col p-2 rounded border cursor-pointer hover:bg-primary/10 transition-all
          ${rarityStyle.bg} ${rarityStyle.border} ${rarityStyle.glow}`}
        title={`${asset.titleDisplay} - ${asset.gradingDisplay}`}
      >
        {/* Row 1: Title + Variant */}
        <span className={`text-xs font-semibold text-white truncate w-full`}>
          {asset.titleDisplay}
        </span>
        {/* Row 2: Grading Info */}
        <span className="text-[9px] text-gray-400 truncate w-full mb-1">
          {asset.gradingDisplay}
        </span>
        {/* Row 3: Price + Change */}
        <div className="flex items-center justify-between w-full">
          <span className="font-mono text-sm text-foreground font-medium">
            {formatPriceLocal(asset.currentPrice, asset.symbol)}
          </span>
          <div className={`flex items-center gap-0.5 ${
            asset.changePercent > 0 ? 'text-green-400' : asset.changePercent < 0 ? 'text-red-400' : 'text-yellow-400'
          }`}>
            {asset.changePercent > 0 ? <TrendingUp className="w-3 h-3" /> : asset.changePercent < 0 ? <TrendingDown className="w-3 h-3" /> : null}
            <span className="font-mono text-[10px]">
              {asset.changePercent > 0 ? '+' : ''}{asset.changePercent.toFixed(1)}%
            </span>
          </div>
        </div>
        {/* Row 4: Publisher */}
        <span className="text-[9px] text-cyan-400/80 truncate w-full">
          {asset.publisher}
        </span>
      </button>
    );
  };

  const renderScrollView = () => (
    <div className="flex-1 overflow-hidden">
      <div
        ref={trackRef}
        className="flex items-center h-10 whitespace-nowrap will-change-transform"
        style={{ display: 'inline-flex' }}
      >
        {duplicatedAssets.map((asset, index) => renderAssetItem(asset, index, true))}
      </div>
    </div>
  );

  const renderCardsView = () => (
    <div className="flex-1 flex items-center gap-1 px-2 overflow-hidden">
      <button
        onClick={handlePrevPage}
        disabled={carouselIndex === 0}
        className="p-1 hover:bg-primary/20 rounded disabled:opacity-30 disabled:cursor-not-allowed shrink-0"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>
      <div className="flex-1 flex items-center gap-1 justify-center overflow-hidden">
        {visibleCards.map((asset, index) => (
          <div key={`card-${asset.symbol}-${index}`} className="flex-1 max-w-[120px] min-w-[90px]">
            {renderAssetItem(asset, carouselIndex + index, false)}
          </div>
        ))}
      </div>
      <button
        onClick={handleNextPage}
        disabled={carouselIndex >= assets.length - CARDS_PER_PAGE}
        className="p-1 hover:bg-primary/20 rounded disabled:opacity-30 disabled:cursor-not-allowed shrink-0"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );

  const renderGridView = () => (
    <div className="flex-1 grid grid-cols-6 gap-1 p-1 overflow-hidden">
      {assets.slice(0, 12).map((asset, index) => (
        <div key={`grid-${asset.symbol}-${index}`}>
          {renderAssetItem(asset, index, false)}
        </div>
      ))}
    </div>
  );

  const containerHeight = viewMode === 'scroll' ? 'h-10' : viewMode === 'cards' ? 'h-16' : 'h-auto min-h-[120px]';

  return (
    <div 
      className={`w-full bg-card/90 border-b border-border overflow-hidden relative ${containerHeight}`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      data-testid="widget-stock-ticker"
    >
      <div className={`flex ${viewMode === 'grid' ? 'flex-col' : 'items-center'} h-full`}>
        <div className={`bg-indigo-600/80 px-3 ${viewMode === 'grid' ? 'py-1' : 'h-full'} flex items-center justify-between font-mono text-[11px] text-white shrink-0 z-10 border-r border-indigo-500/50`}>
          <div className="flex items-center uppercase tracking-wider">
            <DollarSign className="w-3 h-3 mr-1" />
            STK
          </div>
          <div className="flex items-center gap-1 ml-3">
            <button
              onClick={() => handleViewModeChange('scroll')}
              className={`p-1 rounded transition-colors ${viewMode === 'scroll' ? 'bg-white/20' : 'hover:bg-white/10'}`}
              title="Scroll view"
            >
              <Play className="w-3 h-3" />
            </button>
            <button
              onClick={() => handleViewModeChange('cards')}
              className={`p-1 rounded transition-colors ${viewMode === 'cards' ? 'bg-white/20' : 'hover:bg-white/10'}`}
              title="Card view"
            >
              <List className="w-3 h-3" />
            </button>
            <button
              onClick={() => handleViewModeChange('grid')}
              className={`p-1 rounded transition-colors ${viewMode === 'grid' ? 'bg-white/20' : 'hover:bg-white/10'}`}
              title="Grid view"
            >
              <LayoutGrid className="w-3 h-3" />
            </button>
          </div>
        </div>
        
        {viewMode === 'scroll' && renderScrollView()}
        {viewMode === 'cards' && renderCardsView()}
        {viewMode === 'grid' && renderGridView()}
        
        {viewMode === 'scroll' && (
          <div className={`px-2 h-full flex items-center text-[10px] shrink-0 z-10 border-l border-border font-mono ${
            isPaused ? 'bg-amber-500/20 text-amber-400' : 'bg-muted/30 text-muted-foreground'
          }`}>
            {isPaused ? 'PAUSED' : `${assets.length} stocks`}
          </div>
        )}
      </div>
    </div>
  );
}
