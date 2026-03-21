import { useQuery } from '@tanstack/react-query';
import { Link } from 'wouter';
import { Newspaper, Calendar } from 'lucide-react';

interface NewsItem {
  id: string;
  title: string;
  summary: string;
  source: string;
  publishedAt: string;
  link?: string;
}

export function NewsTickerWidget() {
  const { data: newsData } = useQuery<{ data: NewsItem[] }>({
    queryKey: ['/api/news/latest?limit=20'],
    refetchInterval: 30000
  });

  const items = newsData?.data || [];

  return (
    <div className="w-full h-full bg-[#1A1F2E] rounded-lg border border-green-900/30 flex flex-col">
      <div className="flex items-center gap-2 p-3 border-b border-green-900/30 bg-black/20 rounded-t-lg">
        <Newspaper className="w-5 h-5 text-blue-500" />
        <h3 style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '18pt', color: '#fff' }}>
          Market News
        </h3>
      </div>
      
      <div className="space-y-2 p-3 overflow-y-auto flex-1">
        {items.length > 0 ? (
          items.map((news) => (
            <Link key={news.id} href={news.link || `/news/${news.id}`}>
              <div className="p-2 bg-gray-900/40 rounded secondary-rimlight secondary-blue">
                <h4 className="font-semibold text-xs text-white group-hover:text-blue-300 transition-colors line-clamp-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
                  {news.title}
                </h4>
                <p className="text-xs text-gray-400 line-clamp-1 mt-0.5" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
                  {news.summary}
                </p>
                <div className="flex items-center gap-2 mt-1 text-xs text-gray-500">
                  <span className="text-blue-300 text-xs">{news.source}</span>
                </div>
              </div>
            </Link>
          ))
        ) : (
          <div className="text-center py-6 text-gray-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
            Loading news...
          </div>
        )}
      </div>
    </div>
  );
}
