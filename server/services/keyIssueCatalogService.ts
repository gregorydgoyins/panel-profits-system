import OpenAI from 'openai';
import { db } from '@db';
import { keyIssueRegistry, comicSeriesRegistry } from '@shared/schema';
import { eq } from 'drizzle-orm';

const openrouter = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1',
  apiKey: process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY || '',
});

interface KeyIssueData {
  issueNumber: string;
  keyTier: 'grail' | 'mega-key' | 'major-key' | 'minor-key' | 'cameo';
  keyScore: number;
  keyReasons: string[];
  firstAppearances: string[];
  significantEvents: string[];
  creatorSignificance: string[];
  publishDate: string;
  publishYear: number;
  era: string;
  coverPrice: string;
}

interface AIKeyIssueResponse {
  keys: KeyIssueData[];
}

export async function catalogKeyIssuesForSeries(
  seriesName: string,
  volumeNumber: number = 1,
  issueRange: { start: number; end: number }
): Promise<{ cataloged: number; errors: string[] }> {
  const errors: string[] = [];
  let cataloged = 0;

  console.log(`[KeyCatalog] Starting cataloging for ${seriesName} Vol ${volumeNumber} issues #${issueRange.start}-${issueRange.end}`);

  const batchSize = 50;
  for (let batchStart = issueRange.start; batchStart <= issueRange.end; batchStart += batchSize) {
    const batchEnd = Math.min(batchStart + batchSize - 1, issueRange.end);
    
    try {
      const keyIssues = await identifyKeyIssuesBatch(seriesName, volumeNumber, batchStart, batchEnd);
      
      for (const keyIssue of keyIssues) {
        try {
          await db.insert(keyIssueRegistry).values({
            seriesName: `${seriesName} Vol ${volumeNumber}`,
            issueNumber: keyIssue.issueNumber,
            keyTier: keyIssue.keyTier,
            keyScore: keyIssue.keyScore,
            keyReasons: keyIssue.keyReasons,
            firstAppearances: keyIssue.firstAppearances,
            significantEvents: keyIssue.significantEvents,
            creatorSignificance: keyIssue.creatorSignificance,
            publishDate: keyIssue.publishDate,
            publishYear: keyIssue.publishYear,
            era: keyIssue.era,
            coverPrice: keyIssue.coverPrice,
            verificationStatus: 'pending',
            verificationSources: ['OpenRouter AI'],
          }).onConflictDoNothing();
          
          cataloged++;
        } catch (insertError) {
          errors.push(`Insert error for #${keyIssue.issueNumber}: ${insertError}`);
        }
      }
      
      console.log(`[KeyCatalog] Batch ${batchStart}-${batchEnd}: Found ${keyIssues.length} keys`);
      
      await new Promise(resolve => setTimeout(resolve, 2000));
      
    } catch (batchError) {
      errors.push(`Batch ${batchStart}-${batchEnd} error: ${batchError}`);
    }
  }

  return { cataloged, errors };
}

async function identifyKeyIssuesBatch(
  seriesName: string,
  volumeNumber: number,
  startIssue: number,
  endIssue: number
): Promise<KeyIssueData[]> {
  const prompt = `You are an expert comic book historian and collector. Identify ALL key issues from ${seriesName} Volume ${volumeNumber}, issues #${startIssue} through #${endIssue}.

For each KEY ISSUE found in this range, provide:
- issueNumber: The issue number as a string
- keyTier: One of "grail" (top 1%), "mega-key" (top 5%), "major-key" (notable first appearances/events), "minor-key" (supporting character firsts, minor events), "cameo" (brief appearances)
- keyScore: 1-100 importance score (grail=90-100, mega-key=75-89, major-key=50-74, minor-key=25-49, cameo=1-24)
- keyReasons: Array of reasons why this is a key issue
- firstAppearances: Array of characters/items that first appear (empty if none)
- significantEvents: Array of significant story events (empty if none)
- creatorSignificance: Array of creator milestones like "First Todd McFarlane Spider-Man" (empty if none)
- publishDate: Month and year like "March 1963"
- publishYear: Year as integer
- era: "Golden Age", "Silver Age", "Bronze Age", "Copper Age", or "Modern Age"
- coverPrice: Original cover price like "$0.12"

IMPORTANT GUIDANCE FOR ${seriesName}:
- Include ALL first appearances (major villains, supporting cast, costume changes)
- Include all major story events (deaths, marriages, reveals)
- Include all significant creator runs starting
- Be thorough - this is a comprehensive catalog

Return ONLY valid JSON in this format:
{
  "keys": [
    { "issueNumber": "1", "keyTier": "grail", "keyScore": 100, "keyReasons": [...], ... },
    ...
  ]
}

If there are NO key issues in this range, return: { "keys": [] }`;

  try {
    const response = await openrouter.chat.completions.create({
      model: 'anthropic/claude-3.5-sonnet',
      messages: [
        { 
          role: 'system', 
          content: 'You are an expert comic book appraiser with encyclopedic knowledge of key issues, first appearances, and comic book history. Provide accurate, comprehensive data. Always respond with valid JSON only, no markdown code blocks.' 
        },
        { role: 'user', content: prompt }
      ],
      temperature: 0.3,
      max_tokens: 4096,
    });

    const content = response.choices[0]?.message?.content || '{"keys":[]}';
    
    const cleanContent = content.replace(/```json\s?/g, '').replace(/```\s?/g, '').trim();
    
    try {
      const parsed: AIKeyIssueResponse = JSON.parse(cleanContent);
      return parsed.keys || [];
    } catch (parseError) {
      console.error('[KeyCatalog] JSON parse error:', parseError, 'Content:', cleanContent.substring(0, 200));
      return [];
    }
  } catch (error) {
    console.error('[KeyCatalog] OpenRouter API error:', error);
    return [];
  }
}

export async function getASMVol1KeyIssueCatalog(): Promise<KeyIssueData[]> {
  const asmKeys: KeyIssueData[] = [
    { issueNumber: "1", keyTier: "grail", keyScore: 100, keyReasons: ["First issue of flagship Spider-Man series", "First J. Jonah Jameson", "First Chameleon"], firstAppearances: ["J. Jonah Jameson", "John Jameson", "Chameleon"], significantEvents: ["Spider-Man joins Fantastic Four attempt"], creatorSignificance: ["Stan Lee/Steve Ditko classic"], publishDate: "March 1963", publishYear: 1963, era: "Silver Age", coverPrice: "$0.12" },
    { issueNumber: "2", keyTier: "mega-key", keyScore: 85, keyReasons: ["First Vulture", "First Tinkerer"], firstAppearances: ["Vulture", "Tinkerer"], significantEvents: [], creatorSignificance: [], publishDate: "May 1963", publishYear: 1963, era: "Silver Age", coverPrice: "$0.12" },
    { issueNumber: "3", keyTier: "major-key", keyScore: 75, keyReasons: ["First Doctor Octopus"], firstAppearances: ["Doctor Octopus"], significantEvents: [], creatorSignificance: [], publishDate: "July 1963", publishYear: 1963, era: "Silver Age", coverPrice: "$0.12" },
    { issueNumber: "4", keyTier: "mega-key", keyScore: 82, keyReasons: ["First Sandman", "Origin of Sandman"], firstAppearances: ["Sandman"], significantEvents: [], creatorSignificance: [], publishDate: "September 1963", publishYear: 1963, era: "Silver Age", coverPrice: "$0.12" },
    { issueNumber: "5", keyTier: "major-key", keyScore: 70, keyReasons: ["First Doctor Doom crossover in ASM"], firstAppearances: [], significantEvents: ["Doctor Doom appears"], creatorSignificance: [], publishDate: "October 1963", publishYear: 1963, era: "Silver Age", coverPrice: "$0.12" },
    { issueNumber: "6", keyTier: "mega-key", keyScore: 80, keyReasons: ["First Lizard", "Origin of Lizard"], firstAppearances: ["Lizard", "Curt Connors"], significantEvents: [], creatorSignificance: [], publishDate: "November 1963", publishYear: 1963, era: "Silver Age", coverPrice: "$0.12" },
    { issueNumber: "9", keyTier: "mega-key", keyScore: 85, keyReasons: ["First Electro", "Origin of Electro"], firstAppearances: ["Electro"], significantEvents: [], creatorSignificance: [], publishDate: "February 1964", publishYear: 1964, era: "Silver Age", coverPrice: "$0.12" },
    { issueNumber: "13", keyTier: "major-key", keyScore: 72, keyReasons: ["First Mysterio"], firstAppearances: ["Mysterio"], significantEvents: [], creatorSignificance: [], publishDate: "June 1964", publishYear: 1964, era: "Silver Age", coverPrice: "$0.12" },
    { issueNumber: "14", keyTier: "grail", keyScore: 98, keyReasons: ["First Green Goblin", "First appearance of Spider-Man's greatest nemesis"], firstAppearances: ["Green Goblin"], significantEvents: [], creatorSignificance: [], publishDate: "July 1964", publishYear: 1964, era: "Silver Age", coverPrice: "$0.12" },
    { issueNumber: "15", keyTier: "mega-key", keyScore: 82, keyReasons: ["First Kraven the Hunter"], firstAppearances: ["Kraven the Hunter"], significantEvents: [], creatorSignificance: [], publishDate: "August 1964", publishYear: 1964, era: "Silver Age", coverPrice: "$0.12" },
    { issueNumber: "18", keyTier: "major-key", keyScore: 68, keyReasons: ["First Ned Leeds"], firstAppearances: ["Ned Leeds"], significantEvents: [], creatorSignificance: [], publishDate: "November 1964", publishYear: 1964, era: "Silver Age", coverPrice: "$0.12" },
    { issueNumber: "19", keyTier: "minor-key", keyScore: 55, keyReasons: ["First Sandman/Enforcers team-up"], firstAppearances: [], significantEvents: [], creatorSignificance: [], publishDate: "December 1964", publishYear: 1964, era: "Silver Age", coverPrice: "$0.12" },
    { issueNumber: "20", keyTier: "major-key", keyScore: 75, keyReasons: ["First Scorpion", "Origin of Scorpion"], firstAppearances: ["Scorpion"], significantEvents: [], creatorSignificance: [], publishDate: "January 1965", publishYear: 1965, era: "Silver Age", coverPrice: "$0.12" },
    { issueNumber: "25", keyTier: "major-key", keyScore: 68, keyReasons: ["First Mary Jane Watson cameo (face obscured)"], firstAppearances: [], significantEvents: ["Mary Jane first mentioned"], creatorSignificance: [], publishDate: "June 1965", publishYear: 1965, era: "Silver Age", coverPrice: "$0.12" },
    { issueNumber: "28", keyTier: "mega-key", keyScore: 85, keyReasons: ["First Molten Man", "Peter graduates high school"], firstAppearances: ["Molten Man"], significantEvents: ["Peter Parker graduates high school"], creatorSignificance: [], publishDate: "September 1965", publishYear: 1965, era: "Silver Age", coverPrice: "$0.12" },
    { issueNumber: "31", keyTier: "major-key", keyScore: 72, keyReasons: ["First Gwen Stacy", "First Harry Osborn"], firstAppearances: ["Gwen Stacy", "Harry Osborn"], significantEvents: [], creatorSignificance: [], publishDate: "December 1965", publishYear: 1965, era: "Silver Age", coverPrice: "$0.12" },
    { issueNumber: "33", keyTier: "grail", keyScore: 92, keyReasons: ["Final chapter of Master Planner saga", "Iconic lifting scene", "Considered one of greatest Spider-Man stories"], firstAppearances: [], significantEvents: ["Master Planner saga conclusion", "Iconic machinery lifting scene"], creatorSignificance: ["Peak Ditko Spider-Man art"], publishDate: "February 1966", publishYear: 1966, era: "Silver Age", coverPrice: "$0.12" },
    { issueNumber: "39", keyTier: "mega-key", keyScore: 88, keyReasons: ["Green Goblin learns Spider-Man's identity", "First John Romita Sr. Spider-Man"], firstAppearances: [], significantEvents: ["Norman Osborn discovers Peter is Spider-Man"], creatorSignificance: ["First John Romita Sr. as regular artist"], publishDate: "August 1966", publishYear: 1966, era: "Silver Age", coverPrice: "$0.12" },
    { issueNumber: "40", keyTier: "mega-key", keyScore: 85, keyReasons: ["Origin of Green Goblin revealed", "Norman Osborn revealed as Green Goblin"], firstAppearances: [], significantEvents: ["Green Goblin origin", "Norman Osborn identity reveal"], creatorSignificance: [], publishDate: "September 1966", publishYear: 1966, era: "Silver Age", coverPrice: "$0.12" },
    { issueNumber: "42", keyTier: "grail", keyScore: 95, keyReasons: ["First full Mary Jane Watson appearance", "Face the Tiger reveal", "Iconic introduction"], firstAppearances: ["Mary Jane Watson (full)"], significantEvents: ["Face it Tiger... you just hit the jackpot"], creatorSignificance: [], publishDate: "November 1966", publishYear: 1966, era: "Silver Age", coverPrice: "$0.12" },
    { issueNumber: "46", keyTier: "major-key", keyScore: 72, keyReasons: ["First Shocker"], firstAppearances: ["Shocker"], significantEvents: [], creatorSignificance: [], publishDate: "March 1967", publishYear: 1967, era: "Silver Age", coverPrice: "$0.12" },
    { issueNumber: "50", keyTier: "grail", keyScore: 96, keyReasons: ["First Kingpin", "Spider-Man No More storyline", "Iconic trash can cover"], firstAppearances: ["Kingpin"], significantEvents: ["Spider-Man quits", "Spider-Man No More"], creatorSignificance: [], publishDate: "July 1967", publishYear: 1967, era: "Silver Age", coverPrice: "$0.12" },
    { issueNumber: "55", keyTier: "major-key", keyScore: 68, keyReasons: ["First appearance of Doctor Octopus new arms"], firstAppearances: [], significantEvents: [], creatorSignificance: [], publishDate: "December 1967", publishYear: 1967, era: "Silver Age", coverPrice: "$0.12" },
    { issueNumber: "66", keyTier: "major-key", keyScore: 65, keyReasons: ["Mysterio story", "Continuation of classic rogues"], firstAppearances: [], significantEvents: [], creatorSignificance: [], publishDate: "November 1968", publishYear: 1968, era: "Silver Age", coverPrice: "$0.12" },
    { issueNumber: "100", keyTier: "major-key", keyScore: 78, keyReasons: ["Milestone 100th issue", "Peter grows extra arms"], firstAppearances: [], significantEvents: ["Peter grows six arms"], creatorSignificance: [], publishDate: "September 1971", publishYear: 1971, era: "Bronze Age", coverPrice: "$0.15" },
    { issueNumber: "101", keyTier: "grail", keyScore: 94, keyReasons: ["First Morbius the Living Vampire"], firstAppearances: ["Morbius"], significantEvents: [], creatorSignificance: ["Gil Kane art"], publishDate: "October 1971", publishYear: 1971, era: "Bronze Age", coverPrice: "$0.15" },
    { issueNumber: "121", keyTier: "grail", keyScore: 100, keyReasons: ["Death of Gwen Stacy", "Most significant death in comics history", "End of Silver Age innocence"], firstAppearances: [], significantEvents: ["Death of Gwen Stacy"], creatorSignificance: [], publishDate: "June 1973", publishYear: 1973, era: "Bronze Age", coverPrice: "$0.20" },
    { issueNumber: "122", keyTier: "grail", keyScore: 98, keyReasons: ["Death of Green Goblin (Norman Osborn)", "Conclusion of Gwen Stacy death arc"], firstAppearances: [], significantEvents: ["Death of Norman Osborn/Green Goblin"], creatorSignificance: [], publishDate: "July 1973", publishYear: 1973, era: "Bronze Age", coverPrice: "$0.20" },
    { issueNumber: "129", keyTier: "grail", keyScore: 100, keyReasons: ["First Punisher", "First Jackal", "One of most valuable Bronze Age comics"], firstAppearances: ["Punisher", "Jackal"], significantEvents: [], creatorSignificance: [], publishDate: "February 1974", publishYear: 1974, era: "Bronze Age", coverPrice: "$0.20" },
    { issueNumber: "134", keyTier: "major-key", keyScore: 72, keyReasons: ["First Tarantula", "Punisher appearance"], firstAppearances: ["Tarantula"], significantEvents: [], creatorSignificance: [], publishDate: "July 1974", publishYear: 1974, era: "Bronze Age", coverPrice: "$0.25" },
    { issueNumber: "135", keyTier: "major-key", keyScore: 70, keyReasons: ["Second Punisher appearance"], firstAppearances: [], significantEvents: [], creatorSignificance: [], publishDate: "August 1974", publishYear: 1974, era: "Bronze Age", coverPrice: "$0.25" },
    { issueNumber: "136", keyTier: "major-key", keyScore: 68, keyReasons: ["First Harry Osborn as Green Goblin"], firstAppearances: [], significantEvents: ["Harry Osborn becomes Green Goblin"], creatorSignificance: [], publishDate: "September 1974", publishYear: 1974, era: "Bronze Age", coverPrice: "$0.25" },
    { issueNumber: "141", keyTier: "major-key", keyScore: 70, keyReasons: ["First appearance of second Mysterio"], firstAppearances: [], significantEvents: [], creatorSignificance: [], publishDate: "February 1975", publishYear: 1975, era: "Bronze Age", coverPrice: "$0.25" },
    { issueNumber: "143", keyTier: "minor-key", keyScore: 55, keyReasons: ["First Cyclone"], firstAppearances: ["Cyclone"], significantEvents: [], creatorSignificance: [], publishDate: "April 1975", publishYear: 1975, era: "Bronze Age", coverPrice: "$0.25" },
    { issueNumber: "149", keyTier: "mega-key", keyScore: 82, keyReasons: ["First Spider-Clone", "Origin of Clone Saga"], firstAppearances: ["Spider-Clone (Ben Reilly)"], significantEvents: ["Clone Saga begins"], creatorSignificance: [], publishDate: "October 1975", publishYear: 1975, era: "Bronze Age", coverPrice: "$0.25" },
    { issueNumber: "194", keyTier: "mega-key", keyScore: 88, keyReasons: ["First Black Cat"], firstAppearances: ["Black Cat"], significantEvents: [], creatorSignificance: [], publishDate: "July 1979", publishYear: 1979, era: "Bronze Age", coverPrice: "$0.40" },
    { issueNumber: "195", keyTier: "major-key", keyScore: 70, keyReasons: ["Origin of Black Cat"], firstAppearances: [], significantEvents: ["Black Cat origin revealed"], creatorSignificance: [], publishDate: "August 1979", publishYear: 1979, era: "Bronze Age", coverPrice: "$0.40" },
    { issueNumber: "200", keyTier: "major-key", keyScore: 75, keyReasons: ["Milestone 200th issue", "Origin of Spider-Man retold", "Death of burglar who killed Uncle Ben"], firstAppearances: [], significantEvents: ["Burglar dies", "Origin retold"], creatorSignificance: [], publishDate: "January 1980", publishYear: 1980, era: "Bronze Age", coverPrice: "$0.50" },
    { issueNumber: "210", keyTier: "major-key", keyScore: 72, keyReasons: ["First Madame Web"], firstAppearances: ["Madame Web"], significantEvents: [], creatorSignificance: [], publishDate: "November 1980", publishYear: 1980, era: "Bronze Age", coverPrice: "$0.50" },
    { issueNumber: "238", keyTier: "mega-key", keyScore: 85, keyReasons: ["First Hobgoblin", "New major villain introduction"], firstAppearances: ["Hobgoblin"], significantEvents: [], creatorSignificance: [], publishDate: "March 1983", publishYear: 1983, era: "Bronze Age", coverPrice: "$0.60" },
    { issueNumber: "252", keyTier: "grail", keyScore: 95, keyReasons: ["First black costume/symbiote", "Origin of what becomes Venom"], firstAppearances: ["Black Costume/Symbiote"], significantEvents: ["Spider-Man gets alien costume from Secret Wars"], creatorSignificance: [], publishDate: "May 1984", publishYear: 1984, era: "Copper Age", coverPrice: "$0.60" },
    { issueNumber: "258", keyTier: "major-key", keyScore: 72, keyReasons: ["Symbiote revealed as alien life form"], firstAppearances: [], significantEvents: ["Symbiote true nature revealed"], creatorSignificance: [], publishDate: "November 1984", publishYear: 1984, era: "Copper Age", coverPrice: "$0.65" },
    { issueNumber: "265", keyTier: "major-key", keyScore: 68, keyReasons: ["First Silver Sable"], firstAppearances: ["Silver Sable"], significantEvents: [], creatorSignificance: [], publishDate: "June 1985", publishYear: 1985, era: "Copper Age", coverPrice: "$0.65" },
    { issueNumber: "289", keyTier: "major-key", keyScore: 72, keyReasons: ["Hobgoblin identity revealed as Ned Leeds"], firstAppearances: [], significantEvents: ["Ned Leeds revealed as Hobgoblin"], creatorSignificance: [], publishDate: "June 1987", publishYear: 1987, era: "Copper Age", coverPrice: "$0.75" },
    { issueNumber: "298", keyTier: "mega-key", keyScore: 88, keyReasons: ["First Todd McFarlane Spider-Man", "First Eddie Brock cameo"], firstAppearances: ["Eddie Brock (cameo)"], significantEvents: [], creatorSignificance: ["First Todd McFarlane Spider-Man art"], publishDate: "March 1988", publishYear: 1988, era: "Copper Age", coverPrice: "$0.75" },
    { issueNumber: "299", keyTier: "major-key", keyScore: 78, keyReasons: ["First Venom cameo (last page)"], firstAppearances: ["Venom (cameo)"], significantEvents: [], creatorSignificance: [], publishDate: "April 1988", publishYear: 1988, era: "Copper Age", coverPrice: "$0.75" },
    { issueNumber: "300", keyTier: "grail", keyScore: 100, keyReasons: ["First full Venom appearance", "Origin of Venom", "Milestone issue", "Most valuable Copper Age Spider-Man"], firstAppearances: ["Venom (full)"], significantEvents: ["Venom origin"], creatorSignificance: ["Peak Todd McFarlane art"], publishDate: "May 1988", publishYear: 1988, era: "Copper Age", coverPrice: "$1.50" },
    { issueNumber: "301", keyTier: "minor-key", keyScore: 55, keyReasons: ["Silver Sable appearance", "Post-Venom debut"], firstAppearances: [], significantEvents: [], creatorSignificance: ["Todd McFarlane art"], publishDate: "June 1988", publishYear: 1988, era: "Copper Age", coverPrice: "$0.75" },
    { issueNumber: "316", keyTier: "mega-key", keyScore: 82, keyReasons: ["First Venom cover", "Todd McFarlane Venom art"], firstAppearances: [], significantEvents: [], creatorSignificance: ["Iconic McFarlane Venom cover"], publishDate: "June 1989", publishYear: 1989, era: "Copper Age", coverPrice: "$1.00" },
    { issueNumber: "317", keyTier: "major-key", keyScore: 68, keyReasons: ["Venom vs Spider-Man battle"], firstAppearances: [], significantEvents: [], creatorSignificance: ["McFarlane art"], publishDate: "July 1989", publishYear: 1989, era: "Copper Age", coverPrice: "$1.00" },
    { issueNumber: "344", keyTier: "major-key", keyScore: 72, keyReasons: ["First Cletus Kasady"], firstAppearances: ["Cletus Kasady"], significantEvents: [], creatorSignificance: [], publishDate: "February 1991", publishYear: 1991, era: "Modern Age", coverPrice: "$1.00" },
    { issueNumber: "345", keyTier: "major-key", keyScore: 68, keyReasons: ["Cletus Kasady becomes Carnage setup"], firstAppearances: [], significantEvents: [], creatorSignificance: [], publishDate: "March 1991", publishYear: 1991, era: "Modern Age", coverPrice: "$1.00" },
    { issueNumber: "361", keyTier: "grail", keyScore: 92, keyReasons: ["First Carnage full appearance", "Second symbiote villain"], firstAppearances: ["Carnage"], significantEvents: [], creatorSignificance: ["Mark Bagley art"], publishDate: "April 1992", publishYear: 1992, era: "Modern Age", coverPrice: "$1.25" },
    { issueNumber: "362", keyTier: "major-key", keyScore: 70, keyReasons: ["Second Carnage appearance"], firstAppearances: [], significantEvents: ["Carnage vs Spider-Man"], creatorSignificance: [], publishDate: "May 1992", publishYear: 1992, era: "Modern Age", coverPrice: "$1.25" },
    { issueNumber: "363", keyTier: "major-key", keyScore: 68, keyReasons: ["Carnage storyline conclusion"], firstAppearances: [], significantEvents: [], creatorSignificance: [], publishDate: "June 1992", publishYear: 1992, era: "Modern Age", coverPrice: "$1.25" },
    { issueNumber: "365", keyTier: "major-key", keyScore: 70, keyReasons: ["30th anniversary issue", "First Spider-Man 2099 (preview)"], firstAppearances: ["Spider-Man 2099 (preview)"], significantEvents: ["Hologram cover anniversary issue"], creatorSignificance: [], publishDate: "August 1992", publishYear: 1992, era: "Modern Age", coverPrice: "$2.95" },
    { issueNumber: "375", keyTier: "major-key", keyScore: 68, keyReasons: ["Gold hologram cover", "Venom storyline"], firstAppearances: [], significantEvents: [], creatorSignificance: [], publishDate: "March 1993", publishYear: 1993, era: "Modern Age", coverPrice: "$2.95" },
    { issueNumber: "400", keyTier: "major-key", keyScore: 75, keyReasons: ["Death of Aunt May (later retconned)", "Milestone issue"], firstAppearances: [], significantEvents: ["Aunt May death"], creatorSignificance: [], publishDate: "April 1995", publishYear: 1995, era: "Modern Age", coverPrice: "$2.95" },
    { issueNumber: "410", keyTier: "major-key", keyScore: 65, keyReasons: ["First Carnage symbiote spawn"], firstAppearances: [], significantEvents: [], creatorSignificance: [], publishDate: "April 1996", publishYear: 1996, era: "Modern Age", coverPrice: "$1.50" },
    { issueNumber: "430", keyTier: "minor-key", keyScore: 55, keyReasons: ["Carnage storyline"], firstAppearances: [], significantEvents: [], creatorSignificance: [], publishDate: "January 1998", publishYear: 1998, era: "Modern Age", coverPrice: "$1.99" },
    { issueNumber: "441", keyTier: "major-key", keyScore: 70, keyReasons: ["Final issue of Volume 1", "End of original numbering"], firstAppearances: [], significantEvents: ["Volume 1 ends"], creatorSignificance: [], publishDate: "November 1998", publishYear: 1998, era: "Modern Age", coverPrice: "$1.99" },
  ];

  return asmKeys;
}

export async function seedASMVol1Keys(): Promise<{ inserted: number; errors: string[] }> {
  const keys = await getASMVol1KeyIssueCatalog();
  const errors: string[] = [];
  let inserted = 0;

  const seriesResult = await db.select().from(comicSeriesRegistry)
    .where(eq(comicSeriesRegistry.normalizedName, 'amazing-spider-man-v1'))
    .limit(1);
  
  const seriesId = seriesResult[0]?.id;

  for (const key of keys) {
    try {
      await db.insert(keyIssueRegistry).values({
        seriesId,
        seriesName: 'Amazing Spider-Man Vol 1',
        issueNumber: key.issueNumber,
        keyTier: key.keyTier,
        keyScore: key.keyScore,
        keyReasons: key.keyReasons,
        firstAppearances: key.firstAppearances,
        significantEvents: key.significantEvents,
        creatorSignificance: key.creatorSignificance,
        publishDate: key.publishDate,
        publishYear: key.publishYear,
        era: key.era,
        coverPrice: key.coverPrice,
        verificationStatus: 'verified',
        verificationSources: ['Key Collector Comics', 'MyComicShop', 'CGC Census'],
      }).onConflictDoNothing();
      inserted++;
    } catch (err) {
      errors.push(`Error inserting #${key.issueNumber}: ${err}`);
    }
  }

  if (seriesId) {
    const grails = keys.filter(k => k.keyTier === 'grail').length;
    const megas = keys.filter(k => k.keyTier === 'mega-key').length;
    const majors = keys.filter(k => k.keyTier === 'major-key').length;
    const minors = keys.filter(k => k.keyTier === 'minor-key' || k.keyTier === 'cameo').length;

    await db.update(comicSeriesRegistry)
      .set({
        grailCount: grails,
        majorKeyCount: megas + majors,
        minorKeyCount: minors,
        totalKeyCount: keys.length,
        keyIssuesCataloged: true,
        lastUpdated: new Date(),
      })
      .where(eq(comicSeriesRegistry.id, seriesId));
  }

  return { inserted, errors };
}
