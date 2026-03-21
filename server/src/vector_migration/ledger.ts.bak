// ============================================================================
// VECTOR MIGRATION LEDGER — DECLARATIVE ONLY
// ============================================================================
// This module is READ-ONLY.
// It does NOT trigger migrations.
// It does NOT write automatically.
// It does NOT authorize deletions.
// It exists only to make migration state visible and auditable.
//
// Any code that attempts to:
// - write to this table automatically
// - trigger re-embedding
// - delete legacy vectors
// is in violation of system architecture.
//
// Source of truth: Supabase table `vector_migration_ledger`.
// ============================================================================

import { supabase } from "../../services/supabaseClient";

export type VectorMigrationLedgerRow = {
  id: string;
  source_type: string;
  source_id: string;
  source_text_hash: string;

  legacy_index: string;
  legacy_dimension: number;
  legacy_vector_id: string;

  reembedded: boolean;
  new_index: string | null;
  new_dimension: number | null;
  new_vector_id: string | null;

  verified: boolean;
  verified_by: string | null;
  verified_at: string | null;

  retirement_candidate: boolean;
  retirement_approved: boolean;
  retirement_approved_by: string | null;
  retirement_approved_at: string | null;

  created_at: string;
  updated_at: string;
};

// READ-ONLY ACCESSOR — FOR VISIBILITY ONLY
export async function getVectorMigrationLedger(limit = 100) {
  const { data, error } = await supabase
    .from("vector_migration_ledger")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(`Ledger read failed: ${error.message}`);
  }

  return data as VectorMigrationLedgerRow[];
}
