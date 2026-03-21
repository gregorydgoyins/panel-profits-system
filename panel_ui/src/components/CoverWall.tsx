import React, { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

export default function CoverWall() {
  const [covers, setCovers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadCovers() {
      try {
        const { data, error } = await supabase
          .from("covers_master")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(200);

        if (error) {
          console.error("Error fetching covers:", error);
        } else {
          setCovers(data);
        }
      } catch (err) {
        console.error("Unexpected error:", err);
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
