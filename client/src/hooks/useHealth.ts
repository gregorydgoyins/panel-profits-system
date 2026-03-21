import { useEffect, useState } from "react";
import { api } from "../lib/api";

export function useHealth() {
  const [status, setStatus] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get("/api/health")
      .then((res) => setStatus(res))
      .catch(() => setStatus({ ok: false }))
      .finally(() => setLoading(false));
  }, []);

  return { status, loading };
}
