import { SupabaseClient } from '@supabase/supabase-js';
import { resolveBrokerLicense } from './resolveBrokerLicense';

export type BrokerGateResult =
  | { allowed: true; license_id: string; expires_at: string }
  | { allowed: false; reason: string };

export async function brokerDashboardGate(
  supabase: SupabaseClient,
  brokerId: string
): Promise<BrokerGateResult> {
  const license = await resolveBrokerLicense(supabase, brokerId);

  if (license.status !== 'active') {
    return {
      allowed: false,
      reason: license.status
    };
  }

  return {
    allowed: true,
    license_id: license.license_id,
    expires_at: license.expires_at
  };
}
