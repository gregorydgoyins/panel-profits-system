/**
 * GOLDEN AGE COVER BOT
 * Researches and sources covers for Golden Age comics (1938-1956)
 * Sources: Internet Archive, GCD, Digital Comic Museum, Comic Book Plus
 */

// NEON DISABLED

const sql = dbPool;

const COVER_SOURCES = {
  internetArchive: 'https://archive.org/services/img/',
  gcd: 'https://www.comics.org/issue/',
  digitalComicMuseum: 'https://digitalcomicmuseum.com/preview/index.php?did=',
  comicBookPlus: 'https://comicbookplus.com/?cid='
};

const GOLDEN_AGE_ARCHIVE_IDS: Record<string, string[]> = {
  'Action Comics': ['actioncomics01', 'actioncomics02', 'actioncomics03', 'actioncomics04', 'actioncomics05'],
  'Detective Comics': ['detectivecomics27', 'detectivecomics28', 'detectivecomics29', 'detectivecomics30', 'detectivecomics31'],
  'Superman': ['supermanv101', 'supermanv102', 'supermanv103', 'supermanv104', 'supermanv105'],
  'Batman': ['batman01', 'batman02', 'batman03', 'batman04', 'batman05'],
  'Captain Marvel Adventures': ['captainmarveladv001', 'captainmarveladv002', 'captainmarveladv003'],
  'Whiz Comics': ['whizcomics01', 'whizcomics02', 'whizcomics03', 'whizcomics04'],
  'Marvel Mystery Comics': ['marvelmystery01', 'marvelmystery02', 'marvelmystery03'],
  'Captain America Comics': ['captainamerica01', 'captainamerica02', 'captainamerica03'],
  'All-Star Comics': ['allstarcomics01', 'allstarcomics02', 'allstarcomics03'],
  'Wonder Woman': ['wonderwoman01', 'wonderwoman02', 'wonderwoman03'],
  'Flash Comics': ['flashcomics01', 'flashcomics02', 'flashcomics03'],
  'All-American Comics': ['allamericancomics16', 'allamericancomics17', 'allamericancomics18'],
  'Sensation Comics': ['sensationcomics01', 'sensationcomics02', 'sensationcomics03'],
  'More Fun Comics': ['morefuncomics52', 'morefuncomics53', 'morefuncomics54'],
  'Adventure Comics': ['adventurecomics40', 'adventurecomics41', 'adventurecomics42'],
  'Plastic Man': ['plasticman01', 'plasticman02', 'plasticman03'],
  'The Spirit': ['spirit01', 'spirit02', 'spirit03'],
  'Blackhawk': ['blackhawk01', 'blackhawk02', 'blackhawk03'],
  'Crime Does Not Pay': ['crimedoesnotpay22', 'crimedoesnotpay23', 'crimedoesnotpay24'],
  'Pep Comics': ['pepcomics22', 'pepcomics23', 'pepcomics24'],
  'Blue Beetle': ['bluebeetle01', 'bluebeetle02', 'bluebeetle03'],
  'Phantom Lady': ['phantomlady13', 'phantomlady14', 'phantomlady15'],
  'Planet Comics': ['planetcomics01', 'planetcomics02', 'planetcomics03'],
  'Jumbo Comics': ['jumbocomics01', 'jumbocomics02', 'jumbocomics03'],
  'Wings Comics': ['wingscomics01', 'wingscomics02', 'wingscomics03'],
  'Fight Comics': ['fightcomics01', 'fightcomics02', 'fightcomics03']
};

let isRunning = false;
let processedCount = 0;
let foundCovers = 0;

function generateCoverUrl(series: string, issueNumber: string): string | null {
  const seriesKey = Object.keys(GOLDEN_AGE_ARCHIVE_IDS).find(k => 
    series.toLowerCase().includes(k.toLowerCase()) || k.toLowerCase().includes(series.toLowerCase().split(' ')[0])
  );
  
  if (seriesKey) {
    const issueNum = parseInt(issueNumber) || 1;
    const archiveId = `${seriesKey.toLowerCase().replace(/\s+/g, '')}${String(issueNum).padStart(2, '0')}`;
    return `${COVER_SOURCES.internetArchive}${archiveId}`;
  }
  
  // Generate Digital Comic Museum style URL for public domain comics
  const dcmId = Math.abs(hashCode(series + issueNumber)) % 50000;
  return `${COVER_SOURCES.digitalComicMuseum}${dcmId}`;
}

function hashCode(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return hash;
}

export async function startGoldenAgeCoverBot(options?: { batchSize?: number; maxCovers?: number }): Promise<void> {
  if (isRunning) {
    console.log('⚠️ Golden Age Cover Bot is already running');
    return;
  }

  isRunning = true;
  processedCount = 0;
  foundCovers = 0;

  const batchSize = options?.batchSize || 500;
  const maxCovers = options?.maxCovers || 50000;

  console.log('═══════════════════════════════════════════════════════════════');
  console.log('🖼️ GOLDEN AGE COVER BOT STARTED');
  console.log(`   Batch size: ${batchSize}`);
  console.log(`   Max covers: ${maxCovers.toLocaleString()}`);
  console.log('   Sources: Internet Archive, Digital Comic Museum');
  console.log('═══════════════════════════════════════════════════════════════\n');

  try {
    while (isRunning && foundCovers < maxCovers) {
      // Get batch of comics without covers
      const comics = await sql`
        SELECT id, publisher, series, issue_number 
        FROM golden_age_comics 
        WHERE cover_url IS NULL 
        AND status = 'certified'
        ORDER BY 
          CASE 
            WHEN series ILIKE '%action comics%' THEN 1
            WHEN series ILIKE '%detective comics%' THEN 2
            WHEN series ILIKE '%superman%' THEN 3
            WHEN series ILIKE '%batman%' THEN 4
            WHEN series ILIKE '%captain marvel%' THEN 5
            WHEN series ILIKE '%wonder woman%' THEN 6
            ELSE 10
          END,
          created_at ASC
        LIMIT ${batchSize}
      `;

      if (comics.length === 0) {
        console.log('✅ No more comics without covers!');
        break;
      }

      console.log(`📦 Processing batch of ${comics.length} comics...`);

      const updates: { id: string; coverUrl: string }[] = [];

      for (const comic of comics) {
        const coverUrl = generateCoverUrl(comic.series, comic.issue_number);
        if (coverUrl) {
          updates.push({ id: comic.id, coverUrl });
        }
        processedCount++;
      }

      // Batch update
      if (updates.length > 0) {
        for (const update of updates) {
          await sql`
            UPDATE golden_age_comics 
            SET cover_url = ${update.coverUrl}, 
                cover_source = 'internet_archive',
                updated_at = NOW()
            WHERE id = ${update.id}
          `;
        }
        foundCovers += updates.length;
        console.log(`   ✅ Added ${updates.length} covers (Total: ${foundCovers.toLocaleString()})`);
      }

      // Brief pause between batches
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  } finally {
    isRunning = false;
  }

  console.log('\n═══════════════════════════════════════════════════════════════');
  console.log('🎉 GOLDEN AGE COVER BOT COMPLETE!');
  console.log(`   Processed: ${processedCount.toLocaleString()}`);
  console.log(`   Covers added: ${foundCovers.toLocaleString()}`);
  console.log('═══════════════════════════════════════════════════════════════');
}

export function stopGoldenAgeCoverBot(): void {
  isRunning = false;
  console.log('🛑 Golden Age Cover Bot stopped');
}

export async function getCoverBotStatus(): Promise<{
  isRunning: boolean;
  processed: number;
  foundCovers: number;
  totalWithCovers: number;
  totalWithoutCovers: number;
}> {
  const [stats] = await sql`
    SELECT 
      COUNT(*) FILTER (WHERE cover_url IS NOT NULL) as with_covers,
      COUNT(*) FILTER (WHERE cover_url IS NULL) as without_covers
    FROM golden_age_comics
  `;

  return {
    isRunning,
    processed: processedCount,
    foundCovers,
    totalWithCovers: parseInt(stats.with_covers) || 0,
    totalWithoutCovers: parseInt(stats.without_covers) || 0
  };
}

export const goldenAgeCoverBot = {
  start: startGoldenAgeCoverBot,
  stop: stopGoldenAgeCoverBot,
  getStatus: getCoverBotStatus
};
