import type { TickerData } from "../replay-types";

type Props = {
  tickers: TickerData[] | undefined;
};

export function StockTickerSandbox({ tickers }: Props) {
  if (!tickers?.length) return null;

  return (
    <div className="col-span-full flex gap-6 py-3 px-4 bg-[#0d0d10] border border-[#1a1a20] overflow-x-auto">
      {tickers.map((t) => (
        <span key={t.symbol} className="flex gap-2 items-center whitespace-nowrap">
          <span className="font-bold text-white">{t.symbol}</span>
          <span className="text-[#aaa]">${t.price.toFixed(2)}</span>
          <span className={`text-xs ${t.change >= 0 ? "text-[#00ff88]" : "text-[#ff4444]"}`}>
            {t.change >= 0 ? "+" : ""}{t.change.toFixed(2)}
          </span>
          {t.volume !== undefined && (
            <span className="text-[11px] text-[#666]">Vol: {t.volume}</span>
          )}
        </span>
      ))}
    </div>
  );
}
