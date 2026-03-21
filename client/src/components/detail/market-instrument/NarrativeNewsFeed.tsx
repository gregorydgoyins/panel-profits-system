import { Clock, TrendingUp, TrendingDown, Minus, Newspaper, Gavel, BarChart3 } from 'lucide-react';

interface NarrativeEvent {
  id: string;
  type: 'news' | 'mandate' | 'trade' | 'market';
  timestamp: string;
  title: string;
  description?: string;
  impact: 'positive' | 'negative' | 'neutral';
  impactMagnitude?: number;
  houseCode?: string;
}

interface NarrativeNewsFeedProps {
  events: NarrativeEvent[];
}

const EVENT_ICONS = {
  news: Newspaper,
  mandate: Gavel,
  trade: BarChart3,
  market: TrendingUp
};

const IMPACT_COLORS = {
  positive: 'text-green-400 bg-green-400/10 border-green-400/30',
  negative: 'text-red-400 bg-red-400/10 border-red-400/30',
  neutral: 'text-gray-400 bg-gray-400/10 border-gray-400/30'
};

export function NarrativeNewsFeed({ events }: NarrativeNewsFeedProps) {
  return (
    <div 
      className="rounded-lg p-6"
      style={{ backgroundColor: '#0A0C10', border: '1px solid #1f2937' }}
    >
      <h3 className="text-lg text-white mb-4">
        Narrative & Events
      </h3>

      <div className="space-y-3 max-h-[400px] overflow-y-auto">
        {events.map((event) => {
          const Icon = EVENT_ICONS[event.type];
          const impactStyle = IMPACT_COLORS[event.impact];
          
          return (
            <div
              key={event.id}
              className={`border rounded-lg p-3 ${impactStyle}`}
            >
              <div className="flex items-start gap-3">
                <div className="shrink-0 mt-0.5">
                  <Icon className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs uppercase tracking-wider opacity-70">{event.type}</span>
                    {event.houseCode && (
                      <span className="text-xs font-mono bg-black/30 px-1.5 py-0.5 rounded">{event.houseCode}</span>
                    )}
                    <span className="text-xs opacity-50 flex items-center gap-1 ml-auto">
                      <Clock className="w-3 h-3" />
                      {event.timestamp}
                    </span>
                  </div>
                  <p className="text-sm text-white">{event.title}</p>
                  {event.description && (
                    <p className="text-xs opacity-70 mt-1">{event.description}</p>
                  )}
                  {event.impactMagnitude !== undefined && (
                    <div className="flex items-center gap-1 mt-2">
                      {event.impact === 'positive' ? (
                        <TrendingUp className="w-3 h-3" />
                      ) : event.impact === 'negative' ? (
                        <TrendingDown className="w-3 h-3" />
                      ) : (
                        <Minus className="w-3 h-3" />
                      )}
                      <span className="text-xs font-mono">
                        {event.impact === 'positive' ? '+' : event.impact === 'negative' ? '-' : ''}
                        {event.impactMagnitude.toFixed(2)}%
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {events.length === 0 && (
          <div className="text-center py-8 text-gray-500">
            <Newspaper className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p>No recent events</p>
          </div>
        )}
      </div>
    </div>
  );
}
