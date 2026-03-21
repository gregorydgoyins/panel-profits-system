import { useParams, Link } from 'wouter';
import { ArrowLeft, Lightbulb, Target, Sparkles, TrendingUp, AlertTriangle, Clock, BarChart3, BookOpen } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { getWidgetExplanation } from '@/data/widgetExplanations';

export default function WidgetInfoPage() {
  const params = useParams<{ widgetId: string }>();
  const widgetId = params.widgetId;
  const explanation = widgetId ? getWidgetExplanation(widgetId) : null;

  if (!explanation) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center">
        <Card className="!bg-[#1A1F2E] border-slate-700 max-w-lg w-full">
          <CardContent className="p-8 text-center">
            <div className="w-16 h-16 rounded-full bg-slate-800 flex items-center justify-center mx-auto mb-4">
              <Lightbulb className="w-8 h-8 text-slate-500" />
            </div>
            <h2 className="text-xl text-white mb-2" style={{ fontFamily: 'Hind, sans-serif' }}>
              Widget Not Found
            </h2>
            <p className="text-sm text-muted-foreground mb-6">
              The widget information you're looking for doesn't exist or hasn't been documented yet.
            </p>
            <Link href="/dashboard">
              <Button className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Dashboard
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const categoryColor = explanation.categoryColor || '#A855F7';

  return (
    <div className="max-w-4xl mx-auto py-8 px-4">
      <Link href="/dashboard">
        <Button variant="ghost" className="mb-6 text-muted-foreground hover:text-white">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Dashboard
        </Button>
      </Link>

      <Card className="!bg-[#1A1F2E] border-slate-700 overflow-hidden">
        <div 
          className="h-2"
          style={{ backgroundColor: categoryColor }}
        />
        <CardHeader className="border-b border-slate-700/50 pb-6">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-3">
              <div 
                className="w-10 h-10 rounded-lg flex items-center justify-center"
                style={{ backgroundColor: `${categoryColor}20` }}
              >
                <Sparkles className="w-5 h-5" style={{ color: categoryColor }} />
              </div>
              <span 
                className="text-xs font-medium px-2 py-0.5 rounded"
                style={{ 
                  backgroundColor: `${categoryColor}20`,
                  color: categoryColor
                }}
              >
                {explanation.category}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Clock className="w-3 h-3" />
              <span>{explanation.refreshCadence}</span>
            </div>
          </div>
          <h1 
            className="text-2xl font-bold text-white"
            style={{ fontFamily: 'Space Grotesk, sans-serif' }}
          >
            {explanation.name}
          </h1>
        </CardHeader>

        <CardContent className="p-6 space-y-8">
          <div>
            <h2 className="text-lg text-white mb-3 flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif' }}>
              <Lightbulb className="w-5 h-5" style={{ color: categoryColor }} />
              What It Does
            </h2>
            <p className="text-muted-foreground leading-relaxed" style={{ fontFamily: 'Hind, sans-serif' }}>
              {explanation.description}
            </p>
          </div>

          <div>
            <h2 className="text-lg text-white mb-3 flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif' }}>
              <BookOpen className="w-5 h-5" style={{ color: categoryColor }} />
              How to Interpret
            </h2>
            <p className="text-muted-foreground leading-relaxed" style={{ fontFamily: 'Hind, sans-serif' }}>
              {explanation.interpretation}
            </p>
          </div>

          <div>
            <h2 className="text-lg text-white mb-3 flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif' }}>
              <Target className="w-5 h-5" style={{ color: categoryColor }} />
              Use Cases
            </h2>
            <ul className="space-y-2">
              {explanation.useCases.map((useCase, idx) => (
                <li 
                  key={idx}
                  className="flex items-start gap-3 text-muted-foreground"
                  style={{ fontFamily: 'Hind, sans-serif' }}
                >
                  <span 
                    className="w-1.5 h-1.5 rounded-full mt-2 shrink-0"
                    style={{ backgroundColor: categoryColor }}
                  />
                  {useCase}
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-lg text-white mb-3 flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif' }}>
              <Sparkles className="w-5 h-5" style={{ color: categoryColor }} />
              Key Features
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {explanation.features.map((feature, idx) => (
                <div 
                  key={idx}
                  className="p-3 rounded-lg border border-slate-700/50 bg-slate-800/30"
                >
                  <span className="text-sm text-white" style={{ fontFamily: 'Hind, sans-serif' }}>
                    {feature}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-lg text-white mb-3 flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif' }}>
              <BarChart3 className="w-5 h-5" style={{ color: categoryColor }} />
              Key Metrics
            </h2>
            <div className="space-y-3">
              {explanation.metrics.map((metric, idx) => (
                <div 
                  key={idx}
                  className="p-3 rounded-lg border border-slate-700/50 bg-slate-800/30"
                >
                  <div className="font-medium text-white text-sm mb-1" style={{ fontFamily: 'Hind, sans-serif' }}>
                    {metric.name}
                  </div>
                  <div className="text-xs text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif' }}>
                    {metric.description}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-lg text-white mb-3 flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif' }}>
              <TrendingUp className="w-5 h-5" style={{ color: categoryColor }} />
              Trading Strategies
            </h2>
            <ul className="space-y-2">
              {explanation.tradingStrategies.map((strategy, idx) => (
                <li 
                  key={idx}
                  className="flex items-start gap-3 text-muted-foreground"
                  style={{ fontFamily: 'Hind, sans-serif' }}
                >
                  <span 
                    className="w-1.5 h-1.5 rounded-full mt-2 shrink-0"
                    style={{ backgroundColor: categoryColor }}
                  />
                  {strategy}
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-lg text-white mb-3 flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif' }}>
              <BookOpen className="w-5 h-5" style={{ color: categoryColor }} />
              Real-World Examples
            </h2>
            <div className="space-y-2">
              {explanation.realExamples.map((example, idx) => (
                <div 
                  key={idx}
                  className="p-3 rounded-lg border-l-2 bg-slate-800/30"
                  style={{ borderColor: categoryColor }}
                >
                  <span className="text-sm text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif' }}>
                    {example}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-lg text-white mb-3 flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif' }}>
              <AlertTriangle className="w-5 h-5 text-yellow-500" />
              Risk Notes
            </h2>
            <div 
              className="p-4 rounded-lg border bg-yellow-500/5"
              style={{ borderColor: 'rgba(234, 179, 8, 0.3)' }}
            >
              <ul className="space-y-2">
                {explanation.riskNotes.map((note, idx) => (
                  <li 
                    key={idx}
                    className="flex items-start gap-3 text-yellow-200/80 text-sm"
                    style={{ fontFamily: 'Hind, sans-serif' }}
                  >
                    <span className="w-1.5 h-1.5 rounded-full mt-2 shrink-0 bg-yellow-500" />
                    {note}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div 
            className="p-4 rounded-lg border"
            style={{ 
              backgroundColor: `${categoryColor}10`,
              borderColor: `${categoryColor}30`
            }}
          >
            <p className="text-sm text-center" style={{ color: categoryColor }}>
              This widget is part of the Panel Profits trading intelligence suite.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
