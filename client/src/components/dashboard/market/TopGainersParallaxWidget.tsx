import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { TrendingUp } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { MetadataCoverRenderer } from '@/components/ui/MetadataCoverRenderer';
import { Link } from 'wouter';

export function TopGainersParallaxWidget() {
  const { data: comics } = useQuery<any>({
    queryKey: ['/api/comic-covers/random?limit=20'],
    refetchInterval: 60000
  });

  const [offset, setOffset] = useState(0);

  const items = (comics?.data || [])
    .sort((a: any, b: any) => ((b.estimatedValue || 0) - (b.printPrice || 0.5)) - ((a.estimatedValue || 0) - (a.printPrice || 0.5)))
    .slice(0, 8);

  useEffect(() => {
    const interval = setInterval(() => {
      setOffset(prev => (prev + 1) % (items.length * 80));
    }, 30);
    return () => clearInterval(interval);
  }, [items.length]);

  return (
    <Card className="h-full !bg-[#1A1F2E] markets-rimlight-hover overflow-hidden flex flex-col">
      <CardHeader className="pb-1 pt-2 px-3 space-y-0 shrink-0">
        <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '16pt' }}>
          <TrendingUp className="w-5 h-5 text-green-500" />
          Top Gainers
        </div>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden px-3 pb-3 pt-1 relative">
        <div className="absolute inset-0 bg-gradient-to-r from-[#1A1F2E] via-transparent to-[#1A1F2E] z-10 pointer-events-none" />
        <motion.div
          className="flex gap-2"
          style={{ x: -offset }}
          transition={{ type: 'linear' }}
        >
          {[...items, ...items].map((comic: any, idx: number) => (
            <Link key={idx} href={`/issue/${comic.id}`}>
              <div className="flex-shrink-0 w-16 h-24 bg-black rounded overflow-hidden cursor-pointer secondary-rimlight secondary-cyan">
                <MetadataCoverRenderer 
                  comic={{
                    title: comic?.title,
                    series: comic?.series,
                    issueNumber: comic?.issueNumber,
                    publisher: comic?.publisher,
                    era: comic?.era,
                    estimatedValue: comic?.estimatedValue,
                    gradeValue: comic?.gradeValue,
                    gradingCompany: comic?.gradingCompany,
                    keyCategory: comic?.keyCategory
                  }}
                  size="sm"
                />
              </div>
            </Link>
          ))}
        </motion.div>
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-16 h-24 border-2 border-green-500/30 rounded" />
        </div>
      </CardContent>
    </Card>
  );
}
