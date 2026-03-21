import { useEffect, useState } from "react";
import { api } from "../lib/api";

export function useTickers() {
  const [tickers, setTickers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get("/api/tickers/latest")
      .then((res) => setTickers(res.items || []))
      .catch(() => setTickers([]))
      .finally(() => setLoading(false));
  }, []);

  return { tickers, loading };
}
