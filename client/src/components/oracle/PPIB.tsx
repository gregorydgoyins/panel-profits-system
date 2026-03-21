/**
 * CONSTITUTIONAL FILE
 * Modification requires architect approval.
 * 
 * PPIB Signal Board - Renders Oracle signals as visual states only.
 * No explanations, no predictions, no advice. Tier visibility only.
 */

import React from "react";
import { OracleSignal, Tier } from "../../lib/oracleTypes";

type PPIBSignalProps = React.JSX.IntrinsicAttributes & {
  signal: OracleSignal;
  viewerTier: Tier;
};

export function PPIBSignal({ signal, viewerTier }: PPIBSignalProps) {
  if (!signal) {
    console.warn("ORACLE DATA ABSENT — UI RENDERING NOTHING [PPIBSignal]");
    return null;
  }
  if (!signal.tier_visibility.includes(viewerTier)) return null;

  return (
    <li 
      data-state={signal.signal_state} 
      data-oracle-version={signal.oracle_version}
    >
      <strong>{signal.signal_class}</strong>
      <span>{signal.signal_strength}</span>
    </li>
  );
}

type PPIBListProps = {
  signals: OracleSignal[];
  viewerTier: Tier;
};

export function PPIBList({ signals, viewerTier }: PPIBListProps) {
  if (!signals || signals.length === 0) {
    console.warn("ORACLE DATA ABSENT — UI RENDERING NOTHING [PPIBList]");
    return null;
  }
  const visible = signals.filter(s => s.tier_visibility.includes(viewerTier));
  
  if (visible.length === 0) return null;

  return (
    <ul>
      {visible.map(s => (
        <PPIBSignal key={s.id} signal={s} viewerTier={viewerTier} />
      ))}
    </ul>
  );
}
