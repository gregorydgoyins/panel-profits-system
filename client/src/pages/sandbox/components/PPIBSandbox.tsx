import type { OracleSignal } from "../replay-types";

type Props = {
  signals: OracleSignal[];
};

export function PPIBSandbox({ signals }: Props) {
  if (!signals?.length) return null;

  const getStateColor = (state: string) => {
    switch (state) {
      case "created": return "border-l-[#ffd700]";
      case "confirmed": return "border-l-[#00ff88]";
      case "decayed": return "border-l-[#ff8800]";
      case "invalidated": return "border-l-[#ff4444]";
      default: return "border-l-[#444]";
    }
  };

  return (
    <aside className="bg-[#0d0d10] border border-[#1a1a20] p-3">
      <h3 className="text-[11px] uppercase tracking-[2px] text-[#666] mb-3 pb-2 border-b border-[#1a1a20]">
        PPIB Signals
      </h3>
      
      {signals.map((s) => (
        <div key={s.id} className={`mb-3 p-3 bg-[#141418] border-l-[3px] ${getStateColor(s.signal_state)}`}>
          <div className="flex justify-between mb-2">
            <strong className="text-xs uppercase">{s.signal_class}</strong>
            <span className="text-[11px] uppercase text-[#888]">{s.signal_state}</span>
          </div>
          <div className="mb-2">
            <span className="text-[11px] text-[#666] mr-2">Strength:</span>
            <span className="text-sm font-bold">{s.signal_strength}</span>
            <div className="mt-1 h-1 bg-[#1a1a20] rounded overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-[#ffd700] to-[#ff8800] transition-all duration-300"
                style={{ width: `${Math.min(s.signal_strength, 100)}%` }}
              />
            </div>
          </div>
          <div className="text-[11px] text-[#666]">{s.canonical_ref_id}</div>
        </div>
      ))}
    </aside>
  );
}
