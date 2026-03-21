import { useQuery } from '@tanstack/react-query';
import type { PriceExplanation } from '../components/pricing/PriceConfidenceBadge';

export function usePriceExplanation(ticker: string | null | undefined, enabled = true) {
  return useQuery<PriceExplanation>({
    queryKey: ['price-explanation', ticker],
    queryFn: async () => {
      if (!ticker) throw new Error('No ticker provided');
      const response = await fetch(`/api/price-explanation/${encodeURIComponent(ticker)}`);
      if (!response.ok) throw new Error('Failed to fetch price explanation');
      const result = await response.json();
      if (!result.success) throw new Error(result.error || 'Unknown error');
      return result.data;
    },
    enabled: enabled && !!ticker,
    staleTime: 30000,
    refetchInterval: 60000,
  });
}

export function useBatchPriceExplanations(tickers: string[], enabled = true) {
  return useQuery<Record<string, PriceExplanation>>({
    queryKey: ['price-explanations-batch', tickers.join(',')],
    queryFn: async () => {
      if (tickers.length === 0) return {};
      const response = await fetch('/api/price-explanation/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tickers }),
      });
      if (!response.ok) throw new Error('Failed to fetch price explanations');
      const result = await response.json();
      if (!result.success) throw new Error(result.error || 'Unknown error');
      return result.data;
    },
    enabled: enabled && tickers.length > 0,
    staleTime: 30000,
    refetchInterval: 60000,
  });
}

export function useMarketSummary(enabled = true) {
  return useQuery({
    queryKey: ['market-summary'],
    queryFn: async () => {
      const response = await fetch('/api/price-explanation/market/summary');
      if (!response.ok) throw new Error('Failed to fetch market summary');
      const result = await response.json();
      if (!result.success) throw new Error(result.error || 'Unknown error');
      return result.data;
    },
    enabled,
    staleTime: 15000,
    refetchInterval: 30000,
  });
}
