import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";

export interface OracleInterpretation {
  asset_id: string;
  sentiment: "bullish" | "neutral" | "bearish";
  confidence_score: number;
  price_stability: string;
  interpretation_version: number;
  generated_at: string;
}

export interface OracleNarrative {
  asset_id: string;
  narrative_type: "summary" | "risk" | "outlook" | "context";
  narrative_text: string;
  model_used?: string;
  generated_at: string;
}

export interface OracleSignal {
  id: string;
  subject_key?: string;
  subject_type?: string;
  signal_type?: string;
  truth_tier?: "verified" | "probable" | "speculative";
  confidence?: number;
  score?: number;
  created_at: string;
  extra: Record<string, any>;
}

export interface UseOracleReadResult {
  interpretation: OracleInterpretation | null;
  narrative: OracleNarrative | null;
  signals: OracleSignal[];
  hasOracle: boolean;
  isLoading: boolean;
  error: string | null;
}

export function useOracleRead(assetId: string | undefined): UseOracleReadResult {
  const [interpretation, setInterpretation] = useState<OracleInterpretation | null>(null);
  const [narrative, setNarrative] = useState<OracleNarrative | null>(null);
  const [signals, setSignals] = useState<OracleSignal[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!assetId) {
      setInterpretation(null);
      setNarrative(null);
      setSignals([]);
      return;
    }

    const fetchOracleData = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const [interpResult, narrResult, sigResult] = await Promise.all([
          supabase
            .from("oracle_interpretations")
            .select(`
              asset_id,
              sentiment,
              confidence_score,
              price_stability,
              interpretation_version,
              generated_at
            `)
            .eq("asset_id", assetId)
            .order("generated_at", { ascending: false })
            .limit(1),

          supabase
            .from("oracle_narratives")
            .select(`
              asset_id,
              narrative_type,
              narrative_text,
              model_used,
              generated_at
            `)
            .eq("asset_id", assetId)
            .order("generated_at", { ascending: false })
            .limit(1),

          supabase
            .from("oracle_signals")
            .select(`
              id,
              subject_key,
              subject_type,
              signal_type,
              truth_tier,
              confidence,
              score,
              created_at,
              extra
            `)
            .eq("subject_key", assetId)
            .order("created_at", { ascending: false })
        ]);

        const interpData = interpResult.data?.[0] ?? null;
        const narrData = narrResult.data?.[0] ?? null;
        setInterpretation(interpData);
        setNarrative(narrData);
        setSignals(sigResult.data ?? []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to fetch Oracle data");
      } finally {
        setIsLoading(false);
      }
    };

    fetchOracleData();
  }, [assetId]);

  return {
    interpretation,
    narrative,
    signals,
    hasOracle: !!interpretation,
    isLoading,
    error
  };
}
