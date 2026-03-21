import { useEffect, useState } from "react";
import { pulse } from "../system/pulse";

export function NewsTicker({ items }: { items: string[] }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    return pulse.subscribe((tick, market) => {
      const phase = market.editorial.phase;

      const advance =
        phase === "MARKET_OPEN" ? tick % 2 === 0 :
        phase === "PRE_MARKET" ? tick % 3 === 0 :
        phase === "AFTER_HOURS" ? tick % 4 === 0 :
        false;

      if (advance) {
        setIndex(i => (i + 1) % items.length);
      }
    });
  }, [items.length]);

  return <div>{items[index]}</div>;
}
