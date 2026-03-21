/**
 * CONSTITUTIONAL FILE
 * Modification requires architect approval.
 * 
 * NightOwl - Renders Oracle interpretations + narratives verbatim.
 * No selection, no sorting, no transformation. Tier visibility only.
 */

import { OracleInterpretation, OracleNarrative, Tier } from "../../lib/oracleTypes";

type NightOwlProps = {
  interpretation: OracleInterpretation;
  narrative: OracleNarrative;
  viewerTier: Tier;
};

export function NightOwl({ interpretation, narrative, viewerTier }: NightOwlProps) {
  if (!interpretation || !narrative) {
    console.warn("ORACLE DATA ABSENT — UI RENDERING NOTHING [NightOwl]");
    return null;
  }
  if (!interpretation.tier_visibility.includes(viewerTier)) return null;
  if (!narrative.tier_visibility.includes(viewerTier)) return null;

  return (
    <section data-oracle-version={interpretation.oracle_version}>
      <h2>{narrative.headline}</h2>
      <p>{interpretation.summary}</p>
      <article>{narrative.body}</article>
    </section>
  );
}
