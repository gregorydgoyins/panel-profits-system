import { useState, useCallback } from 'react';

export interface LossAutopsySummary {
  entryPrice: number;
  currentPrice: number;
  priceDiff: number;
  percentLoss: number;
  holdingPeriod: string;
  lossAmount: number | null;
}

export interface FailedAssumption {
  label: string;
  description: string;
  failureExplanation: string;
  learnModule: string;
  learnTitle: string;
  yourThesis: string;
  whatHappened: string;
}

export interface MarketForce {
  label: string;
  description: string;
  severity: 'high' | 'medium' | 'low';
  contributedTo: string;
}

export interface CurrentConditions {
  confidenceState: string;
  liquidity: number;
  activeCauses: number;
  brokerSentiment: 'bullish' | 'bearish' | 'neutral';
}

export interface LearnModule {
  moduleId: string;
  title: string;
  description: string;
  url: string;
}

export interface NextStep {
  action: string;
  label: string;
  description: string;
  url?: string;
}

export interface LossAutopsyData {
  ticker: string;
  status: 'loss' | 'profit';
  message?: string;
  percentChange?: number;
  summary?: LossAutopsySummary;
  failedAssumption?: FailedAssumption;
  marketForces?: MarketForce[];
  currentConditions?: CurrentConditions;
  learn?: LearnModule;
  nextSteps?: NextStep[];
  timestamp?: string;
}

export interface LossAutopsyRequest {
  ticker: string;
  entryPrice: number;
  currentPrice: number;
  quantity?: number;
  entryTimestamp?: string;
}

export function useLossAutopsy() {
  const [data, setData] = useState<LossAutopsyData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const analyzePosition = useCallback(async (request: LossAutopsyRequest) => {
    setIsLoading(true);
    setError(null);
    
    try {
      const response = await fetch('/api/loss-autopsy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      });
      
      const result = await response.json();
      
      if (!response.ok || !result.success) {
        throw new Error(result.error || 'Failed to analyze position');
      }
      
      setData(result.data);
      return result.data;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to analyze position';
      setError(message);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const reset = useCallback(() => {
    setData(null);
    setError(null);
  }, []);

  return {
    data,
    isLoading,
    error,
    analyzePosition,
    reset,
    isLoss: data?.status === 'loss',
  };
}

export function useMarketAssumptions() {
  const [assumptions, setAssumptions] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const fetchAssumptions = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/loss-autopsy/assumptions');
      const result = await response.json();
      if (result.success) {
        setAssumptions(result.data);
      }
    } catch (err) {
      console.error('Failed to fetch assumptions:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  return { assumptions, isLoading, fetchAssumptions };
}

export function useMarketForces() {
  const [forces, setForces] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const fetchForces = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/loss-autopsy/market-forces');
      const result = await response.json();
      if (result.success) {
        setForces(result.data);
      }
    } catch (err) {
      console.error('Failed to fetch market forces:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  return { forces, isLoading, fetchForces };
}
