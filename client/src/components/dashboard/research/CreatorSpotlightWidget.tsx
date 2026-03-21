import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Pen, User } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useRef, useState, useEffect } from "react";
import { Link } from "wouter";
import { WidgetInfoButton } from '../shared/WidgetInfoButton';

interface Creator {
  id: string;
  name: string;
  symbol?: string;
  type?: string;
  description?: string | null;
  imageUrl?: string | null;
  metadata?: any;
  price?: number | null;
  percentChange?: number | null;
  volume?: number | null;
  role?: string;
  appearances?: number;
  notableWorks?: string[];
  coverUrl?: string;
  trending?: boolean;
}

interface CreatorResponse {
  success: boolean;
  data: Creator[];
}

export default function CreatorSpotlightWidget() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrollY, setScrollY] = useState(0);

  const { data: response, isLoading } = useQuery<CreatorResponse>({
    queryKey: ["/api/creators/spotlight"],
    refetchInterval: 30000,
  });

  const creators = response?.data || [];

  useEffect(() => {
    const handleScroll = () => {
      if (scrollRef.current) {
        setScrollY(scrollRef.current.scrollTop);
      }
    };

    const scrollElement = scrollRef.current;
    if (scrollElement) {
      scrollElement.addEventListener('scroll', handleScroll);
      return () => scrollElement.removeEventListener('scroll', handleScroll);
    }
  }, []);

  const getCreatorRole = (creator: Creator) => {
    if (creator.role) return creator.role;
    if (creator.metadata?.role) return creator.metadata.role;
    if (creator.metadata?.roles && Array.isArray(creator.metadata.roles)) {
      return creator.metadata.roles.join(", ");
    }
    return "Creator";
  };

  const getNotableWorks = (creator: Creator) => {
    if (creator.notableWorks && Array.isArray(creator.notableWorks)) {
      return creator.notableWorks.slice(0, 3);
    }
    if (creator.metadata?.notableWorks && Array.isArray(creator.metadata.notableWorks)) {
      return creator.metadata.notableWorks.slice(0, 3);
    }
    if (creator.metadata?.notable_works) {
      return creator.metadata.notable_works.slice(0, 3);
    }
    return [];
  };

  const getCoverImage = (creator: Creator) => {
    if (creator.coverUrl) return creator.coverUrl;
    if (creator.imageUrl) return creator.imageUrl;
    if (creator.metadata?.coverUrl) return creator.metadata.coverUrl;
    if (creator.metadata?.cover_url) return creator.metadata.cover_url;
    if (creator.metadata?.iconicCoverUrl) return creator.metadata.iconicCoverUrl;
    return null;
  };

  if (isLoading) {
    return (
      <Card 
        className="h-full !bg-[#1A1F2E] research-rimlight-hover overflow-hidden flex flex-col"
        data-testid="widget-creator-spotlight-loading"
      >
        <CardHeader className="pb-1 pt-2 px-3 space-y-0 shrink-0">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '16pt' }}>
            <WidgetInfoButton widgetId="creator-spotlight" categoryColor="#A855F7" />
            <Pen className="h-5 w-5 text-green-500" />
            Creator Showcase
          </div>
        </CardHeader>
        <CardContent className="flex-1 overflow-hidden px-3 pb-3 pt-1">
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="flex gap-4">
                <Skeleton className="h-32 w-24 rounded-md flex-shrink-0" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-5 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                  <Skeleton className="h-3 w-full" />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!creators || creators.length === 0) {
    return (
      <Card 
        className="h-full !bg-[#1A1F2E] research-rimlight-hover overflow-hidden flex flex-col"
        data-testid="widget-creator-spotlight-empty"
      >
        <CardHeader className="pb-1 pt-2 px-3 space-y-0 shrink-0">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '16pt' }}>
            <WidgetInfoButton widgetId="creator-spotlight" categoryColor="#A855F7" />
            <Pen className="h-5 w-5 text-green-500" />
            Creator Showcase
          </div>
        </CardHeader>
        <CardContent className="flex-1 overflow-hidden px-3 pb-3 pt-1 flex flex-col items-center justify-center text-center">
          <Pen className="h-12 w-12 text-indigo-500/30 mb-4" />
          <p className="text-indigo-300/60 text-sm font-light">
            No creators in spotlight
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card 
      className="h-full !bg-[#1A1F2E] research-rimlight-hover overflow-hidden flex flex-col"
      data-testid="widget-creator-showcase"
    >
      <CardHeader className="pb-1 pt-2 px-3 space-y-0 shrink-0">
        <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '16pt' }}>
          <WidgetInfoButton widgetId="creator-spotlight" categoryColor="#A855F7" />
          <Pen className="h-5 w-5 text-green-500" />
          Creator Showcase
        </div>
      </CardHeader>
      <CardContent 
        ref={scrollRef}
        className="flex-1 overflow-hidden px-3 pb-3 pt-1 overflow-y-auto"
      >
        <div className="space-y-6">
          {creators.slice(0, 4).map((creator, index) => {
            const role = getCreatorRole(creator);
            const notableWorks = getNotableWorks(creator);
            const coverImage = getCoverImage(creator);
            const parallaxOffset = (scrollY * 0.3) - (index * 30);

            return (
              <Link key={creator.id} href={`/asset/${creator.symbol}`}>
                <div 
                  className="relative hover-elevate active-elevate-2 rounded-md overflow-hidden cursor-pointer secondary-rimlight secondary-green"
                  data-testid={`creator-${index}`}
                >
                {/* Parallax Background Cover */}
                {coverImage && (
                  <div 
                    className="absolute inset-0 opacity-15 pointer-events-none"
                    style={{
                      transform: `translateY(${parallaxOffset}px)`,
                      transition: 'transform 0.1s ease-out'
                    }}
                  >
                    <img
                      src={coverImage}
                      alt=""
                      className="w-full h-full object-contain scale-110 blur-sm"
                    />
                  </div>
                )}

                {/* Content */}
                <div className="relative flex gap-4 p-4 bg-gradient-to-r from-[#1A1F2E]/95 to-[#252B3C]/90">
                  {/* Creator Portrait / Cover */}
                  <div className="flex-shrink-0 relative z-10">
                    {creator.imageUrl || coverImage ? (
                      <div className="bg-black rounded-md border border-indigo-800/30 research-rimlight-hover flex items-center justify-center">
                        <img
                          src={creator.imageUrl || coverImage}
                          alt={creator.name}
                          className="w-24 h-32 object-contain"
                          style={{ padding: '1px', boxSizing: 'border-box' }}
                          data-testid={`img-creator-${index}`}
                        />
                      </div>
                    ) : (
                      <div className="w-24 h-32 rounded-md bg-indigo-950/30 border border-indigo-800/30 flex items-center justify-center">
                        <Pen className="h-10 w-10 text-indigo-500/30" />
                      </div>
                    )}
                  </div>

                  {/* Creator Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-4 mb-2">
                      <div>
                        <h3 
                          className="text-lg text-indigo-100 mb-1"
                          data-testid={`text-name-${index}`}
                        >
                          {creator.name}
                        </h3>
                        <div className="flex items-center gap-2 mb-2">
                          <User className="h-3 w-3 text-indigo-400/70" />
                          <p className="text-sm text-indigo-400 font-light">
                            {role}
                          </p>
                        </div>
                      </div>

                      {/* Appearances Badge */}
                      {creator.appearances && (
                        <Badge
                          variant="outline"
                          className="bg-indigo-950/30 border-indigo-800/30 text-indigo-300 text-xs"
                          data-testid={`badge-appearances-${index}`}
                        >
                          {creator.appearances} issues
                        </Badge>
                      )}
                    </div>

                    {/* Notable Works */}
                    {notableWorks.length > 0 && (
                      <div className="mb-3">
                        <div className="text-xs text-indigo-400 uppercase tracking-wide mb-2 font-light">
                          Iconic Works
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {notableWorks.map((work: string, idx: number) => (
                            <Badge
                              key={idx}
                              variant="outline"
                              className="text-xs bg-purple-950/30 border-purple-800/30 text-purple-300"
                              data-testid={`badge-work-${index}-${idx}`}
                            >
                              {work}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Description */}
                    {creator.description && (
                      <p className="text-sm text-indigo-300/80 leading-relaxed font-light line-clamp-2">
                        {creator.description}
                      </p>
                    )}

                    {/* Trading Stats */}
                    {creator.trending !== undefined && (
                      <div className="mt-3 pt-3 border-t border-indigo-900/30">
                        <div className="flex items-center gap-4 text-xs text-indigo-400/70 font-light">
                          {creator.trending && (
                            <span className="text-green-400 flex items-center gap-1">
                              <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
                              Trending
                            </span>
                          )}
                          {creator.appearances && (
                            <span>{creator.appearances} total appearances</span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              </Link>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
