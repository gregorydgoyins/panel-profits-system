import React, { useEffect, useState } from "react";
import { GrailVaultWidget } from "@/components/dashboard/comics/GrailVaultWidget";
import { KeyIssueShowcaseWidget } from "@/components/dashboard/comics/KeyIssueShowcaseWidget";
import { HotCoversWidget } from "@/components/dashboard/comics/HotCoversWidget";
import { VideoIntelStation } from "@/components/dashboard/research/VideoIntelStation";

interface Cover {
  id: string;
  original_url?: string;
  upscaled_path?: string;
  local_path?: string;
  series_title?: string;
  issue_number?: string;
  source_name?: string;
  artist?: string;
  file_name?: string;
}

export default function CoversPage() {
  const [covers, setCovers] = useState<Cover[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadCovers() {
      try {
        const response = await fetch('/api/covers-master/wall?limit=50');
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

  return (
    <div className="min-h-screen bg-[#0a0a0f] p-6">
      <div className="max-w-7xl mx-auto">
        <h1 className="text-3xl text-white mb-6" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
          Comic Book Covers
        </h1>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          <div className="lg:col-span-2 h-[400px]">
            <GrailVaultWidget />
          </div>
          <div className="h-[400px]">
            <KeyIssueShowcaseWidget />
          </div>
        </div>

        <div className="mb-8">
          <HotCoversWidget />
        </div>

        <div className="mb-8 h-[520px]">
          <VideoIntelStation />
        </div>

        <h2
          className="text-xl text-white mb-4"
          style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}
        >
          Cover Wall ({covers.length} covers)
        </h2>

        {loading && (
          <div className="text-gray-400 p-4">Loading covers...</div>
        )}

        {error && (
          <div className="text-red-400 p-4">Error loading covers: {error}</div>
        )}

        {!loading && !error && covers.length === 0 && (
          <div className="text-gray-500 p-4">No covers found.</div>
        )}

        {!loading && !error && covers.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {covers.map((c) => (
              <div
                key={c.id}
                className="bg-[#1c1c1c] p-2 rounded-lg border border-white/5 hover:border-sky-500/50 transition-colors"
              >
                <img
                  src={c.original_url || c.upscaled_path}
                  alt={c.file_name || c.series_title}
                  className="w-full h-auto rounded-md border border-white/20"
                  loading="lazy"
                />
                <div className="mt-2 text-gray-300">
                  <div className="text-sm truncate" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
                    {c.series_title || "Unknown Series"}
                  </div>
                  <div className="text-xs text-gray-500" style={{ fontFamily: 'Hind, sans-serif' }}>
                    #{c.issue_number || "?"}
                  </div>
                  {c.source_name && (
                    <div className="text-xs text-gray-600 truncate" style={{ fontFamily: 'Hind, sans-serif' }}>
                      {c.source_name}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
