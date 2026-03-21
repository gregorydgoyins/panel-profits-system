export interface WidgetExplanation {
  id: string;
  name: string;
  category: string;
  categoryColor: string;
  description: string;
  interpretation: string;
  useCases: string[];
  features: string[];
  metrics: { name: string; description: string }[];
  tradingStrategies: string[];
  realExamples: string[];
  riskNotes: string[];
  refreshCadence: string;
}

export const widgetExplanations: Record<string, WidgetExplanation> = {
  'narrative-intel': {
    id: 'narrative-intel',
    name: 'Narrative Intel',
    category: 'Research',
    categoryColor: '#A855F7',
    description: "Narrative Intel surfaces the most significant storylines in comic history that drive collectible value. It analyzes narrative arcs, character introductions, deaths, and major crossover events to identify comics with lasting cultural and monetary significance.",
    interpretation: "Each card displays a key storyline moment with its significance badge (First Appearance, Key Storyline, Iconic, Key Battle). The character count shows ensemble depth, while the estimated value reflects current market pricing based on narrative importance.",
    useCases: [
      'Discover undervalued comics tied to important storylines before market recognition',
      'Research the narrative significance behind price movements',
      'Identify comics connected to upcoming movie/TV adaptations',
      'Build a collection around historically important story arcs'
    ],
    features: [
      'AI-powered storyline significance analysis',
      'First appearance and origin story detection',
      'Character ensemble tracking',
      'Real-time value estimation',
      'Direct linking to detailed narrative pages'
    ],
    metrics: [
      { name: 'Significance Badge', description: 'Classification of narrative importance: First Appearance (character debut), Key Storyline (major arc), Iconic (culturally significant), Key Battle (major conflict)' },
      { name: 'Character Count', description: 'Number of notable characters appearing in the issue' },
      { name: 'Estimated Value', description: 'Current market value based on narrative significance and market conditions' }
    ],
    tradingStrategies: [
      'Buy First Appearance issues before character appears in media',
      'Accumulate Key Storyline issues when adaptations are announced',
      'Hold Iconic issues as long-term store of value',
      'Trade Key Battle issues around crossover event announcements'
    ],
    realExamples: [
      'Amazing Fantasy #15 - First Spider-Man appearance drove 10,000% returns over decades',
      'The Dark Knight Returns #1 - Key storyline that redefined Batman',
      'Watchmen #1 - Iconic limited series with sustained demand'
    ],
    riskNotes: [
      'Narrative significance can be subjective and market perception may differ',
      'Upcoming adaptations may not materialize as expected',
      'First appearances of minor characters may not appreciate'
    ],
    refreshCadence: 'Every 90 seconds'
  },

  'variant-genome-lab': {
    id: 'variant-genome-lab',
    name: 'Variant Genome Lab',
    category: 'Comics',
    categoryColor: '#F97316',
    description: "Variant Genome Lab analyzes the genetic scarcity factors of comic book variants. It visualizes print run rarity, variant type, CGC census population, distribution channel, and production errors as DNA-style 'genes' that determine a comic's collectibility profile.",
    interpretation: "Each 'gene' shows a rarity level from Common to Grail. Multiple Rare/Grail genes indicate high scarcity. The overall scarcity score aggregates all factors into a single collectibility metric.",
    useCases: [
      'Evaluate the true scarcity of a variant cover before purchasing',
      'Compare rarity factors across different key issues',
      'Identify undervalued comics with rare genetic profiles',
      'Understand which factors contribute most to collectibility'
    ],
    features: [
      'DNA helix visualization of scarcity genes',
      'Real-time AI scarcity analysis',
      'Rarity classification (Common, Scarce, Rare, Grail)',
      'Print run and CGC census population factors',
      'Variant type and distribution channel analysis'
    ],
    metrics: [
      { name: 'Print Run Rarity', description: 'Based on estimated print run size - lower runs = higher rarity' },
      { name: 'Variant Type', description: 'Incentive ratios (1:10, 1:25, 1:100, etc.) affect scarcity' },
      { name: 'CGC Census', description: 'Number of graded copies in CGC population report' },
      { name: 'Distribution Channel', description: 'Store exclusives, convention editions, or direct market only' },
      { name: 'Production Errors', description: 'Printing mistakes, miscuts, or recalled editions' }
    ],
    tradingStrategies: [
      'Target comics with multiple Rare/Grail genes for maximum appreciation',
      'Avoid high print run variants regardless of cover popularity',
      'Focus on convention exclusives before they hit secondary market',
      'Buy production error variants before they become widely known'
    ],
    realExamples: [
      '1:500 variant with only 50 CGC graded copies = Grail territory',
      'Store exclusive with unknown print run - research before buying',
      'Recalled issues (like ASM #601 printing error) can 10x in value'
    ],
    riskNotes: [
      'Print run data is often estimated and may be inaccurate',
      'CGC census can change rapidly as more copies are graded',
      'Variant popularity can fade if character loses relevance'
    ],
    refreshCadence: 'On-demand analysis'
  },

  'narrative-futures-exchange': {
    id: 'narrative-futures-exchange',
    name: 'Narrative Futures Exchange',
    category: 'Research',
    categoryColor: '#A855F7',
    description: "Narrative Futures Exchange lets you simulate 'what-if' scenarios for character assets. Select a superhero and explore how different narrative events (new movies, character deaths, crossovers, reboots) might impact related comic values.",
    interpretation: "Futures contracts show probability-weighted outcomes. Green indicates bullish scenarios (price increases), red shows bearish (decreases), and yellow means volatile (unpredictable). The percentage shows expected price impact.",
    useCases: [
      'Predict price movements based on upcoming MCU/DCU announcements',
      'Hedge positions against character death storylines',
      'Identify speculation opportunities before major crossover events',
      'Analyze risk/reward for character-based investments'
    ],
    features: [
      'What-if scenario simulation engine',
      'AI-powered market impact analysis',
      'Probability-weighted futures contracts',
      'Upside/downside projections',
      'Affected comics identification'
    ],
    metrics: [
      { name: 'Probability', description: 'Likelihood of scenario occurring based on industry signals' },
      { name: 'Price Impact', description: 'Expected percentage change in related comic values' },
      { name: 'Affected Issues', description: 'Number of comics in your portfolio affected by scenario' },
      { name: 'Sentiment', description: 'Market outlook: Bullish, Bearish, or Volatile' }
    ],
    tradingStrategies: [
      'Go long on characters with high-probability movie announcements',
      'Hedge positions before character death storylines',
      'Accumulate before confirmed crossover events',
      'Short overvalued characters facing reboot uncertainty'
    ],
    realExamples: [
      'Guardians of the Galaxy movie announcement: +400% on first appearances',
      'Comic character death: Short-term spike, long-term return to baseline',
      'MCU casting announcements: Immediate 50-100% price jumps'
    ],
    riskNotes: [
      'Predictions are probabilistic, not guaranteed',
      'Market may already have priced in expected events',
      'Unexpected news can invalidate all projections'
    ],
    refreshCadence: 'AI-generated on demand'
  },

  'key-issue-showcase': {
    id: 'key-issue-showcase',
    name: 'Key Issues',
    category: 'Comics',
    categoryColor: '#F97316',
    description: "Key Issues showcases the most significant comics in the market - first appearances, origin stories, and milestone issues that command premium prices. Each issue includes AI-powered analysis explaining its historical and investment significance.",
    interpretation: "Issues are ranked by market value and historical importance. The key category badge indicates why the issue is significant. Click 'AI Analysis' for deep insights into price drivers and investment outlook.",
    useCases: [
      'Discover which key issues to prioritize for your collection',
      'Understand the significance behind high-value comics',
      'Get AI-powered investment analysis on specific issues',
      'Track price movements of the most important comics'
    ],
    features: [
      'Curated selection of verified key issues',
      'Real Marvel cover images from authenticated sources',
      'AI-powered significance and investment analysis',
      'Key category classification (First Appearance, Origin, Death, etc.)',
      'Direct linking to detailed issue pages'
    ],
    metrics: [
      { name: 'Estimated Value', description: 'Current fair market value based on recent sales' },
      { name: 'Key Category', description: 'Type of significance: First App, Origin, Death, Major Event' },
      { name: 'Price Drivers', description: 'Factors currently influencing the price' },
      { name: 'Investment Outlook', description: 'AI assessment of future value trajectory' }
    ],
    tradingStrategies: [
      'Focus on First Appearance issues for maximum long-term appreciation',
      'Buy Origin stories of characters entering media adaptations',
      'Accumulate Major Event issues during market corrections',
      'Hold Death issues short-term, sell into hype spikes'
    ],
    realExamples: [
      'Amazing Fantasy #15 (First Spider-Man) - Ultimate grail, 7-figure values',
      'Incredible Hulk #181 (First Wolverine) - Consistent 5-figure performer',
      'Giant-Size X-Men #1 (New X-Men team) - Bronze Age cornerstone'
    ],
    riskNotes: [
      'High-value keys have high entry costs',
      'Condition (grade) dramatically affects value',
      'Restored copies trade at significant discounts'
    ],
    refreshCadence: 'Every 60 seconds'
  },

  'grail-vault': {
    id: 'grail-vault',
    name: 'Grail Vault',
    category: 'Comics',
    categoryColor: '#F97316',
    description: "The Grail Vault displays the rarest and most valuable comics in existence - the Holy Grails of comic collecting. These are museum-quality pieces that define the hobby and command six to seven-figure prices at auction.",
    interpretation: "Each grail is shown with its estimated value, rarity score, and historical significance. The vault rotates through verified grails from the database, showing real covers and authentic pricing data.",
    useCases: [
      'Study the characteristics that make comics valuable',
      'Set long-term collecting goals',
      'Understand market cap and ceiling prices',
      'Research provenance of legendary comics'
    ],
    features: [
      'Curated collection of verified grails',
      'High-resolution authenticated covers',
      'Historical auction data',
      'Rarity scoring system',
      'Provenance tracking'
    ],
    metrics: [
      { name: 'Estimated Value', description: 'Current market value based on recent high-grade sales' },
      { name: 'Rarity Score', description: 'Composite score based on census, age, and condition scarcity' },
      { name: 'Census Population', description: 'Number of graded copies at each grade level' },
      { name: 'Last Sale', description: 'Most recent verified auction result' }
    ],
    tradingStrategies: [
      'Fractional ownership through comic funds for grail exposure',
      'Study grail appreciation patterns for mid-tier buying decisions',
      'Track grail price movements as market health indicators',
      'Consider grails as long-term wealth preservation'
    ],
    realExamples: [
      'Action Comics #1 (First Superman) - $3.2M sale in 2021',
      'Detective Comics #27 (First Batman) - $1.5M+ for high grades',
      'Marvel Comics #1 - Golden Age Marvel cornerstone'
    ],
    riskNotes: [
      'Grails are illiquid - few buyers at these price points',
      'Authentication and provenance are critical',
      'Storage and insurance costs are significant'
    ],
    refreshCadence: 'Every 60 seconds'
  },

  'hot-covers': {
    id: 'hot-covers',
    name: 'Hot Covers',
    category: 'Comics',
    categoryColor: '#F97316',
    description: "Hot Covers tracks the most visually striking and collectible cover art in the current market. Cover appeal drives significant value in modern comics, with popular artists and iconic imagery commanding premiums.",
    interpretation: "Covers are selected based on current market activity and visual impact. Each shows the title, artist credit where available, and current market value. Hot covers often indicate emerging trends.",
    useCases: [
      'Identify trending cover artists before prices spike',
      'Discover visually iconic covers for your collection',
      'Track which cover styles are currently in demand',
      'Find covers with cross-appeal to art collectors'
    ],
    features: [
      'Curated selection of visually striking covers',
      'Real-time market activity tracking',
      'Artist credit attribution',
      'Cover variant identification',
      'Direct linking to trading pages'
    ],
    metrics: [
      { name: 'Market Heat', description: 'Current trading activity and price momentum' },
      { name: 'Cover Value', description: 'Premium over standard cover price' },
      { name: 'Artist Premium', description: 'Value added by specific cover artist' }
    ],
    tradingStrategies: [
      'Buy covers from rising artists before they peak',
      'Focus on iconic character poses that become merchandise',
      'Target homage covers referencing classic imagery',
      'Sell into hype when covers go viral on social media'
    ],
    realExamples: [
      'Stanley "Artgerm" Lau covers - Consistent 3-5x premiums',
      'J. Scott Campbell variants - Strong collector following',
      'Adam Hughes covers - Gallery-quality art pieces'
    ],
    riskNotes: [
      'Cover popularity can be fleeting',
      'Artist heat can cool quickly',
      'Oversaturation of variants dilutes value'
    ],
    refreshCadence: 'Every 30 seconds'
  },

  'first-appearance-beacon': {
    id: 'first-appearance-beacon',
    name: 'First Appearance Beacon',
    category: 'Research',
    categoryColor: '#A855F7',
    description: "First Appearance Beacon tracks and highlights comics containing the debut of notable characters. First appearances are the foundation of comic collecting value, as they represent the origin point of characters that may become cultural icons.",
    interpretation: "Each beacon shows the character who debuted, their current cultural relevance, and the comic's value. Beacons pulse brighter for characters with active media presence or upcoming projects.",
    useCases: [
      'Identify first appearances before media announcements',
      'Track value of character debut issues',
      'Research which characters are gaining cultural momentum',
      'Build a collection of origin point issues'
    ],
    features: [
      'Comprehensive first appearance database',
      'Character cultural relevance tracking',
      'Media appearance correlation',
      'Value trajectory analysis',
      'Upcoming project alerts'
    ],
    metrics: [
      { name: 'Character Debut', description: 'The character(s) making their first appearance' },
      { name: 'Cultural Relevance', description: 'Current media presence and cultural impact score' },
      { name: 'Value Trajectory', description: 'Historical and projected price movement' },
      { name: 'Media Pipeline', description: 'Known upcoming appearances in movies/TV/games' }
    ],
    tradingStrategies: [
      'Accumulate first appearances of B-list characters before MCU announcements',
      'Hold A-list first appearances as long-term investments',
      'Trade around movie release dates for maximum volatility profit',
      'Focus on team first appearances for diversified exposure'
    ],
    realExamples: [
      'Eternals #1 (First Eternals) - Spiked 500% on MCU announcement',
      'Ms. Marvel #1 (First Kamala Khan) - Steady appreciation on Disney+ series',
      'New Mutants #98 (First Deadpool) - Consistent performer since movie success'
    ],
    riskNotes: [
      'Not all first appearances appreciate',
      'Minor character debuts may never gain traction',
      'Movie cancellations can crash values'
    ],
    refreshCadence: 'Every 60 seconds'
  },

  'cultural-pulse-chronicle': {
    id: 'cultural-pulse-chronicle',
    name: 'Cultural Pulse Chronicle',
    category: 'AI',
    categoryColor: '#EC4899',
    description: "Cultural Pulse Chronicle uses AI to analyze the broader cultural zeitgeist and its impact on comic values. It tracks social media trends, news sentiment, entertainment announcements, and cultural movements that influence collector behavior.",
    interpretation: "The chronicle presents AI-generated insights about current cultural forces affecting the comic market. Signals are categorized by strength (strong/moderate/weak) and direction (bullish/bearish/neutral).",
    useCases: [
      'Understand macro cultural forces affecting the market',
      'Anticipate collector sentiment shifts',
      'Identify emerging cultural trends before market impact',
      'Connect broader pop culture to specific comic opportunities'
    ],
    features: [
      'AI-powered cultural analysis',
      'Social media sentiment tracking',
      'Entertainment industry monitoring',
      'Trend strength indicators',
      'Market impact projections'
    ],
    metrics: [
      { name: 'Cultural Signal', description: 'The trend or event being analyzed' },
      { name: 'Signal Strength', description: 'How strongly this affects the market' },
      { name: 'Market Direction', description: 'Expected impact on comic values' },
      { name: 'Affected Segments', description: 'Which comics/characters are impacted' }
    ],
    tradingStrategies: [
      'Position ahead of strong bullish cultural signals',
      'Reduce exposure when bearish signals emerge',
      'Use weak signals for long-term accumulation',
      'Diversify across multiple cultural trends'
    ],
    realExamples: [
      'Superhero movie fatigue - Bearish signal for MCU tie-ins',
      'Nostalgia trend - Bullish for Bronze/Copper Age keys',
      'Diversity in media - Bullish for legacy character first appearances'
    ],
    riskNotes: [
      'Cultural trends can reverse quickly',
      'AI analysis may miss nuanced signals',
      'Market may not respond as predicted'
    ],
    refreshCadence: 'AI-generated on demand'
  },

  'creator-synergy-forge': {
    id: 'creator-synergy-forge',
    name: 'Creator Synergy Forge',
    category: 'AI',
    categoryColor: '#EC4899',
    description: "Creator Synergy Forge analyzes the collaborative history of comic creators to identify powerful writer/artist pairings that produce valuable work. It maps creator networks and predicts which collaborations might create the next legendary run.",
    interpretation: "The forge displays creator pairings with their historical success rate and notable works. Synergy scores indicate how well creators work together, while potential value shows expected appreciation of their collaborations.",
    useCases: [
      'Identify valuable creator team-ups before the market',
      'Research which creators elevate each other',
      'Predict value of upcoming creative team announcements',
      'Build a collection around legendary creator runs'
    ],
    features: [
      'Creator collaboration network mapping',
      'Historical success rate analysis',
      'Synergy scoring algorithm',
      'Notable work identification',
      'Upcoming project tracking'
    ],
    metrics: [
      { name: 'Synergy Score', description: 'How well creators work together based on historical data' },
      { name: 'Notable Works', description: 'Key issues from this collaboration' },
      { name: 'Market Premium', description: 'Value increase from creator pairing' },
      { name: 'Active Projects', description: 'Current or upcoming collaborations' }
    ],
    tradingStrategies: [
      'Buy first issues of high-synergy creator team-ups',
      'Accumulate runs from legendary pairings (Claremont/Byrne, etc.)',
      'Watch for creator reunions on new projects',
      'Sell when creators split to different projects'
    ],
    realExamples: [
      'Chris Claremont + John Byrne on X-Men - Legendary Bronze Age run',
      'Frank Miller on Daredevil - Transformed the character',
      'Neil Gaiman on Sandman - Created a new classic'
    ],
    riskNotes: [
      'Past success does not guarantee future results',
      'Creator disputes can end runs abruptly',
      'Market may not recognize all quality work'
    ],
    refreshCadence: 'AI-generated on demand'
  },

  'liquidity-prism': {
    id: 'liquidity-prism',
    name: 'Rarity Liquidity Prism',
    category: 'AI',
    categoryColor: '#EC4899',
    description: "Rarity Liquidity Prism balances two critical factors: how rare a comic is and how easily it can be sold. A comic can be extremely rare but illiquid, or common but highly liquid. The prism helps find the sweet spot.",
    interpretation: "Comics are mapped on a rarity vs. liquidity matrix. The ideal zone (high rarity, high liquidity) contains the best investment opportunities. Avoid the trap zone (high rarity, low liquidity) unless you're a long-term holder.",
    useCases: [
      'Evaluate if a rare comic can actually be sold',
      'Find liquid comics with underappreciated rarity',
      'Avoid getting stuck in illiquid positions',
      'Balance collection for both appreciation and exit options'
    ],
    features: [
      'Rarity vs. liquidity matrix visualization',
      'Market depth analysis',
      'Historical sales velocity',
      'Price spread indicators',
      'Exit difficulty scoring'
    ],
    metrics: [
      { name: 'Rarity Score', description: 'How scarce the comic is based on census and availability' },
      { name: 'Liquidity Score', description: 'How easily and quickly it can be sold' },
      { name: 'Market Depth', description: 'Number of potential buyers at current price levels' },
      { name: 'Price Spread', description: 'Gap between bid and ask prices' }
    ],
    tradingStrategies: [
      'Focus on high-rarity, high-liquidity comics for best risk/reward',
      'Avoid high-rarity, low-liquidity unless prepared to hold long-term',
      'Use high-liquidity comics for trading, high-rarity for investing',
      'Monitor liquidity shifts as market conditions change'
    ],
    realExamples: [
      'Amazing Spider-Man #300 - Rare enough to appreciate, liquid enough to sell',
      'Golden Age keys - Extremely rare but often illiquid',
      'Modern variants - Liquid but often not rare enough'
    ],
    riskNotes: [
      'Liquidity can evaporate in market downturns',
      'Rare comics may take months to find buyers',
      'Price spread can eat into profits on illiquid comics'
    ],
    refreshCadence: 'AI-generated on demand'
  },

  'narrative-what-if': {
    id: 'narrative-what-if',
    name: 'Narrative What-If Lab',
    category: 'AI',
    categoryColor: '#EC4899',
    description: "Narrative What-If Lab lets you explore hypothetical scenarios and their impact on comic values. What if a character dies? What if they get a movie? What if a creator returns? The AI simulates market responses to these events.",
    interpretation: "Select a scenario type and character to see projected outcomes. The simulation shows probability, expected price impact, timeline, and which specific issues would be most affected.",
    useCases: [
      'Stress-test your portfolio against scenarios',
      'Identify hedging opportunities',
      'Discover undervalued comics for specific scenarios',
      'Plan acquisitions around likely future events'
    ],
    features: [
      'Scenario simulation engine',
      'Probability modeling',
      'Price impact projection',
      'Affected issues identification',
      'Timeline estimation'
    ],
    metrics: [
      { name: 'Scenario Type', description: 'Movie, Death, Reboot, Crossover, Creator Change, etc.' },
      { name: 'Probability', description: 'Likelihood of scenario occurring' },
      { name: 'Price Impact', description: 'Expected percentage change in values' },
      { name: 'Timeline', description: 'When the impact would be felt' }
    ],
    tradingStrategies: [
      'Buy undervalued comics that benefit from high-probability scenarios',
      'Hedge against character death scenarios',
      'Position for movie announcements before they happen',
      'Avoid comics vulnerable to negative scenarios'
    ],
    realExamples: [
      'What if Fantastic Four joins MCU? - First FF appearances surge',
      'What if Wolverine dies again? - Death of Wolverine reprints spike',
      'What if X-Men reboot? - Giant-Size X-Men #1 could double'
    ],
    riskNotes: [
      'Simulations are probabilistic estimates only',
      'Unexpected events can override all predictions',
      'Market may have already priced in expected scenarios'
    ],
    refreshCadence: 'AI-generated on demand'
  },

  'order-book': {
    id: 'order-book',
    name: 'Order Book',
    category: 'Trading',
    categoryColor: '#6366F1',
    description: "Order Book displays the current buy and sell orders for comic assets, showing the depth of demand and supply at each price level. It mimics a professional trading terminal, allowing you to see where liquidity exists.",
    interpretation: "Green bars show buy orders (bids), red bars show sell orders (asks). The spread between highest bid and lowest ask indicates market efficiency. Large walls of orders at specific prices can act as support/resistance.",
    useCases: [
      'Determine optimal entry and exit prices',
      'Identify support and resistance levels',
      'Gauge market depth before large trades',
      'Spot potential price manipulation'
    ],
    features: [
      'Real-time bid/ask display',
      'Order depth visualization',
      'Price level aggregation',
      'Spread calculation',
      'Volume at price indicators'
    ],
    metrics: [
      { name: 'Bid Price', description: 'Highest price buyers are willing to pay' },
      { name: 'Ask Price', description: 'Lowest price sellers are willing to accept' },
      { name: 'Spread', description: 'Difference between bid and ask' },
      { name: 'Depth', description: 'Total volume of orders at each price level' }
    ],
    tradingStrategies: [
      'Place limit orders inside the spread for better fills',
      'Identify large sell walls to anticipate resistance',
      'Watch for order book imbalances signaling direction',
      'Use market orders only when depth is sufficient'
    ],
    realExamples: [
      'Thin order book = slippage risk on large orders',
      'Large bid wall = potential support level',
      'Disappearing asks = potential breakout incoming'
    ],
    riskNotes: [
      'Order books can change rapidly',
      'Spoofing (fake orders) can mislead',
      'Low liquidity comics have unreliable order books'
    ],
    refreshCadence: 'Real-time streaming'
  },

  'dark-pool': {
    id: 'dark-pool',
    name: 'Dark Pool',
    category: 'Trading',
    categoryColor: '#6366F1',
    description: "Dark Pool reveals large institutional trades that occur off the public order book. These block trades between major collectors and dealers can signal smart money movement before it affects public prices.",
    interpretation: "Dark pool prints show trade size, price, and time. Large prints above current price suggest bullish institutional demand. Multiple prints in one direction indicate accumulation or distribution.",
    useCases: [
      'Track smart money and institutional activity',
      'Identify accumulation/distribution patterns',
      'Front-run major market moves',
      'Understand true market size beyond retail'
    ],
    features: [
      'Off-book trade detection',
      'Block trade identification',
      'Institutional flow analysis',
      'Historical pattern recognition',
      'Alert system for large prints'
    ],
    metrics: [
      { name: 'Print Size', description: 'Dollar value of the dark pool trade' },
      { name: 'Price vs. Market', description: 'Premium or discount to current market price' },
      { name: 'Frequency', description: 'How often large trades are occurring' },
      { name: 'Direction Bias', description: 'Net buying vs. selling in dark pools' }
    ],
    tradingStrategies: [
      'Follow large prints as leading indicators',
      'Buy when institutions accumulate at premiums',
      'Sell when distribution patterns emerge',
      'Use dark pool data to confirm public signals'
    ],
    realExamples: [
      'Series of $100K+ buys = major collector accumulating',
      'Prints at 10% discount = potential forced seller',
      'Balanced flow = market consolidation'
    ],
    riskNotes: [
      'Dark pool data may be delayed',
      'Not all large trades are informed',
      'Institutions can be wrong too'
    ],
    refreshCadence: 'Near real-time'
  },

  'arbitrage-scanner': {
    id: 'arbitrage-scanner',
    name: 'Arbitrage Scanner',
    category: 'Trading',
    categoryColor: '#6366F1',
    description: "Arbitrage Scanner identifies price discrepancies across different marketplaces where the same comic is listed at different prices. These inefficiencies allow risk-free profits by buying low and selling high simultaneously.",
    interpretation: "Each opportunity shows the comic, price differential, and potential profit after fees. Green opportunities are actionable now; yellow require quick action; red may have already closed.",
    useCases: [
      'Find risk-free profit opportunities',
      'Exploit market inefficiencies',
      'Provide liquidity while earning spreads',
      'Identify mispriced comics'
    ],
    features: [
      'Multi-platform price comparison',
      'Fee-adjusted profit calculation',
      'Opportunity freshness indicator',
      'Historical arbitrage success rate',
      'Alert system for new opportunities'
    ],
    metrics: [
      { name: 'Price Differential', description: 'Gap between lowest and highest prices' },
      { name: 'Net Profit', description: 'Expected profit after all fees' },
      { name: 'Opportunity Age', description: 'How long the arbitrage has existed' },
      { name: 'Success Rate', description: 'Historical probability of completing both legs' }
    ],
    tradingStrategies: [
      'Act quickly on fresh opportunities',
      'Focus on high-profit, low-complexity trades',
      'Build relationships with sellers for repeat opportunities',
      'Avoid opportunities with questionable authenticity'
    ],
    realExamples: [
      'Same comic $50 cheaper on one platform = arbitrage opportunity',
      'International price gaps due to exchange rates',
      'New listings not yet price-adjusted to market'
    ],
    riskNotes: [
      'Opportunities close quickly',
      'Condition discrepancies can eliminate profits',
      'Shipping and fees can eat margins',
      'Authenticity risk on underpriced comics'
    ],
    refreshCadence: 'Every 30 seconds'
  },

  'fear-greed-index': {
    id: 'fear-greed-index',
    name: 'Fear & Greed Index',
    category: 'Market',
    categoryColor: '#3B82F6',
    description: "Fear & Greed Index measures overall market sentiment by combining multiple indicators: price momentum, volume trends, put/call ratios, safe-haven demand, and social media sentiment. Extreme readings often precede reversals.",
    interpretation: "Readings from 0-25 indicate Extreme Fear (potential buying opportunity), 25-45 is Fear, 45-55 is Neutral, 55-75 is Greed, and 75-100 is Extreme Greed (potential selling opportunity).",
    useCases: [
      'Time market entries and exits',
      'Identify contrarian opportunities',
      'Gauge overall market health',
      'Manage position sizing based on sentiment'
    ],
    features: [
      'Composite sentiment indicator',
      'Historical sentiment overlay',
      'Component breakdown',
      'Trend direction indicator',
      'Extreme reading alerts'
    ],
    metrics: [
      { name: 'Index Reading', description: 'Current sentiment score 0-100' },
      { name: 'Trend', description: 'Direction of sentiment change' },
      { name: 'Components', description: 'Individual factor contributions' },
      { name: 'Historical Percentile', description: 'Current reading vs. historical range' }
    ],
    tradingStrategies: [
      'Buy during Extreme Fear when fundamentals are sound',
      'Sell or reduce exposure during Extreme Greed',
      'Use neutral readings for position building',
      'Combine with other indicators for confirmation'
    ],
    realExamples: [
      'March 2020 COVID crash: Extreme Fear = buying opportunity',
      'NFT/Crypto crossover hype: Extreme Greed = top signal',
      'Post-Avengers Endgame: Greed that sustained'
    ],
    riskNotes: [
      'Sentiment can remain extreme longer than expected',
      'Not all fear readings lead to bounces',
      'Greed can persist in strong bull markets'
    ],
    refreshCadence: 'Every 60 seconds'
  },

  'market-movers': {
    id: 'market-movers',
    name: 'Market Movers',
    category: 'Market',
    categoryColor: '#3B82F6',
    description: "Market Movers tracks the comics with the largest price changes in the current session. It highlights both gainers and losers, helping you identify momentum opportunities and potential reversals.",
    interpretation: "Green cards show top gainers with percentage increase; red cards show top losers. High-volume movers are more significant than low-volume spikes. Look for patterns in what's moving together.",
    useCases: [
      'Identify momentum trades',
      'Spot sector rotation patterns',
      'Find oversold bounces',
      'Track what news is moving the market'
    ],
    features: [
      'Real-time price change tracking',
      'Volume-weighted significance',
      'Sector/category grouping',
      'News correlation',
      'Historical mover patterns'
    ],
    metrics: [
      { name: 'Price Change %', description: 'Percentage gain or loss' },
      { name: 'Volume', description: 'Trading volume driving the move' },
      { name: 'Catalyst', description: 'News or event causing the move' },
      { name: 'Sustainability', description: 'Likelihood the move continues' }
    ],
    tradingStrategies: [
      'Ride momentum on high-volume gainers',
      'Fade low-volume spikes that lack fundamentals',
      'Buy quality losers on temporary news',
      'Use movers to identify sector trends'
    ],
    realExamples: [
      'Movie announcement: Character first appearances surge',
      'Creator death: Entire body of work moves',
      'Reboot news: Existing run issues may drop'
    ],
    riskNotes: [
      'Chasing momentum can lead to buying tops',
      'Not all losers are buying opportunities',
      'News can reverse quickly'
    ],
    refreshCadence: 'Real-time streaming'
  },

  'volatility-pulse': {
    id: 'volatility-pulse',
    name: 'Volatility Pulse',
    category: 'Analytics',
    categoryColor: '#8B5CF6',
    description: "Volatility Pulse measures the rate and magnitude of price fluctuations across the comic market. High volatility indicates uncertainty and trading opportunities; low volatility suggests consolidation before potential breakouts.",
    interpretation: "The pulse shows current volatility (VIX-style reading) and trend. Rising volatility often precedes major moves. Falling volatility after a spike suggests the market is finding equilibrium.",
    useCases: [
      'Size positions based on market volatility',
      'Identify optimal entry points during low volatility',
      'Trade volatility breakouts',
      'Manage risk during high-volatility periods'
    ],
    features: [
      'Real-time volatility measurement',
      'Historical volatility comparison',
      'Volatility term structure',
      'Sector volatility breakdown',
      'Breakout detection'
    ],
    metrics: [
      { name: 'Current Volatility', description: 'Annualized volatility percentage' },
      { name: 'Volatility Trend', description: 'Rising, falling, or stable' },
      { name: 'Percentile Rank', description: 'Current volatility vs. historical range' },
      { name: 'Implied Volatility', description: 'Market-expected future volatility' }
    ],
    tradingStrategies: [
      'Reduce position sizes during high volatility',
      'Increase exposure during low volatility consolidation',
      'Use volatility spikes for mean-reversion trades',
      'Buy before catalysts during low volatility'
    ],
    realExamples: [
      'Pre-announcement low volatility often precedes explosive moves',
      'Post-event volatility crush as uncertainty resolves',
      'Sustained high volatility during market regime changes'
    ],
    riskNotes: [
      'High volatility works both ways',
      'Low volatility can persist indefinitely',
      'Volatility spikes can be unpredictable'
    ],
    refreshCadence: 'Every 30 seconds'
  },

  'sentiment-velocity': {
    id: 'sentiment-velocity',
    name: 'Sentiment Velocity',
    category: 'Analytics',
    categoryColor: '#8B5CF6',
    description: "Sentiment Velocity measures how fast opinions are changing about specific comics or characters. Rapid sentiment shifts often precede price movements, making this a leading indicator for trades.",
    interpretation: "Positive velocity (upward arrow) indicates improving sentiment; negative velocity (downward) shows deteriorating sentiment. The magnitude indicates how quickly sentiment is changing.",
    useCases: [
      'Catch sentiment shifts before price follows',
      'Identify emerging trends early',
      'Confirm or counter other indicators',
      'Time entries based on sentiment momentum'
    ],
    features: [
      'Real-time sentiment change tracking',
      'Social media velocity analysis',
      'News sentiment integration',
      'Community forum monitoring',
      'Historical velocity patterns'
    ],
    metrics: [
      { name: 'Velocity', description: 'Rate of sentiment change (positive or negative)' },
      { name: 'Magnitude', description: 'How significant the change is' },
      { name: 'Duration', description: 'How long the velocity has persisted' },
      { name: 'Confirmation', description: 'Whether price is following sentiment' }
    ],
    tradingStrategies: [
      'Buy on accelerating positive velocity',
      'Sell when positive velocity peaks and reverses',
      'Short on accelerating negative velocity',
      'Fade extreme velocity readings for mean reversion'
    ],
    realExamples: [
      'Casting announcement: Velocity spikes positive within hours',
      'Controversy: Velocity turns sharply negative',
      'Sustained positive velocity during a successful run'
    ],
    riskNotes: [
      'Sentiment can be manipulated',
      'Velocity can reverse rapidly',
      'Not all sentiment translates to price action'
    ],
    refreshCadence: 'Every 30 seconds'
  },

  'quantum-momentum': {
    id: 'quantum-momentum',
    name: 'Quantum Momentum',
    category: 'Analytics',
    categoryColor: '#8B5CF6',
    description: "Quantum Momentum applies advanced momentum algorithms to identify comics with sustained price trends that are likely to continue. It filters out noise and false signals to find genuine momentum.",
    interpretation: "High momentum scores indicate strong, sustainable trends. The direction (bullish/bearish) shows trend direction. Momentum divergences (price vs. momentum) often precede reversals.",
    useCases: [
      'Identify comics in strong uptrends',
      'Avoid fading exhausted momentum',
      'Find trend reversal opportunities',
      'Rank comics by trend strength'
    ],
    features: [
      'Multi-timeframe momentum analysis',
      'Trend sustainability scoring',
      'Divergence detection',
      'Momentum ranking system',
      'Breakout confirmation'
    ],
    metrics: [
      { name: 'Momentum Score', description: 'Composite momentum reading (0-100)' },
      { name: 'Trend Direction', description: 'Bullish, bearish, or neutral' },
      { name: 'Trend Age', description: 'How long the current trend has lasted' },
      { name: 'Divergence', description: 'Price vs. momentum disagreement' }
    ],
    tradingStrategies: [
      'Buy comics with rising momentum and confirmed uptrends',
      'Avoid catching falling knives (strong negative momentum)',
      'Watch for bullish divergences at potential bottoms',
      'Take profits when momentum peaks without divergence'
    ],
    realExamples: [
      'First appearance with sustained 80+ momentum = let it run',
      'Momentum divergence on former hot comic = potential reversal',
      'Momentum collapse on hype = exit signal'
    ],
    riskNotes: [
      'Momentum can persist longer than expected',
      'Divergences can take time to resolve',
      'High momentum stocks can still correct sharply'
    ],
    refreshCadence: 'Every 30 seconds'
  },

  'anomaly-detector': {
    id: 'anomaly-detector',
    name: 'Unusual Activity',
    category: 'Analytics',
    categoryColor: '#8B5CF6',
    description: "Unusual Activity (Anomaly Detector) identifies comics experiencing abnormal trading patterns that deviate from historical norms. These anomalies often signal insider knowledge, manipulation, or emerging catalysts.",
    interpretation: "Each anomaly is scored by deviation from normal. Higher scores indicate more unusual activity. The type of anomaly (volume spike, price gap, etc.) provides context for the signal.",
    useCases: [
      'Detect potential insider trading',
      'Identify manipulation attempts',
      'Find catalysts before they become public',
      'Validate or question other signals'
    ],
    features: [
      'Statistical anomaly detection',
      'Multiple anomaly types',
      'Historical comparison',
      'Anomaly scoring and ranking',
      'Alert system for significant anomalies'
    ],
    metrics: [
      { name: 'Anomaly Score', description: 'Statistical deviation from normal (z-score)' },
      { name: 'Anomaly Type', description: 'Volume, price, pattern, or composite' },
      { name: 'Historical Frequency', description: 'How rare this type of anomaly is' },
      { name: 'Follow-through Rate', description: 'How often this anomaly precedes moves' }
    ],
    tradingStrategies: [
      'Investigate volume anomalies for potential catalysts',
      'Be cautious of price anomalies without volume',
      'Use anomalies as confirmation for other signals',
      'Fade anomalies that appear manipulated'
    ],
    realExamples: [
      'Volume spike 10x normal before announcement = likely informed',
      'Price gap on no news = potential misprint or error',
      'Pattern anomaly in options = derivative-driven move'
    ],
    riskNotes: [
      'Not all anomalies have meaningful causes',
      'Manipulation can create false signals',
      'Anomalies can resolve without price follow-through'
    ],
    refreshCadence: 'Every 60 seconds'
  },

  'cross-asset-correlation': {
    id: 'cross-asset-correlation',
    name: 'Cross-Asset Correlation',
    category: 'Analytics',
    categoryColor: '#8B5CF6',
    description: "Cross-Asset Correlation shows how different comic assets move relative to each other. Understanding correlations helps build diversified portfolios and identify pair trading opportunities.",
    interpretation: "Correlation ranges from -1 (perfectly inverse) to +1 (perfectly correlated). Near-zero correlations indicate independence. Correlation changes over time, so monitor for regime shifts.",
    useCases: [
      'Build diversified portfolios',
      'Identify hedging opportunities',
      'Find pair trading candidates',
      'Understand market structure'
    ],
    features: [
      'Correlation matrix visualization',
      'Rolling correlation analysis',
      'Correlation breakdown detection',
      'Cluster identification',
      'Historical correlation tracking'
    ],
    metrics: [
      { name: 'Correlation Coefficient', description: 'Strength and direction of relationship (-1 to +1)' },
      { name: 'Rolling Correlation', description: 'Recent correlation trend' },
      { name: 'Stability', description: 'How consistent the correlation is over time' },
      { name: 'Breakdown Risk', description: 'Likelihood of correlation changing' }
    ],
    tradingStrategies: [
      'Pair trade highly correlated assets showing divergence',
      'Diversify with uncorrelated or negatively correlated assets',
      'Watch for correlation breakdown as regime change signal',
      'Use correlations to size hedges appropriately'
    ],
    realExamples: [
      'Marvel keys often correlate with MCU performance',
      'DC keys may inversely correlate during Marvel hype',
      'Golden Age correlates with general collectibles market'
    ],
    riskNotes: [
      'Correlations change during market stress',
      'Historical correlations may not persist',
      'Extreme events can break all correlations'
    ],
    refreshCadence: 'Every 60 seconds'
  },

  'news-ticker': {
    id: 'news-ticker',
    name: 'News Ticker',
    category: 'News',
    categoryColor: '#10B981',
    description: "News Ticker aggregates real-time comic industry news from multiple sources including CBR, Bleeding Cool, Newsarama, and entertainment outlets. It filters and prioritizes news most relevant to collectors and traders.",
    interpretation: "News items are prioritized by market impact potential. Color-coded impact badges indicate significance. Click any story to read the full article and see affected comics.",
    useCases: [
      'Stay informed on market-moving news',
      'React quickly to announcements',
      'Research news catalysts behind price moves',
      'Identify emerging trends'
    ],
    features: [
      'Multi-source news aggregation',
      'Impact scoring and prioritization',
      'Full article detail pages',
      'Source attribution',
      'Historical news archive'
    ],
    metrics: [
      { name: 'Impact Level', description: 'Expected market significance (High/Medium/Low)' },
      { name: 'Source', description: 'Original news outlet' },
      { name: 'Category', description: 'Type of news (Movie, TV, Comic, Industry)' },
      { name: 'Recency', description: 'Time since publication' }
    ],
    tradingStrategies: [
      'Act quickly on high-impact movie/TV casting news',
      'Use industry news for long-term trend analysis',
      'Sell into hype spikes from minor news',
      'Research historical patterns for similar news types'
    ],
    realExamples: [
      'MCU casting announcements cause immediate price spikes',
      'Comic cancellations can crater related series',
      'Creator interviews may hint at future projects'
    ],
    riskNotes: [
      'Not all news is market-moving',
      'Rumors can be wrong',
      'Market may have already priced in known news'
    ],
    refreshCadence: 'Every 2 minutes'
  },

  'comic-of-the-day': {
    id: 'comic-of-the-day',
    name: 'Comic of the Day',
    category: 'Comics',
    categoryColor: '#F97316',
    description: "Comic of the Day highlights a featured comic from our database with historical context, significance, and current market data. It rotates periodically to showcase different eras, publishers, and genres.",
    interpretation: "Each featured comic includes era classification, key status, current value, and historical significance. Use this as an educational tool to learn about important comics across the hobby.",
    useCases: [
      'Discover comics you may not know about',
      'Learn historical significance of key issues',
      'Expand knowledge across different eras',
      'Find new addition targets for your collection'
    ],
    features: [
      'Rotating featured selection',
      'Historical context and significance',
      'Era and publisher diversity',
      'Current market valuation',
      'Direct linking to trading pages'
    ],
    metrics: [
      { name: 'Era', description: 'Golden, Silver, Bronze, Copper, or Modern Age' },
      { name: 'Key Status', description: 'Whether it is a key issue and why' },
      { name: 'Current Value', description: 'Fair market value estimate' },
      { name: 'Historical Context', description: 'Why this comic matters' }
    ],
    tradingStrategies: [
      'Research featured comics to identify potential acquisitions',
      'Compare featured valuations to your collection',
      'Use as starting point for deeper research',
      'Track featured comics over time for pattern recognition'
    ],
    realExamples: [
      'Golden Age features often showcase founding titles',
      'Silver Age highlights may feature first appearances',
      'Modern Age can feature emerging keys'
    ],
    riskNotes: [
      'Featured selection is rotational, not a recommendation',
      'Valuations are estimates, not guaranteed prices',
      'Always do your own research before purchasing'
    ],
    refreshCadence: 'Rotates every 5 minutes'
  },

  'true-key-detector': {
    id: 'true-key-detector',
    name: 'True Key Detector',
    category: 'Research',
    categoryColor: '#A855F7',
    description: "True Key Detector uses AI-powered analysis to identify and verify which comics are genuinely key issues versus inflated hype. It cross-references multiple data sources to provide confidence scores on key status.",
    interpretation: "Each analyzed comic receives a verification status: Verified (3+ sources confirm), Likely (2 sources), Uncertain (1 source), or Not Key. Higher confidence scores indicate more reliable key status.",
    useCases: [
      'Verify key status before purchasing',
      'Identify incorrectly labeled keys',
      'Discover overlooked true keys',
      'Validate claims made by sellers'
    ],
    features: [
      'Multi-source verification',
      'AI-powered analysis',
      'Confidence scoring',
      'Key reason identification',
      'Historical verification tracking'
    ],
    metrics: [
      { name: 'Verification Status', description: 'Verified, Likely, Uncertain, or Not Key' },
      { name: 'Confidence Score', description: 'Percentage confidence in key status (0-100)' },
      { name: 'Sources', description: 'Number of sources confirming key status' },
      { name: 'Key Reasons', description: 'Why the comic is considered key' }
    ],
    tradingStrategies: [
      'Only pay key premiums for Verified status',
      'Investigate Likely status for potential deals',
      'Avoid Uncertain status at key prices',
      'Short-sell incorrectly labeled keys'
    ],
    realExamples: [
      'Many "first cameo" claims don\'t hold up to verification',
      'Some overlooked issues are verified keys',
      'Hype comics often show Uncertain status'
    ],
    riskNotes: [
      'Key status can be subjective',
      'Verification may not cover all sources',
      'Market may disagree with verification'
    ],
    refreshCadence: 'On-demand analysis'
  },

  'creator-spotlight': {
    id: 'creator-spotlight',
    name: 'Creator Spotlight',
    category: 'Research',
    categoryColor: '#A855F7',
    description: "Creator Spotlight highlights significant comic creators and their impact on collectible values. It tracks creator popularity, notable works, and how creator involvement affects comic prices.",
    interpretation: "Each creator card shows their notable works, current market premium, and career trajectory. Rising creators may indicate future value appreciation for their back catalog.",
    useCases: [
      'Identify valuable creator runs',
      'Track emerging talent before they peak',
      'Research creator impact on comic values',
      'Build creator-focused collections'
    ],
    features: [
      'Creator profile and biography',
      'Notable works identification',
      'Market premium calculation',
      'Career trajectory analysis',
      'Creator collaboration history'
    ],
    metrics: [
      { name: 'Creator Premium', description: 'Value increase attributed to creator involvement' },
      { name: 'Notable Works', description: 'Key issues and runs by this creator' },
      { name: 'Market Heat', description: 'Current demand for creator\'s work' },
      { name: 'Career Stage', description: 'Emerging, established, or legendary' }
    ],
    tradingStrategies: [
      'Accumulate emerging creator works before they peak',
      'Hold legendary creator works for long-term value',
      'Trade around creator project announcements',
      'Focus on creator runs rather than individual issues'
    ],
    realExamples: [
      'Jim Lee covers command consistent premiums',
      'Todd McFarlane Spider-Man run = Bronze Age gold',
      'New artist breaking out = opportunity to accumulate early work'
    ],
    riskNotes: [
      'Creator popularity can fade',
      'Not all work by popular creators appreciates',
      'Market may not recognize all quality creators'
    ],
    refreshCadence: 'Every 60 seconds'
  },

  'options-chain': {
    id: 'options-chain',
    name: 'Options Chain',
    category: 'Trading',
    categoryColor: '#6366F1',
    description: "Options Chain displays call and put options for comic assets, allowing sophisticated traders to speculate on price movements with leverage or hedge existing positions. Options are priced using Black-Scholes adapted for comics.",
    interpretation: "Calls profit when prices rise; puts profit when prices fall. Strike prices show the target price level. Premium is the cost of the option. Greeks (delta, gamma, theta, vega) measure sensitivities.",
    useCases: [
      'Leverage speculation on price movements',
      'Hedge portfolio against downside',
      'Generate income from covered calls',
      'Express complex market views'
    ],
    features: [
      'Full call/put option chains',
      'Black-Scholes pricing model',
      'Greeks calculation',
      'Multiple expiration dates',
      'Implied volatility display'
    ],
    metrics: [
      { name: 'Strike Price', description: 'Target price level for the option' },
      { name: 'Premium', description: 'Cost to buy the option' },
      { name: 'Delta', description: 'Price sensitivity to underlying movement' },
      { name: 'Implied Volatility', description: 'Market-expected volatility' }
    ],
    tradingStrategies: [
      'Buy calls before expected positive catalysts',
      'Buy puts to hedge portfolio downside',
      'Sell covered calls on holdings for income',
      'Use spreads to define risk/reward'
    ],
    realExamples: [
      'Buy calls on character first appearance before movie announcement',
      'Buy puts on overhyped modern variants',
      'Sell calls against stable grail holdings for income'
    ],
    riskNotes: [
      'Options can expire worthless',
      'Leverage amplifies losses as well as gains',
      'Time decay works against option buyers',
      'Illiquidity may prevent exit at fair prices'
    ],
    refreshCadence: 'Real-time streaming'
  },

  'yield-carry': {
    id: 'yield-carry',
    name: 'Yield & Carry',
    category: 'Trading',
    categoryColor: '#6366F1',
    description: "Yield & Carry calculates the cost of holding comic assets over time, including storage, insurance, grading fees, and opportunity cost. It also identifies yield opportunities from lending or fractionalizing holdings.",
    interpretation: "Positive yield means the asset is generating income; negative yield (carry cost) means you're paying to hold it. Net yield after carry determines whether holding is profitable.",
    useCases: [
      'Calculate true cost of ownership',
      'Identify yield-generating opportunities',
      'Compare hold vs. sell decisions',
      'Optimize portfolio for carry efficiency'
    ],
    features: [
      'Carry cost calculation',
      'Yield opportunity identification',
      'Net yield analysis',
      'Storage and insurance modeling',
      'Opportunity cost calculation'
    ],
    metrics: [
      { name: 'Carry Cost', description: 'Monthly cost to hold the asset' },
      { name: 'Gross Yield', description: 'Income generated from the asset' },
      { name: 'Net Yield', description: 'Income minus carry costs' },
      { name: 'Breakeven Time', description: 'How long until appreciation covers carry' }
    ],
    tradingStrategies: [
      'Prioritize low-carry, high-yield assets',
      'Sell high-carry assets without appreciation catalyst',
      'Use fractionalization to generate yield on dormant assets',
      'Factor carry into all buy/sell decisions'
    ],
    realExamples: [
      'High-value grails have high insurance costs',
      'CGC pressing/grading fees are one-time carry',
      'Lending platforms may offer yield on holdings'
    ],
    riskNotes: [
      'Carry costs compound over time',
      'Yield opportunities may have counterparty risk',
      'Insurance may not cover all losses'
    ],
    refreshCadence: 'Every 60 seconds'
  },

  'portfolio-overview': {
    id: 'portfolio-overview',
    name: 'Portfolio Overview',
    category: 'Portfolio',
    categoryColor: '#F43F5E',
    description: "Portfolio Overview provides a comprehensive snapshot of your entire comic holdings. It shows total value, daily changes, asset allocation, and performance metrics to help you understand your portfolio at a glance.",
    interpretation: "The total value represents current market value of all holdings. Daily change shows performance since market open. Allocation charts reveal concentration risk. Use this as your portfolio command center.",
    useCases: [
      'Monitor overall portfolio health',
      'Track daily performance',
      'Identify concentration risks',
      'Benchmark against market'
    ],
    features: [
      'Total portfolio valuation',
      'Daily/weekly/monthly performance',
      'Asset allocation visualization',
      'Top holdings display',
      'Performance benchmarking'
    ],
    metrics: [
      { name: 'Total Value', description: 'Current market value of all holdings' },
      { name: 'Daily Change', description: 'Performance since last close' },
      { name: 'Top Holdings', description: 'Largest positions by value' },
      { name: 'Diversification Score', description: 'How well-diversified the portfolio is' }
    ],
    tradingStrategies: [
      'Rebalance when allocations drift from targets',
      'Reduce concentration in any single asset',
      'Benchmark performance against market indices',
      'Set portfolio targets and track progress'
    ],
    realExamples: [
      'Well-diversified: 10+ positions, no single position >20%',
      'Concentrated: 3-5 positions dominating value',
      'Healthy daily volatility: 1-3% daily swings'
    ],
    riskNotes: [
      'Portfolio values are estimates based on last sales',
      'Illiquid assets may not sell at displayed value',
      'Concentration increases volatility'
    ],
    refreshCadence: 'Real-time streaming'
  },

  'watchlist': {
    id: 'watchlist',
    name: 'Watchlist',
    category: 'Portfolio',
    categoryColor: '#F43F5E',
    description: "Watchlist lets you track comics you're interested in buying, selling, or monitoring without owning them. Add any comic to your watchlist to receive price alerts and track performance over time.",
    interpretation: "Each watchlist item shows current price, recent change, and any triggered alerts. Green indicates the comic has risen since adding; red indicates it has fallen.",
    useCases: [
      'Track comics before buying',
      'Monitor potential sell targets',
      'Research price patterns',
      'Set price alerts for entry/exit points'
    ],
    features: [
      'Unlimited watchlist entries',
      'Price alerts and notifications',
      'Performance since added',
      'Quick add from any comic page',
      'Organized lists and folders'
    ],
    metrics: [
      { name: 'Current Price', description: 'Latest market price' },
      { name: 'Change Since Added', description: 'Performance since adding to watchlist' },
      { name: 'Alert Status', description: 'Whether price alerts are triggered' },
      { name: 'Watch Duration', description: 'How long the comic has been on watchlist' }
    ],
    tradingStrategies: [
      'Watch before buying to understand price patterns',
      'Set buy alerts below current prices for entries',
      'Set sell alerts on holdings for disciplined exits',
      'Remove stale watchlist items that no longer interest you'
    ],
    realExamples: [
      'Watching a key issue for 3 months shows seasonal patterns',
      'Price drop alert triggers buying opportunity',
      'Target price reached = time to execute trade'
    ],
    riskNotes: [
      'Watchlist items can move quickly',
      'Alerts may not fire instantly in fast markets',
      'Watching is not the same as owning'
    ],
    refreshCadence: 'Real-time streaming'
  },

  'pink-sheets': {
    id: 'pink-sheets',
    name: 'Pink Sheets OTC',
    category: 'Markets',
    categoryColor: '#FF1493',
    description: "The Pink Sheets is Panel Profits' speculative micro-cap market for comics trading under $0.50 per share. Named after the real-world OTC 'pink sheets' where penny stocks trade, this zone contains high-risk, high-reward speculation plays. These are typically post-modern books, undervalued first appearances, or comics with potential catalyst events (movie rumors, TV development, rising creators).",
    interpretation: "Each listing shows the share price, 24-hour change (with 3x volatility amplifier), a 'Spec Score' (speculation potential from 0-100), and a catalyst badge indicating WHY this book might moon. Pink = high risk. Higher spec scores mean more potential upside based on our catalyst detection algorithms.",
    useCases: [
      'Hunt for undervalued first appearances before media announcements',
      'Speculate on rising creator heat with minimal capital at risk',
      'Build lottery ticket positions on rumored movie/TV adaptations',
      'Practice trading mechanics with low-cost shares'
    ],
    features: [
      'Automatic classification: any stock under $0.50/share routes here',
      '3x volatility multiplier for bigger daily swings',
      'Spec Score ranks speculation potential (40-100)',
      'Catalyst badges: Movie Buzz, TV Dev, Creator Heat, 1st App, Undervalued',
      'High-risk warning badge always visible'
    ],
    metrics: [
      { name: 'Share Price', description: 'Current price per share (always under $0.50)' },
      { name: '24h Change', description: 'Daily price movement with 3x volatility amplifier applied' },
      { name: 'Spec Score', description: 'Algorithm-generated speculation potential (higher = more upside potential)' },
      { name: 'Catalyst', description: 'Primary driver that could move this stock: media rumors, creator momentum, undervaluation' }
    ],
    tradingStrategies: [
      'Lottery Tickets: Small positions across multiple pink sheets for moonshot exposure',
      'Catalyst Hunting: Focus on Movie Buzz and TV Dev tagged comics',
      'Creator Breakout: Accumulate comics by rising artists before they become stars',
      'First Appearance Sweep: Collect cheap 1st appearances of minor characters'
    ],
    realExamples: [
      'Kamala Khan (Ms. Marvel) first appearance traded like a penny stock before Disney+ announcement',
      'Many Walking Dead supporting character 1st apps were pink sheet priced before the show',
      'Indie creator comics often start in penny territory before Image/Marvel/DC pickups'
    ],
    riskNotes: [
      'HIGH RISK: Most pink sheet stocks never appreciate significantly',
      'Low liquidity can make exits difficult on large positions',
      'Catalyst rumors frequently fail to materialize',
      '3x volatility means losses can be amplified just like gains',
      'These are speculation plays, not investments'
    ],
    refreshCadence: 'Every 30 seconds'
  }
};

export function getWidgetExplanation(widgetId: string): WidgetExplanation | null {
  return widgetExplanations[widgetId] || null;
}

export function getAllWidgetIds(): string[] {
  return Object.keys(widgetExplanations);
}
