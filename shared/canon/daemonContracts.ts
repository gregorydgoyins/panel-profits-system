import { assertInvariant } from './assertInvariants';

export type DaemonRole = 'sword' | 'shield' | 'hammer' | 'oracle';

interface DaemonContract {
  role: DaemonRole;
  canRead: string[];
  canWrite: string[];
  canUpdate: string[];
  canDelete: string[];
  forbidden: string[];
}

const CANON_TABLES = [
  'canon_assets',
  'canon_primary_equities',
  'canon_equity_subtypes',
  'canon_composites',
  'canon_composite_constituents',
  'canon_funds',
  'canon_fund_holdings',
  'canon_indices',
  'canon_debt_instruments',
  'canon_debt_references',
  'canon_derivatives',
  'canon_derivative_references',
  'canon_swaps',
] as const;

const PIPELINE_TABLES = [
  'raw_facts',
  'chain_claims',
  'chain_facts',
  'oracle_interpretations',
  'graded_price_claims',
  'p0_anchors',
] as const;

export const DAEMON_CONTRACTS: Record<DaemonRole, DaemonContract> = {
  sword: {
    role: 'sword',
    canRead: [],
    canWrite: ['raw_facts'],
    canUpdate: [],
    canDelete: [],
    forbidden: [...CANON_TABLES, 'chain_claims', 'chain_facts', 'oracle_interpretations'],
  },
  shield: {
    role: 'shield',
    canRead: ['raw_facts'],
    canWrite: ['chain_claims'],
    canUpdate: [],
    canDelete: [],
    forbidden: [...CANON_TABLES, 'oracle_interpretations'],
  },
  hammer: {
    role: 'hammer',
    canRead: ['chain_claims', 'chain_facts', 'raw_facts', ...CANON_TABLES],
    canWrite: [...CANON_TABLES, 'chain_facts', 'p0_anchors', 'graded_price_claims'],
    canUpdate: [],
    canDelete: [],
    forbidden: ['oracle_interpretations'],
  },
  oracle: {
    role: 'oracle',
    canRead: [...CANON_TABLES, ...PIPELINE_TABLES],
    canWrite: ['oracle_interpretations'],
    canUpdate: [],
    canDelete: [],
    forbidden: [...CANON_TABLES.map(t => `WRITE:${t}`), ...CANON_TABLES.map(t => `UPDATE:${t}`)],
  },
};

export function validateDaemonWrite(role: DaemonRole, table: string): void {
  const contract = DAEMON_CONTRACTS[role];

  assertInvariant(
    contract.canWrite.includes(table),
    'DAEMON_WRITE_VIOLATION',
    `Daemon [${role}] is NOT allowed to write to [${table}]. Allowed: [${contract.canWrite.join(', ')}]`
  );

  assertInvariant(
    !contract.forbidden.includes(table),
    'DAEMON_FORBIDDEN_TABLE',
    `Daemon [${role}] is FORBIDDEN from touching [${table}]`
  );
}

export function validateDaemonRead(role: DaemonRole, table: string): void {
  const contract = DAEMON_CONTRACTS[role];

  if (contract.canRead.length === 0) {
    return;
  }

  assertInvariant(
    contract.canRead.includes(table),
    'DAEMON_READ_VIOLATION',
    `Daemon [${role}] is NOT allowed to read from [${table}]. Allowed: [${contract.canRead.join(', ')}]`
  );
}

export function validateDaemonUpdate(role: DaemonRole, table: string): void {
  assertInvariant(
    false,
    'DAEMON_UPDATE_FORBIDDEN',
    `Daemon [${role}] attempted UPDATE on [${table}]. Canon tables are immutable. No daemon may UPDATE.`
  );
}

export function validateDaemonDelete(role: DaemonRole, table: string): void {
  assertInvariant(
    false,
    'DAEMON_DELETE_FORBIDDEN',
    `Daemon [${role}] attempted DELETE on [${table}]. Canon tables are immutable. No daemon may DELETE.`
  );
}

export function validateHammerInsertOnly(operation: 'INSERT' | 'UPDATE' | 'DELETE', table: string): void {
  if (CANON_TABLES.includes(table as any)) {
    assertInvariant(
      operation === 'INSERT',
      'HAMMER_MUTATION_VIOLATION',
      `Hammer attempted ${operation} on canon table [${table}]. Only INSERT is allowed.`
    );
  }
}

export function getDaemonContract(role: DaemonRole): DaemonContract {
  return { ...DAEMON_CONTRACTS[role] };
}
