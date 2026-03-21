import type { DepthData } from "../replay-types";

type Props = {
  depth: DepthData | undefined;
};

export function DepthPanelSandbox({ depth }: Props) {
  if (!depth) return null;

  return (
    <div className="bg-[#0d0d10] border border-[#1a1a20] p-3">
      <h3 className="text-[11px] uppercase tracking-[2px] text-[#666] mb-3 pb-2 border-b border-[#1a1a20]">
        Market Depth
      </h3>
      
      <div className="flex gap-3">
        <div className="flex-1">
          <h4 className="text-xs text-[#666] mb-2">Bids</h4>
          {depth.bids.map((b, i) => (
            <div key={i} className="flex justify-between py-1 text-xs">
              <span className="text-[#00ff88]">${b.price.toFixed(2)}</span>
              <span className="text-[#888]">× {b.size}</span>
            </div>
          ))}
        </div>
        
        <div className="flex-1">
          <h4 className="text-xs text-[#666] mb-2">Asks</h4>
          {depth.asks.map((a, i) => (
            <div key={i} className="flex justify-between py-1 text-xs">
              <span className="text-[#ff4444]">${a.price.toFixed(2)}</span>
              <span className="text-[#888]">× {a.size}</span>
            </div>
          ))}
        </div>
      </div>

      {depth.bids.length > 0 && depth.asks.length > 0 && (
        <div className="mt-3 pt-2 border-t border-[#2a2a30] text-xs text-[#888]">
          Spread: ${(depth.asks[0].price - depth.bids[0].price).toFixed(2)}
        </div>
      )}
    </div>
  );
}
