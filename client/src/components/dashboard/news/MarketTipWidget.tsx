import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Lightbulb } from 'lucide-react';
import { useState, useEffect } from 'react';
import { Link } from 'wouter';

const marketTips = [
  { tip: "First appearances historically outperform reprints by 340% over 5 years", category: "Investment" },
  { tip: "CGC 9.8 copies command 8-12x premiums over raw copies", category: "Grading" },
  { tip: "Newsstand editions from 1980s are 3-5x rarer than direct editions", category: "Rarity" },
  { tip: "Movie announcements spike related comic values within 48 hours", category: "Timing" },
  { tip: "Key issues from Bronze Age (1970-1984) show strongest ROI", category: "Era" },
  { tip: "Variant covers under 1:50 ratio have best long-term appreciation", category: "Variants" },
  { tip: "Death issues rarely hold value; first appearances are evergreen", category: "Strategy" },
  { tip: "Storage in Mylar with acid-free boards preserves grade integrity", category: "Care" },
  { tip: "Cross-check eBay sold listings before accepting dealer offers", category: "Pricing" },
  { tip: "Signature series adds 20-40% value with CGC yellow label", category: "Signatures" },
  { tip: "Pre-code horror comics (pre-1955) have surged 200% since 2020", category: "Trends" },
  { tip: "UK price variants can be worth 2-3x US cover price editions", category: "Variants" },
];

function seededRandom(seed: number) {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

export function MarketTipWidget() {
  const [currentTip, setCurrentTip] = useState(marketTips[0]);

  useEffect(() => {
    const today = new Date();
    const dayOfYear = Math.floor((today.getTime() - new Date(today.getFullYear(), 0, 0).getTime()) / (1000 * 60 * 60 * 24));
    const tipIndex = Math.floor(seededRandom(dayOfYear) * marketTips.length);
    setCurrentTip(marketTips[tipIndex]);
  }, []);

  return (
    <Card className="h-full !bg-[#1A1F2E] community-rimlight-hover flex flex-col">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Lightbulb className="w-4 h-4 text-yellow-400" />
          <span style={{ fontFamily: 'Space Grotesk, sans-serif' }}>Market Tip</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col justify-center p-2">
        <Link href="/learn" className="inner-clickable inner-clickable-learn h-full flex flex-col justify-center">
          <div className="space-y-3">
            <span 
              className="inline-block px-2 py-0.5 text-[10px] rounded-full bg-yellow-500/20 text-yellow-400 font-medium"
              style={{ fontFamily: 'Space Grotesk, sans-serif' }}
            >
              {currentTip.category}
            </span>
            <p 
              className="text-sm text-foreground/90 leading-relaxed"
              style={{ fontFamily: 'Hind, sans-serif' }}
            >
              {currentTip.tip}
            </p>
          </div>
        </Link>
      </CardContent>
    </Card>
  );
}
