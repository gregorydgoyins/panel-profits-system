import type { OracleInterpretation, OracleNarrative } from "../replay-types";

type Props = {
  interpretations: OracleInterpretation[];
  narratives: OracleNarrative[];
};

export function NightOwlSandbox({ interpretations, narratives }: Props) {
  if (!interpretations?.length && !narratives?.length) return null;

  return (
    <section className="bg-[#0d0d10] border border-[#1a1a20] p-4">
      <h3 className="text-[11px] uppercase tracking-[2px] text-[#666] mb-3 pb-2 border-b border-[#1a1a20]">
        Night Owl Intelligence
      </h3>
      
      {interpretations?.map((i) => (
        <div key={i.id} className="mb-4 pb-4 border-b border-[#1a1a20]">
          <div className="flex justify-between mb-2">
            <span className="text-[11px] uppercase text-[#888]">{i.interpretation_class}</span>
            <span className="text-xs text-[#ffd700]">{Math.round(i.confidence_score * 100)}%</span>
          </div>
          <p className="text-sm leading-relaxed text-[#ccc]">{i.summary}</p>
        </div>
      ))}

      {narratives?.map((n) => (
        <article key={n.id} className="mb-4">
          <h4 className="text-base text-white mb-2">{n.headline}</h4>
          <p className="text-sm leading-relaxed text-[#aaa]">{n.body}</p>
          <div className="mt-2 text-[11px] text-[#666] flex gap-3">
            <span>{n.narrative_style}</span>
            <span>{n.narrative_tone}</span>
          </div>
        </article>
      ))}
    </section>
  );
}
