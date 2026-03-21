import type { CoverData } from "../replay-types";

type Props = {
  covers: CoverData[] | undefined;
};

export function CoverArtSandbox({ covers }: Props) {
  if (!covers?.length) return null;

  return (
    <div className="col-span-full bg-[#0d0d10] border border-[#1a1a20] p-4">
      <h3 className="text-[11px] uppercase tracking-[2px] text-[#666] mb-3 pb-2 border-b border-[#1a1a20]">
        Cover Art
      </h3>
      
      <div className="flex gap-4 flex-wrap">
        {covers.map((c) => (
          <figure key={c.issue_id} className="w-[120px]">
            <div className="relative aspect-[2/3] bg-[#1a1a20] overflow-hidden">
              <img 
                src={c.image_path} 
                alt={c.issue_id}
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = "/sandbox/assets/covers/placeholder/missing.svg";
                }}
              />
              <div className="absolute bottom-0 right-0 bg-black/80 text-[#ffd700] px-2 py-1 text-[11px]">
                {Math.round(c.confidence * 100)}%
              </div>
            </div>
            <figcaption className="mt-2 text-[11px] text-[#888] text-center">
              {c.issue_id}
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
