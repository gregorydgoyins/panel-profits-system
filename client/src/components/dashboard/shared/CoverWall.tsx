import React, { useEffect, useState } from "react";

interface Cover {
  id: string;
  original_url?: string;
  upscaled_path?: string;
  local_path?: string;
  series_title?: string;
  issue_number?: string;
  source_name?: string;
  artist?: string;
}

export default function CoverWall() {
  const [covers, setCovers] = useState<Cover[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadCovers() {
      try {
        const response = await fetch('/api/covers-master/wall?limit=200');
        const result = await response.json();

        if (!result.success) {
          console.error("Error fetching covers:", result.error);
          setError(result.error);
        } else {
          setCovers(result.data || []);
        }
      } catch (err: any) {
        console.error("Unexpected error:", err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    loadCovers();
  }, []);

  if (loading) {
    return (
      <div style={{ color: "#fff", padding: "1rem" }}>Loading covers…</div>
    );
  }

  if (error) {
    return (
      <div style={{ color: "#ff6b6b", padding: "1rem" }}>
        Error loading covers: {error}
      </div>
    );
  }

  if (covers.length === 0) {
    return (
      <div style={{ color: "#888", padding: "1rem" }}>
        No covers found in covers_master table.
      </div>
    );
  }

  return (
    <div
      style={{
        padding: "1rem",
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
        gap: "1rem",
        background: "#111",
      }}
    >
      {covers.map((c) => (
        <div
          key={c.id}
          style={{
            background: "#1c1c1c",
            padding: "0.5rem",
            borderRadius: "8px",
            border: "1px solid rgba(255,255,255,0.05)",
          }}
        >
          <img
            src={c.original_url || c.upscaled_path}
            alt={c.file_name}
            style={{
              width: "100%",
              height: "auto",
              borderRadius: "6px",
              border: "1px solid rgba(255,255,255,0.2)",
            }}
          />
          <div style={{ marginTop: "0.5rem", color: "#ccc" }}>
            <div style={{ fontSize: "0.85rem" }}>
              <strong>{c.series_title || "Unknown Series"}</strong>
            </div>
            <div style={{ fontSize: "0.8rem" }}>#{c.issue_number || "?"}</div>

            {c.source_name && (
              <div style={{ fontSize: "0.75rem", color: "#888" }}>
                Source: {c.source_name}
              </div>
            )}

            {c.artist && (
              <div style={{ fontSize: "0.75rem", color: "#888" }}>
                Artist: {c.artist}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
