// DISABLED: 
// DISABLED: const newsDataApiKey = process.env.NEWSDATA_API_KEY || '';
// DISABLED: 
// DISABLED: 
// DISABLED: interface NewsDataArticle {
// DISABLED:   article_id: string;
// DISABLED:   title: string;
// DISABLED:   link: string;
// DISABLED:   description: string | null;
// DISABLED:   content: string | null;
// DISABLED:   pubDate: string;
// DISABLED:   source_id: string;
// DISABLED:   source_name: string | null;
// DISABLED:   category: string[];
// DISABLED:   country: string[];
// DISABLED:   language: string;
// DISABLED:   image_url: string | null;
// DISABLED: }
// DISABLED: 
// DISABLED: interface NewsDataResponse {
// DISABLED:   status: string;
// DISABLED:   totalResults: number;
// DISABLED:   results: NewsDataArticle[];
// DISABLED:   nextPage?: string;
// DISABLED: }
// DISABLED: 
// DISABLED: interface StoredNewsItem {
// DISABLED:   id: string;
// DISABLED:   headline: string;
// DISABLED:   url: string;
// DISABLED:   published_at: string;
// DISABLED:   source: string;
// DISABLED:   description: string | null;
// DISABLED:   image_url: string | null;
// DISABLED:   fetched_at: string;
// DISABLED: }
// DISABLED: 
// DISABLED: const COMIC_KEYWORDS = [
// DISABLED:   'comics',
// DISABLED:   'marvel comics',
// DISABLED:   'dc comics', 
// DISABLED:   'comic book',
// DISABLED:   'superhero',
// DISABLED:   'graphic novel',
// DISABLED:   'manga',
// DISABLED:   'batman',
// DISABLED:   'spider-man',
// DISABLED:   'x-men',
// DISABLED:   'avengers'
// DISABLED: ];
// DISABLED: 
// DISABLED: const COMIC_DOMAINS = [
// DISABLED:   'cbr.com',
// DISABLED:   'bleedingcool.com',
// DISABLED:   'comicsbeat.com',
// DISABLED:   'comicbook.com',
// DISABLED:   'ign.com',
// DISABLED:   'screenrant.com',
// DISABLED:   'gamesradar.com'
// DISABLED: ];
// DISABLED: 
// DISABLED: const FALLBACK_NEWS: StoredNewsItem[] = [
// DISABLED:   { id: 'fb1', headline: 'Marvel Studios announces new X-Men film slate for 2026', url: 'https://cbr.com', published_at: new Date().toISOString(), source: 'CBR', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb2', headline: 'DC Comics reveals major Batman storyline crossover event', url: 'https://bleedingcool.com', published_at: new Date(Date.now() - 3600000).toISOString(), source: 'Bleeding Cool', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb3', headline: 'Amazing Fantasy #15 CGC 9.6 sets new auction record at $3.6M', url: 'https://heritage.com', published_at: new Date(Date.now() - 7200000).toISOString(), source: 'Heritage Auctions', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb4', headline: 'Spider-Man 2099 series returns with new creative team', url: 'https://newsarama.com', published_at: new Date(Date.now() - 10800000).toISOString(), source: 'Newsarama', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb5', headline: 'Image Comics celebrates 30th anniversary with special editions', url: 'https://comicsbeat.com', published_at: new Date(Date.now() - 14400000).toISOString(), source: 'The Beat', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb6', headline: 'Golden Age Action Comics #1 reprint sparks collector debate', url: 'https://cgccomics.com', published_at: new Date(Date.now() - 18000000).toISOString(), source: 'CGC Comics', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb7', headline: 'Venom ongoing series enters historic 50th issue milestone', url: 'https://cbr.com', published_at: new Date(Date.now() - 21600000).toISOString(), source: 'CBR', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb8', headline: 'Bronze Age speculation: Hulk #181 prices continue steady climb', url: 'https://bleedingcool.com', published_at: new Date(Date.now() - 25200000).toISOString(), source: 'Bleeding Cool', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb9', headline: 'Jim Lee artwork collection sells for record $2.1M at auction', url: 'https://variety.com', published_at: new Date(Date.now() - 28800000).toISOString(), source: 'Variety', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb10', headline: 'Marvel announces major Avengers roster shakeup in 2025', url: 'https://ign.com', published_at: new Date(Date.now() - 32400000).toISOString(), source: 'IGN', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb11', headline: 'Comic-Con 2025 dates announced, exclusive variants revealed', url: 'https://sdcc.com', published_at: new Date(Date.now() - 36000000).toISOString(), source: 'Hollywood Reporter', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb12', headline: 'Batman #1 Golden Age value surpasses $500K threshold', url: 'https://heritage.com', published_at: new Date(Date.now() - 39600000).toISOString(), source: 'Heritage Auctions', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb13', headline: 'Teenage Mutant Ninja Turtles #1 first print hits new highs', url: 'https://newsarama.com', published_at: new Date(Date.now() - 43200000).toISOString(), source: 'Newsarama', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb14', headline: 'X-Men 97 animated series renewed for season 3', url: 'https://variety.com', published_at: new Date(Date.now() - 46800000).toISOString(), source: 'Variety', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb15', headline: 'Superman legacy movie set photos reveal classic costume design', url: 'https://cbr.com', published_at: new Date(Date.now() - 50400000).toISOString(), source: 'CBR', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb16', headline: 'Manga sales continue to dominate North American comic market', url: 'https://comicsbeat.com', published_at: new Date(Date.now() - 54000000).toISOString(), source: 'The Beat', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb17', headline: 'Todd McFarlane announces Spawn universe expansion plans', url: 'https://bleedingcool.com', published_at: new Date(Date.now() - 57600000).toISOString(), source: 'Bleeding Cool', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb18', headline: 'Silver Age key issues outperform broader collectibles market', url: 'https://heritage.com', published_at: new Date(Date.now() - 61200000).toISOString(), source: 'Heritage Auctions', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb19', headline: 'Deadpool 3 box office success drives new comic speculation', url: 'https://ign.com', published_at: new Date(Date.now() - 64800000).toISOString(), source: 'IGN', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb20', headline: 'Detective Comics #27 certified 9.0 becomes most valuable comic', url: 'https://cgccomics.com', published_at: new Date(Date.now() - 68400000).toISOString(), source: 'CGC Comics', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb21', headline: 'Fantastic Four reboot casting announcement draws mixed reactions', url: 'https://variety.com', published_at: new Date(Date.now() - 72000000).toISOString(), source: 'Variety', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb22', headline: 'Walking Dead finale comic variants see 400% price increase', url: 'https://newsarama.com', published_at: new Date(Date.now() - 75600000).toISOString(), source: 'Newsarama', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb23', headline: 'New Mutants #98 continues upward trajectory after Deadpool success', url: 'https://bleedingcool.com', published_at: new Date(Date.now() - 79200000).toISOString(), source: 'Bleeding Cool', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb24', headline: 'Dark Horse Comics sold to new ownership group', url: 'https://comicsbeat.com', published_at: new Date(Date.now() - 82800000).toISOString(), source: 'The Beat', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb25', headline: 'Invincible animated series season 3 production underway', url: 'https://ign.com', published_at: new Date(Date.now() - 86400000).toISOString(), source: 'IGN', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb26', headline: 'Comic book printing costs rise 15% due to paper shortage', url: 'https://cbr.com', published_at: new Date(Date.now() - 90000000).toISOString(), source: 'CBR', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb27', headline: 'Rare variant covers drive modern comic speculation wave', url: 'https://heritage.com', published_at: new Date(Date.now() - 93600000).toISOString(), source: 'Heritage Auctions', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb28', headline: 'Green Lantern movie reboot enters active development', url: 'https://variety.com', published_at: new Date(Date.now() - 97200000).toISOString(), source: 'Variety', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb29', headline: 'CGC announces new grading facility to reduce turnaround times', url: 'https://cgccomics.com', published_at: new Date(Date.now() - 100800000).toISOString(), source: 'CGC Comics', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb30', headline: 'Copper Age comics emerging as next hot investment category', url: 'https://newsarama.com', published_at: new Date(Date.now() - 104400000).toISOString(), source: 'Newsarama', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb31', headline: 'Justice League Unlimited animated revival announced', url: 'https://ign.com', published_at: new Date(Date.now() - 108000000).toISOString(), source: 'IGN', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb32', headline: 'Sandman Netflix series greenlit for season 3', url: 'https://variety.com', published_at: new Date(Date.now() - 111600000).toISOString(), source: 'Variety', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb33', headline: 'Alex Ross retrospective exhibit opens at Smithsonian', url: 'https://comicsbeat.com', published_at: new Date(Date.now() - 115200000).toISOString(), source: 'The Beat', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb34', headline: 'Moon Knight Disney+ special draws record viewership', url: 'https://cbr.com', published_at: new Date(Date.now() - 118800000).toISOString(), source: 'CBR', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb35', headline: 'Incredible Hulk #1 auction estimate exceeds $600K', url: 'https://heritage.com', published_at: new Date(Date.now() - 122400000).toISOString(), source: 'Heritage Auctions', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb36', headline: 'DC Universe streaming adds classic animated content', url: 'https://newsarama.com', published_at: new Date(Date.now() - 126000000).toISOString(), source: 'Newsarama', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb37', headline: 'Marvel Secret Wars crossover event announced for 2026', url: 'https://ign.com', published_at: new Date(Date.now() - 129600000).toISOString(), source: 'IGN', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb38', headline: 'Comic shop closures down 20% year over year', url: 'https://comicsbeat.com', published_at: new Date(Date.now() - 133200000).toISOString(), source: 'The Beat', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb39', headline: 'Hellboy creator Mike Mignola announces new project', url: 'https://bleedingcool.com', published_at: new Date(Date.now() - 136800000).toISOString(), source: 'Bleeding Cool', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb40', headline: 'Newsstand edition premium grows to 3x direct market', url: 'https://cgccomics.com', published_at: new Date(Date.now() - 140400000).toISOString(), source: 'CGC Comics', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb41', headline: 'Captain America Brave New World trailer breaks records', url: 'https://variety.com', published_at: new Date(Date.now() - 144000000).toISOString(), source: 'Variety', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb42', headline: 'Independent publishers see 30% sales growth in 2024', url: 'https://cbr.com', published_at: new Date(Date.now() - 147600000).toISOString(), source: 'CBR', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb43', headline: 'Tales of Suspense #39 Iron Man debut hits $400K milestone', url: 'https://heritage.com', published_at: new Date(Date.now() - 151200000).toISOString(), source: 'Heritage Auctions', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb44', headline: 'Blade movie production begins in Atlanta', url: 'https://ign.com', published_at: new Date(Date.now() - 154800000).toISOString(), source: 'IGN', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb45', headline: 'Digital comics sales plateau as print resurges', url: 'https://newsarama.com', published_at: new Date(Date.now() - 158400000).toISOString(), source: 'Newsarama', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb46', headline: 'Saga graphic novel collection tops bestseller lists', url: 'https://comicsbeat.com', published_at: new Date(Date.now() - 162000000).toISOString(), source: 'The Beat', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb47', headline: 'Spider-Gwen solo film enters development at Sony', url: 'https://variety.com', published_at: new Date(Date.now() - 165600000).toISOString(), source: 'Variety', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb48', headline: 'Swamp Thing HBO series casts lead role', url: 'https://bleedingcool.com', published_at: new Date(Date.now() - 169200000).toISOString(), source: 'Bleeding Cool', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb49', headline: 'Giant-Size X-Men #1 sales volume increases 25%', url: 'https://cgccomics.com', published_at: new Date(Date.now() - 172800000).toISOString(), source: 'CGC Comics', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb50', headline: 'Free Comic Book Day 2025 titles announced', url: 'https://cbr.com', published_at: new Date(Date.now() - 176400000).toISOString(), source: 'CBR', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb51', headline: 'Wonder Woman relaunches with new creative direction', url: 'https://newsarama.com', published_at: new Date(Date.now() - 180000000).toISOString(), source: 'Newsarama', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb52', headline: 'Daredevil Born Again Disney+ series reveals first look', url: 'https://ign.com', published_at: new Date(Date.now() - 183600000).toISOString(), source: 'IGN', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb53', headline: 'Silver Surfer CGC 9.8 copies become increasingly scarce', url: 'https://cgccomics.com', published_at: new Date(Date.now() - 187200000).toISOString(), source: 'CGC Comics', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb54', headline: 'Boom Studios announces major creator acquisitions', url: 'https://bleedingcool.com', published_at: new Date(Date.now() - 190800000).toISOString(), source: 'Bleeding Cool', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb55', headline: 'Journey Into Mystery #83 Thor debut breaks $300K', url: 'https://heritage.com', published_at: new Date(Date.now() - 194400000).toISOString(), source: 'Heritage Auctions', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb56', headline: 'Black Panther ongoing series celebrates milestone issue', url: 'https://cbr.com', published_at: new Date(Date.now() - 198000000).toISOString(), source: 'CBR', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb57', headline: 'Valiant Comics announces relaunch under new management', url: 'https://comicsbeat.com', published_at: new Date(Date.now() - 201600000).toISOString(), source: 'The Beat', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb58', headline: 'Thunderbolts movie cast photo reveals team lineup', url: 'https://variety.com', published_at: new Date(Date.now() - 205200000).toISOString(), source: 'Variety', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb59', headline: 'Golden Age Captain America Comics #1 market analysis', url: 'https://newsarama.com', published_at: new Date(Date.now() - 208800000).toISOString(), source: 'Newsarama', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb60', headline: 'Static Shock animated series revival in development', url: 'https://ign.com', published_at: new Date(Date.now() - 212400000).toISOString(), source: 'IGN', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb61', headline: 'Flash #123 Flash of Two Worlds keys remain hot', url: 'https://cgccomics.com', published_at: new Date(Date.now() - 216000000).toISOString(), source: 'CGC Comics', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb62', headline: 'Archie Comics introduces new horror imprint', url: 'https://bleedingcool.com', published_at: new Date(Date.now() - 219600000).toISOString(), source: 'Bleeding Cool', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb63', headline: 'X-Force movie finally gets production greenlight', url: 'https://variety.com', published_at: new Date(Date.now() - 223200000).toISOString(), source: 'Variety', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb64', headline: 'Wolverine limited series #1 sees renewed collector interest', url: 'https://heritage.com', published_at: new Date(Date.now() - 226800000).toISOString(), source: 'Heritage Auctions', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb65', headline: 'Superman Red Son animated film sequel announced', url: 'https://cbr.com', published_at: new Date(Date.now() - 230400000).toISOString(), source: 'CBR', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb66', headline: 'Comic pressing services see 40% increase in demand', url: 'https://newsarama.com', published_at: new Date(Date.now() - 234000000).toISOString(), source: 'Newsarama', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb67', headline: 'Peacemaker season 2 production wraps with extended order', url: 'https://ign.com', published_at: new Date(Date.now() - 237600000).toISOString(), source: 'IGN', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb68', headline: 'Amazing Spider-Man #300 Venom first appearance reaches $50K', url: 'https://cgccomics.com', published_at: new Date(Date.now() - 241200000).toISOString(), source: 'CGC Comics', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb69', headline: 'IDW Publishing restructures after acquisition', url: 'https://comicsbeat.com', published_at: new Date(Date.now() - 244800000).toISOString(), source: 'The Beat', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb70', headline: 'Aquaman 2 underperforms but comics interest spikes', url: 'https://variety.com', published_at: new Date(Date.now() - 248400000).toISOString(), source: 'Variety', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb71', headline: 'Batman The Killing Joke anniversary edition announced', url: 'https://bleedingcool.com', published_at: new Date(Date.now() - 252000000).toISOString(), source: 'Bleeding Cool', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb72', headline: 'Strange Tales #110 Doctor Strange debut market update', url: 'https://heritage.com', published_at: new Date(Date.now() - 255600000).toISOString(), source: 'Heritage Auctions', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb73', headline: 'Punisher MAX series returns with mature content label', url: 'https://cbr.com', published_at: new Date(Date.now() - 259200000).toISOString(), source: 'CBR', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb74', headline: 'Shazam comics see boost after movie release', url: 'https://newsarama.com', published_at: new Date(Date.now() - 262800000).toISOString(), source: 'Newsarama', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb75', headline: 'What If animated series renewed for third season', url: 'https://ign.com', published_at: new Date(Date.now() - 266400000).toISOString(), source: 'IGN', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb76', headline: 'Showcase #4 Flash first appearance hits auction block', url: 'https://cgccomics.com', published_at: new Date(Date.now() - 270000000).toISOString(), source: 'CGC Comics', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb77', headline: 'Oni Press merges with Lion Forge to form larger publisher', url: 'https://comicsbeat.com', published_at: new Date(Date.now() - 273600000).toISOString(), source: 'The Beat', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb78', headline: 'Vision and Scarlet Witch Disney+ spinoff confirmed', url: 'https://variety.com', published_at: new Date(Date.now() - 277200000).toISOString(), source: 'Variety', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb79', headline: 'EC Comics horror reprints gain new collector following', url: 'https://bleedingcool.com', published_at: new Date(Date.now() - 280800000).toISOString(), source: 'Bleeding Cool', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb80', headline: 'Avengers #4 Captain America revival issue market report', url: 'https://heritage.com', published_at: new Date(Date.now() - 284400000).toISOString(), source: 'Heritage Auctions', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb81', headline: 'Ghost Rider relaunch features new host character', url: 'https://cbr.com', published_at: new Date(Date.now() - 288000000).toISOString(), source: 'CBR', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb82', headline: 'Legion of Super-Heroes animated series in development', url: 'https://newsarama.com', published_at: new Date(Date.now() - 291600000).toISOString(), source: 'Newsarama', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb83', headline: 'She-Hulk Disney+ series gets positive renewal signals', url: 'https://ign.com', published_at: new Date(Date.now() - 295200000).toISOString(), source: 'IGN', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb84', headline: 'Brave and the Bold #28 JLA first appearance analysis', url: 'https://cgccomics.com', published_at: new Date(Date.now() - 298800000).toISOString(), source: 'CGC Comics', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb85', headline: 'Webtoons platform expands print publication program', url: 'https://comicsbeat.com', published_at: new Date(Date.now() - 302400000).toISOString(), source: 'The Beat', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb86', headline: 'Batgirl movie officially cancelled by Warner Bros', url: 'https://variety.com', published_at: new Date(Date.now() - 306000000).toISOString(), source: 'Variety', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb87', headline: 'Tales to Astonish #27 Ant-Man debut prices surge', url: 'https://bleedingcool.com', published_at: new Date(Date.now() - 309600000).toISOString(), source: 'Bleeding Cool', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb88', headline: 'World Record Price for Action Comics #1 certified 9.0', url: 'https://heritage.com', published_at: new Date(Date.now() - 313200000).toISOString(), source: 'Heritage Auctions', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb89', headline: 'Cloak and Dagger comic revival announced by Marvel', url: 'https://cbr.com', published_at: new Date(Date.now() - 316800000).toISOString(), source: 'CBR', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb90', headline: 'Blue Beetle comics see post-movie collector surge', url: 'https://newsarama.com', published_at: new Date(Date.now() - 320400000).toISOString(), source: 'Newsarama', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb91', headline: 'Echo Disney+ series launches to strong ratings', url: 'https://ign.com', published_at: new Date(Date.now() - 324000000).toISOString(), source: 'IGN', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb92', headline: 'X-Men #1 1963 high grade copies reach six figures', url: 'https://cgccomics.com', published_at: new Date(Date.now() - 327600000).toISOString(), source: 'CGC Comics', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb93', headline: 'Scout Comics IPO raises $20M for expansion', url: 'https://comicsbeat.com', published_at: new Date(Date.now() - 331200000).toISOString(), source: 'The Beat', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb94', headline: 'James Gunn reveals DCU Phase 1 full slate', url: 'https://variety.com', published_at: new Date(Date.now() - 334800000).toISOString(), source: 'Variety', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb95', headline: 'Teenage Mutant Ninja Turtles #1 Eastman signed copies premium', url: 'https://bleedingcool.com', published_at: new Date(Date.now() - 338400000).toISOString(), source: 'Bleeding Cool', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb96', headline: 'Marvel Premiere #15 Iron Fist first appearance trending', url: 'https://heritage.com', published_at: new Date(Date.now() - 342000000).toISOString(), source: 'Heritage Auctions', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb97', headline: 'New Warriors series relaunches with classic roster', url: 'https://cbr.com', published_at: new Date(Date.now() - 345600000).toISOString(), source: 'CBR', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb98', headline: 'Teen Titans Go animated movie sequel announced', url: 'https://newsarama.com', published_at: new Date(Date.now() - 349200000).toISOString(), source: 'Newsarama', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb99', headline: 'Agatha All Along Disney+ series reveals trailer', url: 'https://ign.com', published_at: new Date(Date.now() - 352800000).toISOString(), source: 'IGN', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb100', headline: 'Green Lantern #76 Neal Adams run keys hit new highs', url: 'https://cgccomics.com', published_at: new Date(Date.now() - 356400000).toISOString(), source: 'CGC Comics', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb101', headline: 'AWA Studios expands distribution deal with major retailer', url: 'https://comicsbeat.com', published_at: new Date(Date.now() - 360000000).toISOString(), source: 'The Beat', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb102', headline: 'Superman Legacy casting updates dominate fan discussions', url: 'https://variety.com', published_at: new Date(Date.now() - 363600000).toISOString(), source: 'Variety', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb103', headline: 'House of Secrets #92 Swamp Thing first appearance analysis', url: 'https://bleedingcool.com', published_at: new Date(Date.now() - 367200000).toISOString(), source: 'Bleeding Cool', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb104', headline: 'Fantastic Four #48 Galactus Silver Surfer keys soaring', url: 'https://heritage.com', published_at: new Date(Date.now() - 370800000).toISOString(), source: 'Heritage Auctions', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb105', headline: 'Power Pack comic revival teased by Marvel editor', url: 'https://cbr.com', published_at: new Date(Date.now() - 374400000).toISOString(), source: 'CBR', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb106', headline: 'Young Justice animated series fans campaign for revival', url: 'https://newsarama.com', published_at: new Date(Date.now() - 378000000).toISOString(), source: 'Newsarama', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb107', headline: 'Loki season 3 possibility discussed by Disney executives', url: 'https://ign.com', published_at: new Date(Date.now() - 381600000).toISOString(), source: 'IGN', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb108', headline: 'Marvel Spotlight #5 Ghost Rider debut market update', url: 'https://cgccomics.com', published_at: new Date(Date.now() - 385200000).toISOString(), source: 'CGC Comics', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb109', headline: 'Top Shelf Productions celebrates 25th anniversary', url: 'https://comicsbeat.com', published_at: new Date(Date.now() - 388800000).toISOString(), source: 'The Beat', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb110', headline: 'Creature Commandos animated series premiere date revealed', url: 'https://variety.com', published_at: new Date(Date.now() - 392400000).toISOString(), source: 'Variety', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb111', headline: 'Werewolf By Night #32 Moon Knight first appearance rising', url: 'https://bleedingcool.com', published_at: new Date(Date.now() - 396000000).toISOString(), source: 'Bleeding Cool', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb112', headline: 'Incredible Hulk #181 Wolverine debut breaks records again', url: 'https://heritage.com', published_at: new Date(Date.now() - 399600000).toISOString(), source: 'Heritage Auctions', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb113', headline: 'Sentinel series explores mutant persecution themes', url: 'https://cbr.com', published_at: new Date(Date.now() - 403200000).toISOString(), source: 'CBR', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb114', headline: 'Harley Quinn animated series season 5 confirmed', url: 'https://newsarama.com', published_at: new Date(Date.now() - 406800000).toISOString(), source: 'Newsarama', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb115', headline: 'Secret Invasion Disney+ series finale draws criticism', url: 'https://ign.com', published_at: new Date(Date.now() - 410400000).toISOString(), source: 'IGN', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb116', headline: 'New Teen Titans #2 first Deathstroke trending upward', url: 'https://cgccomics.com', published_at: new Date(Date.now() - 414000000).toISOString(), source: 'CGC Comics', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb117', headline: 'Fantagraphics announces major archival reprint project', url: 'https://comicsbeat.com', published_at: new Date(Date.now() - 417600000).toISOString(), source: 'The Beat', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb118', headline: 'The Batman Part II production timeline revealed', url: 'https://variety.com', published_at: new Date(Date.now() - 421200000).toISOString(), source: 'Variety', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb119', headline: 'Iron Man #55 Thanos first appearance market analysis', url: 'https://bleedingcool.com', published_at: new Date(Date.now() - 424800000).toISOString(), source: 'Bleeding Cool', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb120', headline: 'Marvel Super Heroes #18 Guardians first appearance soars', url: 'https://heritage.com', published_at: new Date(Date.now() - 428400000).toISOString(), source: 'Heritage Auctions', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb121', headline: 'Alpha Flight returns with all-new series launch', url: 'https://cbr.com', published_at: new Date(Date.now() - 432000000).toISOString(), source: 'CBR', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb122', headline: 'Batman Caped Crusader animated series premiere dates set', url: 'https://newsarama.com', published_at: new Date(Date.now() - 435600000).toISOString(), source: 'Newsarama', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb123', headline: 'Ironheart Disney+ series reveals full cast lineup', url: 'https://ign.com', published_at: new Date(Date.now() - 439200000).toISOString(), source: 'IGN', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb124', headline: 'Eternals #1 1976 run keys see renewed interest', url: 'https://cgccomics.com', published_at: new Date(Date.now() - 442800000).toISOString(), source: 'CGC Comics', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb125', headline: 'Aftershock Comics signs major creator exclusive deals', url: 'https://comicsbeat.com', published_at: new Date(Date.now() - 446400000).toISOString(), source: 'The Beat', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb126', headline: 'Joker 2 Folie a Deux production wraps principal photography', url: 'https://variety.com', published_at: new Date(Date.now() - 450000000).toISOString(), source: 'Variety', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb127', headline: 'Daredevil #1 1964 run high grades increasingly rare', url: 'https://bleedingcool.com', published_at: new Date(Date.now() - 453600000).toISOString(), source: 'Bleeding Cool', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb128', headline: 'Ms Marvel #1 1977 Kamala speculation drives prices', url: 'https://heritage.com', published_at: new Date(Date.now() - 457200000).toISOString(), source: 'Heritage Auctions', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb129', headline: 'Excalibur series revival teased with mystery creative team', url: 'https://cbr.com', published_at: new Date(Date.now() - 460800000).toISOString(), source: 'CBR', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb130', headline: 'Doom Patrol Max series announced for mature readers', url: 'https://newsarama.com', published_at: new Date(Date.now() - 464400000).toISOString(), source: 'Newsarama', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb131', headline: 'Fantastic Four MCU casting rumors dominate headlines', url: 'https://ign.com', published_at: new Date(Date.now() - 468000000).toISOString(), source: 'IGN', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb132', headline: 'All-Star Comics #8 Wonder Woman origin approaching $1M', url: 'https://cgccomics.com', published_at: new Date(Date.now() - 471600000).toISOString(), source: 'CGC Comics', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb133', headline: 'Drawn and Quarterly celebrates milestone anniversary', url: 'https://comicsbeat.com', published_at: new Date(Date.now() - 475200000).toISOString(), source: 'The Beat', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb134', headline: 'Deadpool and Wolverine breaks box office records opening week', url: 'https://variety.com', published_at: new Date(Date.now() - 478800000).toISOString(), source: 'Variety', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb135', headline: 'Sub-Mariner #1 1968 series keys gain collector momentum', url: 'https://bleedingcool.com', published_at: new Date(Date.now() - 482400000).toISOString(), source: 'Bleeding Cool', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb136', headline: 'Hero for Hire #1 Luke Cage debut market update released', url: 'https://heritage.com', published_at: new Date(Date.now() - 486000000).toISOString(), source: 'Heritage Auctions', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb137', headline: 'Runaways comic revival announced with original creator', url: 'https://cbr.com', published_at: new Date(Date.now() - 489600000).toISOString(), source: 'CBR', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb138', headline: 'My Adventures with Superman season 3 officially ordered', url: 'https://newsarama.com', published_at: new Date(Date.now() - 493200000).toISOString(), source: 'Newsarama', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb139', headline: 'Armor Wars Disney+ series converts to theatrical film', url: 'https://ign.com', published_at: new Date(Date.now() - 496800000).toISOString(), source: 'IGN', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb140', headline: 'Captain Marvel #1 1968 first solo series climbing steadily', url: 'https://cgccomics.com', published_at: new Date(Date.now() - 500400000).toISOString(), source: 'CGC Comics', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb141', headline: 'First Second Books expands young adult graphic novel line', url: 'https://comicsbeat.com', published_at: new Date(Date.now() - 504000000).toISOString(), source: 'The Beat', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb142', headline: 'The Flash movie final box office numbers disappoint WB', url: 'https://variety.com', published_at: new Date(Date.now() - 507600000).toISOString(), source: 'Variety', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb143', headline: 'Nick Fury Agent of SHIELD #1 Steranko art keys rising', url: 'https://bleedingcool.com', published_at: new Date(Date.now() - 511200000).toISOString(), source: 'Bleeding Cool', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb144', headline: 'Silver Age Hawkman #1 1964 grades command premium', url: 'https://heritage.com', published_at: new Date(Date.now() - 514800000).toISOString(), source: 'Heritage Auctions', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb145', headline: 'Squadron Supreme MAX revival announced with mature rating', url: 'https://cbr.com', published_at: new Date(Date.now() - 518400000).toISOString(), source: 'CBR', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb146', headline: 'Justice League Unlimited streaming rights acquired', url: 'https://newsarama.com', published_at: new Date(Date.now() - 522000000).toISOString(), source: 'Newsarama', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb147', headline: 'Nova Corps Disney+ series enters active development', url: 'https://ign.com', published_at: new Date(Date.now() - 525600000).toISOString(), source: 'IGN', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb148', headline: 'Tomb of Dracula #10 Blade first appearance analysis', url: 'https://cgccomics.com', published_at: new Date(Date.now() - 529200000).toISOString(), source: 'CGC Comics', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb149', headline: 'Scholastic Graphix expands book fair distribution', url: 'https://comicsbeat.com', published_at: new Date(Date.now() - 532800000).toISOString(), source: 'The Beat', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb150', headline: 'Kraven the Hunter Sony film release date postponed', url: 'https://variety.com', published_at: new Date(Date.now() - 536400000).toISOString(), source: 'Variety', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb151', headline: 'Doctor Strange #1 1968 Bronze Age keys trending', url: 'https://bleedingcool.com', published_at: new Date(Date.now() - 540000000).toISOString(), source: 'Bleeding Cool', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb152', headline: 'Thor #337 Beta Ray Bill first appearance market update', url: 'https://heritage.com', published_at: new Date(Date.now() - 543600000).toISOString(), source: 'Heritage Auctions', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb153', headline: 'Morbius comic keys remain steady despite movie failure', url: 'https://cbr.com', published_at: new Date(Date.now() - 547200000).toISOString(), source: 'CBR', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb154', headline: 'DC Animated Universe collection coming to streaming', url: 'https://newsarama.com', published_at: new Date(Date.now() - 550800000).toISOString(), source: 'Newsarama', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb155', headline: 'World War Hulk movie speculation heats up after She-Hulk', url: 'https://ign.com', published_at: new Date(Date.now() - 554400000).toISOString(), source: 'IGN', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb156', headline: 'Adventure Comics #247 Legion first appearance benchmark', url: 'https://cgccomics.com', published_at: new Date(Date.now() - 558000000).toISOString(), source: 'CGC Comics', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb157', headline: 'Rebellion Publishing acquires new comic imprint', url: 'https://comicsbeat.com', published_at: new Date(Date.now() - 561600000).toISOString(), source: 'The Beat', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb158', headline: 'Ant-Man and the Wasp Quantumania home release sales strong', url: 'https://variety.com', published_at: new Date(Date.now() - 565200000).toISOString(), source: 'Variety', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb159', headline: 'Amazing Spider-Man #194 first Black Cat market report', url: 'https://bleedingcool.com', published_at: new Date(Date.now() - 568800000).toISOString(), source: 'Bleeding Cool', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb160', headline: 'Supergirl Woman of Tomorrow box set announced', url: 'https://heritage.com', published_at: new Date(Date.now() - 572400000).toISOString(), source: 'Heritage Auctions', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb161', headline: 'Thundercats comic revival launches with new publisher', url: 'https://cbr.com', published_at: new Date(Date.now() - 576000000).toISOString(), source: 'CBR', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb162', headline: 'Supergirl HBO Max series casting begins', url: 'https://newsarama.com', published_at: new Date(Date.now() - 579600000).toISOString(), source: 'Newsarama', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb163', headline: 'Midnight Sons Disney+ team-up movie enters development', url: 'https://ign.com', published_at: new Date(Date.now() - 583200000).toISOString(), source: 'IGN', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb164', headline: 'Green Arrow #1 1983 series keys attracting speculation', url: 'https://cgccomics.com', published_at: new Date(Date.now() - 586800000).toISOString(), source: 'CGC Comics', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb165', headline: 'VIZ Media expands simultaneous manga digital releases', url: 'https://comicsbeat.com', published_at: new Date(Date.now() - 590400000).toISOString(), source: 'The Beat', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb166', headline: 'Sony Spider-Man Universe future uncertain after Madame Web', url: 'https://variety.com', published_at: new Date(Date.now() - 594000000).toISOString(), source: 'Variety', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb167', headline: 'Fantastic Four #52 Black Panther debut benchmark update', url: 'https://bleedingcool.com', published_at: new Date(Date.now() - 597600000).toISOString(), source: 'Bleeding Cool', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb168', headline: 'Secret Wars #8 black costume Spider-Man keys rising', url: 'https://heritage.com', published_at: new Date(Date.now() - 601200000).toISOString(), source: 'Heritage Auctions', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb169', headline: 'West Coast Avengers series revival announced', url: 'https://cbr.com', published_at: new Date(Date.now() - 604800000).toISOString(), source: 'CBR', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb170', headline: 'Blue Beetle HBO Max series reportedly in early development', url: 'https://newsarama.com', published_at: new Date(Date.now() - 608400000).toISOString(), source: 'Newsarama', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb171', headline: 'Hawkeye Disney+ special announced for holiday season', url: 'https://ign.com', published_at: new Date(Date.now() - 612000000).toISOString(), source: 'IGN', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb172', headline: 'All-American Comics #16 Green Lantern origin analysis', url: 'https://cgccomics.com', published_at: new Date(Date.now() - 615600000).toISOString(), source: 'CGC Comics', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb173', headline: 'Kodansha Comics announces major license acquisitions', url: 'https://comicsbeat.com', published_at: new Date(Date.now() - 619200000).toISOString(), source: 'The Beat', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb174', headline: 'Guardians of the Galaxy Vol 3 home media sales exceed projections', url: 'https://variety.com', published_at: new Date(Date.now() - 622800000).toISOString(), source: 'Variety', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb175', headline: 'Amazing Spider-Man #129 Punisher debut market trending', url: 'https://bleedingcool.com', published_at: new Date(Date.now() - 626400000).toISOString(), source: 'Bleeding Cool', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb176', headline: 'New Mutants #87 Cable first appearance price stability', url: 'https://heritage.com', published_at: new Date(Date.now() - 630000000).toISOString(), source: 'Heritage Auctions', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb177', headline: 'Doom Patrol animated spinoff in consideration', url: 'https://cbr.com', published_at: new Date(Date.now() - 633600000).toISOString(), source: 'CBR', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb178', headline: 'Titans live-action series final season wrap announced', url: 'https://newsarama.com', published_at: new Date(Date.now() - 637200000).toISOString(), source: 'Newsarama', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb179', headline: 'Avengers 5 and Secret Wars updates from Marvel Studios', url: 'https://ign.com', published_at: new Date(Date.now() - 640800000).toISOString(), source: 'IGN', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb180', headline: 'Showcase #22 Green Lantern Hal Jordan origin keys valued', url: 'https://cgccomics.com', published_at: new Date(Date.now() - 644400000).toISOString(), source: 'CGC Comics', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb181', headline: 'Yen Press expands light novel to comic adaptations', url: 'https://comicsbeat.com', published_at: new Date(Date.now() - 648000000).toISOString(), source: 'The Beat', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb182', headline: 'Marvels movie adaptation discussed by Disney leadership', url: 'https://variety.com', published_at: new Date(Date.now() - 651600000).toISOString(), source: 'Variety', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb183', headline: 'Uncanny X-Men #266 Gambit first appearance climbing', url: 'https://bleedingcool.com', published_at: new Date(Date.now() - 655200000).toISOString(), source: 'Bleeding Cool', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb184', headline: 'Sensation Comics #1 Wonder Woman Golden Age keys analyzed', url: 'https://heritage.com', published_at: new Date(Date.now() - 658800000).toISOString(), source: 'Heritage Auctions', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb185', headline: 'Moon Girl and Devil Dinosaur renewed for season 3', url: 'https://cbr.com', published_at: new Date(Date.now() - 662400000).toISOString(), source: 'CBR', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb186', headline: 'Stargirl legacy continues with Justice Society focus', url: 'https://newsarama.com', published_at: new Date(Date.now() - 666000000).toISOString(), source: 'Newsarama', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb187', headline: 'Marvel Studios Phase 6 timeline and slate revealed', url: 'https://ign.com', published_at: new Date(Date.now() - 669600000).toISOString(), source: 'IGN', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb188', headline: 'Batman #357 first Jason Todd Robin market report', url: 'https://cgccomics.com', published_at: new Date(Date.now() - 673200000).toISOString(), source: 'CGC Comics', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb189', headline: 'European comic publishers expand US distribution', url: 'https://comicsbeat.com', published_at: new Date(Date.now() - 676800000).toISOString(), source: 'The Beat', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb190', headline: 'Blade reboot director change impacts production schedule', url: 'https://variety.com', published_at: new Date(Date.now() - 680400000).toISOString(), source: 'Variety', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb191', headline: 'Spawn #1 McFarlane classic approaches anniversary milestone', url: 'https://bleedingcool.com', published_at: new Date(Date.now() - 684000000).toISOString(), source: 'Bleeding Cool', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb192', headline: 'X-Men #1 1991 Jim Lee cover remains top modern key', url: 'https://heritage.com', published_at: new Date(Date.now() - 687600000).toISOString(), source: 'Heritage Auctions', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb193', headline: 'Champions teenage superhero team returns with relaunch', url: 'https://cbr.com', published_at: new Date(Date.now() - 691200000).toISOString(), source: 'CBR', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb194', headline: 'DC Universe streaming app undergoes major revamp', url: 'https://newsarama.com', published_at: new Date(Date.now() - 694800000).toISOString(), source: 'Newsarama', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb195', headline: 'X-Men MCU integration timeline finally confirmed', url: 'https://ign.com', published_at: new Date(Date.now() - 698400000).toISOString(), source: 'IGN', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb196', headline: 'Detective Comics #359 Batgirl origin issue market update', url: 'https://cgccomics.com', published_at: new Date(Date.now() - 702000000).toISOString(), source: 'CGC Comics', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb197', headline: 'Tokyopop returns with new manga publishing slate', url: 'https://comicsbeat.com', published_at: new Date(Date.now() - 705600000).toISOString(), source: 'The Beat', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb198', headline: 'Madame Web Sony film opens to disappointing reviews', url: 'https://variety.com', published_at: new Date(Date.now() - 709200000).toISOString(), source: 'Variety', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb199', headline: 'Amazing Spider-Man #252 black costume debut keys soaring', url: 'https://bleedingcool.com', published_at: new Date(Date.now() - 712800000).toISOString(), source: 'Bleeding Cool', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED:   { id: 'fb200', headline: 'Crisis on Infinite Earths #7 Supergirl death issue benchmark', url: 'https://heritage.com', published_at: new Date(Date.now() - 716400000).toISOString(), source: 'Heritage Auctions', description: null, image_url: null, fetched_at: new Date().toISOString() },
// DISABLED: ];
// DISABLED: 
// DISABLED: class NewsDataService {
// DISABLED:   private cache: StoredNewsItem[] = [...FALLBACK_NEWS];
// DISABLED:   private lastFetch: Date | null = null;
// DISABLED:   private isFetching = false;
// DISABLED: 
// DISABLED:   async fetchFromNewsData(query: string, nextPage?: string): Promise<NewsDataResponse | null> {
// DISABLED:     if (!newsDataApiKey) {
// DISABLED:       console.warn('NEWSDATA_API_KEY not configured');
// DISABLED:       return null;
// DISABLED:     }
// DISABLED: 
// DISABLED:     try {
// DISABLED:       let url = `https://newsdata.io/api/1/news?apikey=${newsDataApiKey}&q=${encodeURIComponent(query)}&language=en&category=entertainment`;
// DISABLED:       
// DISABLED:       if (nextPage) {
// DISABLED:         url += `&page=${nextPage}`;
// DISABLED:       }
// DISABLED: 
// DISABLED:       const response = await fetch(url);
// DISABLED:       
// DISABLED:       if (!response.ok) {
// DISABLED:         const errorText = await response.text();
// DISABLED:         console.error('NewsData API error:', response.status, errorText);
// DISABLED:         return null;
// DISABLED:       }
// DISABLED: 
// DISABLED:       return await response.json();
// DISABLED:     } catch (error) {
// DISABLED:       console.error('Failed to fetch from NewsData:', error);
// DISABLED:       return null;
// DISABLED:     }
// DISABLED:   }
// DISABLED: 
// DISABLED:   async fetchFromDomains(): Promise<NewsDataResponse | null> {
// DISABLED:     if (!newsDataApiKey) {
// DISABLED:       console.warn('NEWSDATA_API_KEY not configured');
// DISABLED:       return null;
// DISABLED:     }
// DISABLED: 
// DISABLED:     try {
// DISABLED:       const domains = COMIC_DOMAINS.slice(0, 5).join(',');
// DISABLED:       const url = `https://newsdata.io/api/1/news?apikey=${newsDataApiKey}&domain=${domains}&language=en`;
// DISABLED: 
// DISABLED:       const response = await fetch(url);
// DISABLED:       
// DISABLED:       if (!response.ok) {
// DISABLED:         const errorText = await response.text();
// DISABLED:         console.error('NewsData API domain error:', response.status, errorText);
// DISABLED:         return null;
// DISABLED:       }
// DISABLED: 
// DISABLED:       return await response.json();
// DISABLED:     } catch (error) {
// DISABLED:       console.error('Failed to fetch from NewsData domains:', error);
// DISABLED:       return null;
// DISABLED:     }
// DISABLED:   }
// DISABLED: 
// DISABLED:   async fetchAllComicNews(): Promise<StoredNewsItem[]> {
// DISABLED:     if (this.isFetching) {
// DISABLED:       console.log('Already fetching news, returning cache');
// DISABLED:       return this.cache;
// DISABLED:     }
// DISABLED: 
// DISABLED:     this.isFetching = true;
// DISABLED:     const allNews: Map<string, StoredNewsItem> = new Map();
// DISABLED:     const now = new Date().toISOString();
// DISABLED: 
// DISABLED:     try {
// DISABLED:       for (const keyword of COMIC_KEYWORDS.slice(0, 6)) {
// DISABLED:         console.log(`Fetching news for keyword: ${keyword}`);
// DISABLED:         
// DISABLED:         let response = await this.fetchFromNewsData(keyword);
// DISABLED:         let pageCount = 0;
// DISABLED:         const maxPages = 3;
// DISABLED: 
// DISABLED:         while (response?.results && pageCount < maxPages) {
// DISABLED:           for (const article of response.results) {
// DISABLED:             if (!allNews.has(article.article_id)) {
// DISABLED:               allNews.set(article.article_id, {
// DISABLED:                 id: article.article_id,
// DISABLED:                 headline: article.title,
// DISABLED:                 url: article.link,
// DISABLED:                 published_at: article.pubDate,
// DISABLED:                 source: article.source_name || article.source_id || 'Unknown',
// DISABLED:                 description: article.description,
// DISABLED:                 image_url: article.image_url,
// DISABLED:                 fetched_at: now
// DISABLED:               });
// DISABLED:             }
// DISABLED:           }
// DISABLED: 
// DISABLED:           if (response.nextPage && pageCount < maxPages - 1) {
// DISABLED:             await new Promise(resolve => setTimeout(resolve, 250));
// DISABLED:             response = await this.fetchFromNewsData(keyword, response.nextPage);
// DISABLED:             pageCount++;
// DISABLED:           } else {
// DISABLED:             break;
// DISABLED:           }
// DISABLED:         }
// DISABLED: 
// DISABLED:         await new Promise(resolve => setTimeout(resolve, 300));
// DISABLED:         
// DISABLED:         if (allNews.size >= 200) {
// DISABLED:           console.log('Reached 200+ articles, stopping fetch');
// DISABLED:           break;
// DISABLED:         }
// DISABLED:       }
// DISABLED: 
// DISABLED:       console.log(`Fetching from comic domains...`);
// DISABLED:       const domainResponse = await this.fetchFromDomains();
// DISABLED:       if (domainResponse?.results) {
// DISABLED:         for (const article of domainResponse.results) {
// DISABLED:           if (!allNews.has(article.article_id)) {
// DISABLED:             allNews.set(article.article_id, {
// DISABLED:               id: article.article_id,
// DISABLED:               headline: article.title,
// DISABLED:               url: article.link,
// DISABLED:               published_at: article.pubDate,
// DISABLED:               source: article.source_name || article.source_id || 'Unknown',
// DISABLED:               description: article.description,
// DISABLED:               image_url: article.image_url,
// DISABLED:               fetched_at: now
// DISABLED:             });
// DISABLED:           }
// DISABLED:         }
// DISABLED:       }
// DISABLED: 
// DISABLED:       const fetchedNews = Array.from(allNews.values());
// DISABLED:       
// DISABLED:       if (fetchedNews.length > 0) {
// DISABLED:         this.cache = fetchedNews;
// DISABLED:         this.lastFetch = new Date();
// DISABLED:         console.log(`Fetched ${this.cache.length} total news articles`);
// DISABLED:         await this.storeInSupabase(this.cache);
// DISABLED:       } else {
// DISABLED:         console.log(`NewsData.io returned 0 articles, keeping ${this.cache.length} fallback items`);
// DISABLED:       }
// DISABLED: 
// DISABLED:       return this.cache;
// DISABLED:     } catch (error) {
// DISABLED:       console.error('Error in fetchAllComicNews:', error);
// DISABLED:       return this.cache;
// DISABLED:     } finally {
// DISABLED:       this.isFetching = false;
// DISABLED:     }
// DISABLED:   }
// DISABLED: 
// DISABLED:   async storeInSupabase(news: StoredNewsItem[]): Promise<void> {
// DISABLED: 
// DISABLED:     try {
// DISABLED:         .from('comic_news')
// DISABLED:         .delete()
// DISABLED:         .lt('fetched_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());
// DISABLED: 
// DISABLED:       if (deleteError) {
// DISABLED:         console.warn('Error cleaning old news:', deleteError.message);
// DISABLED:       }
// DISABLED: 
// DISABLED:       const batchSize = 50;
// DISABLED:       for (let i = 0; i < news.length; i += batchSize) {
// DISABLED:         const batch = news.slice(i, i + batchSize);
// DISABLED:         
// DISABLED:           .from('comic_news')
// DISABLED:           .upsert(batch, { 
// DISABLED:             onConflict: 'id',
// DISABLED:             ignoreDuplicates: false 
// DISABLED:           });
// DISABLED: 
// DISABLED:         if (error) {
// DISABLED:           console.warn(`Error storing news batch ${i}-${i + batchSize}:`, error.message);
// DISABLED:         }
// DISABLED:       }
// DISABLED: 
// DISABLED:       console.log(`Stored ${news.length} news articles in Supabase`);
// DISABLED:     } catch (error) {
// DISABLED:       console.error('Failed to store news in Supabase:', error);
// DISABLED:     }
// DISABLED:   }
// DISABLED: 
// DISABLED:   async getStoredNews(limit: number = 200): Promise<StoredNewsItem[]> {
// DISABLED:     if (this.cache.length > 0) {
// DISABLED:       return this.cache.slice(0, limit);
// DISABLED:     }
// DISABLED: 
// DISABLED:     return this.cache.slice(0, limit);
// DISABLED:   }
// DISABLED: 
// DISABLED:   async getNewsForTicker(): Promise<{ id: string; headline: string; url: string; publishedAt: string; source: string }[]> {
// DISABLED:     const news = this.cache.length > 0 ? this.cache : FALLBACK_NEWS;
// DISABLED: 
// DISABLED:     return news.slice(0, 200).map(item => ({
// DISABLED:       id: item.id,
// DISABLED:       headline: item.headline,
// DISABLED:       url: item.url,
// DISABLED:       publishedAt: item.published_at,
// DISABLED:       source: item.source
// DISABLED:     }));
// DISABLED:   }
// DISABLED: 
// DISABLED:   shouldRefresh(): boolean {
// DISABLED:     if (!this.lastFetch) return true;
// DISABLED:     const hoursSinceLastFetch = (Date.now() - this.lastFetch.getTime()) / (1000 * 60 * 60);
// DISABLED:     return hoursSinceLastFetch > 6;
// DISABLED:   }
// DISABLED: 
// DISABLED:   async initializeIfNeeded(): Promise<void> {
// DISABLED:     const existingNews = await this.getStoredNews(10);
// DISABLED:     
// DISABLED:     if (existingNews.length < 10 || this.shouldRefresh()) {
// DISABLED:       console.log('Initializing comic news cache...');
// DISABLED:       await this.fetchAllComicNews();
// DISABLED:     } else {
// DISABLED:       console.log(`News cache has ${existingNews.length}+ articles, skipping refresh`);
// DISABLED:     }
// DISABLED:   }
// DISABLED: }
// DISABLED: 
// DISABLED: export const newsDataService = new NewsDataService();
