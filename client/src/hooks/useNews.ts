import { useEffect, useState } from "react";
import { api } from "../lib/api";

export function useNews() {
  const [news, setNews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get("/api/news/latest")
      .then((res) => setNews(res.items || []))
      .catch(() => setNews([]))
      .finally(() => setLoading(false));
  }, []);

  return { news, loading };
}
