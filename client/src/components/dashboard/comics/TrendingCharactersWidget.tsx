import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendingUp, TrendingDown, User2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";

const comicCovers = [
  "/comic-covers/classic_superhero_comic_cover.png",
  "/comic-covers/classic_villain_comic_cover.png",
  "/comic-covers/superhero_team_comic_cover.png",
  "/comic-covers/cosmic_hero_comic_cover.png",
  "/comic-covers/mystery_noir_comic_cover.png",
  "/comic-covers/first_appearance_comic_cover.png",
];

const getComicCover = (index: number): string => {
  return comicCovers[index % comicCovers.length];
};

interface CharacterAsset {
  id: string;
  symbol: string;
  name: string;
  type: string;
  imageUrl: string | null;
  description: string | null;
  metadata: any;
  price: string | null;
  percentChange: string | null;
  volume: number | null;
}

export default function TrendingCharactersWidget() {
  const { data: characters, isLoading } = useQuery<CharacterAsset[]>({
    queryKey: ["/api/characters/trending"],
    refetchInterval: 30000,
  });

  if (isLoading) {
    return (
      <Card className="!bg-[#1A1F2E] border-indigo-900/30 green-rimlight-hover" data-testid="card-trending-characters-loading">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2 text-indigo-100" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '20pt' }}>
            <User2 className="h-5 w-5" />
            Trending Characters
          </div>
        </CardHeader>
        <CardContent className="space-y-2">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="h-14 w-14 rounded-md" />
              <div className="flex-1 space-y-1">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-20" />
              </div>
              <Skeleton className="h-4 w-16" />
            </div>
          ))}
        </CardContent>
      </Card>
    );
  }

  const formatPrice = (price: string | null) => {
    if (!price) return "—";
    return `$${parseFloat(price).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const formatChange = (change: string | null) => {
    if (!change) return null;
    const changeNum = parseFloat(change);
    return {
      value: changeNum,
      formatted: `${changeNum > 0 ? '+' : ''}${changeNum.toFixed(2)}%`,
      isPositive: changeNum >= 0
    };
  };

  return (
    <Card className="!bg-[#1A1F2E] border-indigo-900/30 green-rimlight-hover" data-testid="card-trending-characters">
      <CardHeader className="pb-3 border-b border-indigo-900/30">
        <div className="flex items-center gap-2 text-indigo-100" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '20pt' }}>
          <User2 className="h-5 w-5" />
          Trending Characters
        </div>
      </CardHeader>
      <CardContent className="pt-4">
        <div className="space-y-3">
          {characters && characters.length > 0 ? (
            characters.slice(0, 8).map((character, index) => {
              const changeData = formatChange(character.percentChange);
              
              return (
                <Link key={character.id} href={`/asset/${character.symbol}`}>
                  <div
                    className="flex items-center gap-3 p-2 rounded-md secondary-rimlight secondary-red"
                    data-testid={`character-item-${character.symbol}`}
                  >
                  <div className="w-16 h-20 rounded overflow-hidden flex-shrink-0">
                    <img
                      src={getComicCover(index)}
                      alt="Comic Cover"
                      className="w-full h-full object-cover"
                      style={{ padding: '1px', boxSizing: 'border-box' }}
                    />
                  </div>
                  {character.imageUrl ? (
                    <div className="h-16 w-16 bg-black rounded-md border border-indigo-800/30 green-rimlight-hover flex items-center justify-center">
                      <img
                        src={character.imageUrl}
                        alt={character.name}
                        className="w-full h-full object-contain"
                        style={{ padding: '1px', boxSizing: 'border-box' }}
                        data-testid={`img-character-${character.symbol}`}
                      />
                    </div>
                  ) : (
                    <div 
                      className="h-16 w-16 rounded-md bg-gradient-to-br from-indigo-900/50 to-purple-900/50 flex items-center justify-center border border-indigo-900/30"
                      data-testid={`avatar-fallback-${character.symbol}`}
                    >
                      <User2 className="h-8 w-8 text-indigo-400" />
                    </div>
                  )}
                  
                  <div className="flex-1 min-w-0">
                    <div className=" text-sm text-indigo-50 truncate" data-testid={`text-name-${character.symbol}`}>
                      {character.name}
                    </div>
                    <div className="text-xs text-indigo-400 font-mono" data-testid={`text-symbol-${character.symbol}`}>
                      {character.symbol}
                    </div>
                  </div>
                  
                  <div className="text-right">
                    <div className="text-sm  text-indigo-100 font-mono" data-testid={`text-price-${character.symbol}`}>
                      {formatPrice(character.price)}
                    </div>
                    {changeData && (
                      <div
                        className={`flex items-center justify-end gap-1 text-xs font-mono ${
                          changeData.isPositive ? 'text-green-400' : 'text-red-400'
                        }`}
                        data-testid={`text-change-${character.symbol}`}
                      >
                        {changeData.isPositive ? (
                          <TrendingUp className="h-3 w-3" />
                        ) : (
                          <TrendingDown className="h-3 w-3" />
                        )}
                        {changeData.formatted}
                      </div>
                    )}
                  </div>
                </div>
                </Link>
              );
            })
          ) : (
            <div className="text-center py-8 text-indigo-400/70" data-testid="empty-state-characters">
              <User2 className="h-12 w-12 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No trending characters available</p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
