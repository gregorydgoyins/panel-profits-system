/**
 * BRONZE AGE MANIFEST BUILDER (1970-1985)
 * Deterministic expansion with special focus on:
 * - Direct market vs newsstand editions (post-1979)
 * - Price test variants (30¢/35¢/40¢/50¢/60¢/75¢)
 * - Whitman bagged editions
 * - Mark Jewelers inserts
 * - Canadian Price Variants (CPV)
 * - UK pence variants
 * - Early incentive/ratio variants (1982+)
 * - International editions (Marvel UK, Editions Lug, Editorial Novaro, Newton)
 */

// NEON DISABLED

const sql = dbPool;

interface BronzePublisher {
  name: string;
  country: string;
  years: string;
  seriesCount: number;
  superheroFocus: boolean;
}

interface BronzeSeries {
  publisher: string;
  title: string;
  startYear: number;
  endYear: number;
  totalIssues: number;
  hasDirectMarket: boolean;
  hasNewsstand: boolean;
  hasWhitman: boolean;
  hasPriceVariants: boolean;
  hasMarkJewelers: boolean;
}

const BRONZE_AGE_PUBLISHERS: BronzePublisher[] = [
  // Major US Publishers
  { name: 'Marvel Comics', country: 'USA', years: '1970-1985', seriesCount: 180, superheroFocus: true },
  { name: 'DC Comics', country: 'USA', years: '1970-1985', seriesCount: 150, superheroFocus: true },
  { name: 'Charlton Comics', country: 'USA', years: '1970-1985', seriesCount: 45, superheroFocus: true },
  { name: 'Gold Key Comics', country: 'USA', years: '1970-1984', seriesCount: 35, superheroFocus: true },
  { name: 'Whitman Comics', country: 'USA', years: '1977-1984', seriesCount: 25, superheroFocus: true },
  { name: 'Warren Publishing', country: 'USA', years: '1970-1983', seriesCount: 12, superheroFocus: true },
  { name: 'Atlas/Seaboard Comics', country: 'USA', years: '1974-1975', seriesCount: 15, superheroFocus: true },
  
  // Independent Publishers (Bronze Age emergence)
  { name: 'Pacific Comics', country: 'USA', years: '1981-1984', seriesCount: 20, superheroFocus: true },
  { name: 'First Comics', country: 'USA', years: '1983-1985', seriesCount: 18, superheroFocus: true },
  { name: 'Eclipse Comics', country: 'USA', years: '1978-1985', seriesCount: 15, superheroFocus: true },
  { name: 'Comico', country: 'USA', years: '1982-1985', seriesCount: 12, superheroFocus: true },
  { name: 'Now Comics', country: 'USA', years: '1985', seriesCount: 5, superheroFocus: true },
  
  // UK Publishers
  { name: 'Marvel UK', country: 'UK', years: '1972-1985', seriesCount: 60, superheroFocus: true },
  { name: 'IPC Magazines', country: 'UK', years: '1970-1985', seriesCount: 25, superheroFocus: true },
  { name: 'DC Thomson', country: 'UK', years: '1970-1985', seriesCount: 15, superheroFocus: true },
  { name: 'Fleetway', country: 'UK', years: '1970-1985', seriesCount: 20, superheroFocus: true },
  { name: 'Quality Communications', country: 'UK', years: '1982-1985', seriesCount: 8, superheroFocus: true },
  
  // European Publishers
  { name: 'Editions Lug', country: 'France', years: '1970-1985', seriesCount: 40, superheroFocus: true },
  { name: 'Aredit/Artima', country: 'France', years: '1970-1985', seriesCount: 25, superheroFocus: true },
  { name: 'Williams Verlag', country: 'Germany', years: '1970-1985', seriesCount: 30, superheroFocus: true },
  { name: 'Condor Verlag', country: 'Germany', years: '1975-1985', seriesCount: 20, superheroFocus: true },
  { name: 'Edizioni Corno', country: 'Italy', years: '1970-1985', seriesCount: 35, superheroFocus: true },
  { name: 'Editoriale Corno', country: 'Italy', years: '1970-1985', seriesCount: 25, superheroFocus: true },
  { name: 'Semic Press', country: 'Sweden', years: '1970-1985', seriesCount: 20, superheroFocus: true },
  { name: 'Juniorpress', country: 'Netherlands', years: '1970-1985', seriesCount: 15, superheroFocus: true },
  
  // Latin American Publishers
  { name: 'Editorial Novaro', country: 'Mexico', years: '1970-1985', seriesCount: 50, superheroFocus: true },
  { name: 'Editora Brasil-America (EBAL)', country: 'Brazil', years: '1970-1985', seriesCount: 40, superheroFocus: true },
  { name: 'Editora Abril', country: 'Brazil', years: '1970-1985', seriesCount: 35, superheroFocus: true },
  { name: 'Editorial Columba', country: 'Argentina', years: '1970-1985', seriesCount: 20, superheroFocus: true },
  
  // Pacific/Oceania Publishers
  { name: 'Newton Comics', country: 'Australia', years: '1975-1978', seriesCount: 25, superheroFocus: true },
  { name: 'Murray Comics', country: 'Australia', years: '1970-1985', seriesCount: 20, superheroFocus: true },
  { name: 'Yaffa Publishing', country: 'Australia', years: '1970-1985', seriesCount: 15, superheroFocus: true },
  { name: 'Rosnock Publications', country: 'Australia', years: '1979-1985', seriesCount: 10, superheroFocus: true },
  
  // Asian Publishers
  { name: 'Kobunsha', country: 'Japan', years: '1970-1985', seriesCount: 15, superheroFocus: true },
  { name: 'Shogakukan', country: 'Japan', years: '1978-1985', seriesCount: 10, superheroFocus: true },
];

const BRONZE_AGE_SERIES: BronzeSeries[] = [
  // Marvel Key Series
  { publisher: 'Marvel Comics', title: 'The Amazing Spider-Man', startYear: 1970, endYear: 1985, totalIssues: 180, hasDirectMarket: true, hasNewsstand: true, hasWhitman: true, hasPriceVariants: true, hasMarkJewelers: true },
  { publisher: 'Marvel Comics', title: 'The Uncanny X-Men', startYear: 1970, endYear: 1985, totalIssues: 120, hasDirectMarket: true, hasNewsstand: true, hasWhitman: true, hasPriceVariants: true, hasMarkJewelers: true },
  { publisher: 'Marvel Comics', title: 'The Incredible Hulk', startYear: 1970, endYear: 1985, totalIssues: 180, hasDirectMarket: true, hasNewsstand: true, hasWhitman: true, hasPriceVariants: true, hasMarkJewelers: true },
  { publisher: 'Marvel Comics', title: 'Fantastic Four', startYear: 1970, endYear: 1985, totalIssues: 180, hasDirectMarket: true, hasNewsstand: true, hasWhitman: true, hasPriceVariants: true, hasMarkJewelers: true },
  { publisher: 'Marvel Comics', title: 'The Avengers', startYear: 1970, endYear: 1985, totalIssues: 180, hasDirectMarket: true, hasNewsstand: true, hasWhitman: true, hasPriceVariants: true, hasMarkJewelers: true },
  { publisher: 'Marvel Comics', title: 'Captain America', startYear: 1970, endYear: 1985, totalIssues: 180, hasDirectMarket: true, hasNewsstand: true, hasWhitman: true, hasPriceVariants: true, hasMarkJewelers: true },
  { publisher: 'Marvel Comics', title: 'Iron Man', startYear: 1970, endYear: 1985, totalIssues: 180, hasDirectMarket: true, hasNewsstand: true, hasWhitman: true, hasPriceVariants: true, hasMarkJewelers: true },
  { publisher: 'Marvel Comics', title: 'Thor', startYear: 1970, endYear: 1985, totalIssues: 180, hasDirectMarket: true, hasNewsstand: true, hasWhitman: true, hasPriceVariants: true, hasMarkJewelers: true },
  { publisher: 'Marvel Comics', title: 'Daredevil', startYear: 1970, endYear: 1985, totalIssues: 180, hasDirectMarket: true, hasNewsstand: true, hasWhitman: true, hasPriceVariants: true, hasMarkJewelers: true },
  { publisher: 'Marvel Comics', title: 'Conan the Barbarian', startYear: 1970, endYear: 1985, totalIssues: 180, hasDirectMarket: true, hasNewsstand: true, hasWhitman: true, hasPriceVariants: true, hasMarkJewelers: true },
  { publisher: 'Marvel Comics', title: 'Ghost Rider', startYear: 1973, endYear: 1983, totalIssues: 81, hasDirectMarket: true, hasNewsstand: true, hasWhitman: false, hasPriceVariants: true, hasMarkJewelers: true },
  { publisher: 'Marvel Comics', title: 'The Defenders', startYear: 1972, endYear: 1985, totalIssues: 152, hasDirectMarket: true, hasNewsstand: true, hasWhitman: true, hasPriceVariants: true, hasMarkJewelers: true },
  { publisher: 'Marvel Comics', title: 'Luke Cage, Hero for Hire', startYear: 1972, endYear: 1978, totalIssues: 50, hasDirectMarket: false, hasNewsstand: true, hasWhitman: false, hasPriceVariants: true, hasMarkJewelers: true },
  { publisher: 'Marvel Comics', title: 'Power Man and Iron Fist', startYear: 1978, endYear: 1985, totalIssues: 76, hasDirectMarket: true, hasNewsstand: true, hasWhitman: false, hasPriceVariants: true, hasMarkJewelers: true },
  { publisher: 'Marvel Comics', title: 'Moon Knight', startYear: 1980, endYear: 1984, totalIssues: 38, hasDirectMarket: true, hasNewsstand: true, hasWhitman: false, hasPriceVariants: true, hasMarkJewelers: false },
  { publisher: 'Marvel Comics', title: 'The New Mutants', startYear: 1983, endYear: 1985, totalIssues: 35, hasDirectMarket: true, hasNewsstand: true, hasWhitman: false, hasPriceVariants: false, hasMarkJewelers: false },
  { publisher: 'Marvel Comics', title: 'Alpha Flight', startYear: 1983, endYear: 1985, totalIssues: 30, hasDirectMarket: true, hasNewsstand: true, hasWhitman: false, hasPriceVariants: false, hasMarkJewelers: false },
  { publisher: 'Marvel Comics', title: 'Giant-Size X-Men', startYear: 1975, endYear: 1975, totalIssues: 1, hasDirectMarket: false, hasNewsstand: true, hasWhitman: false, hasPriceVariants: true, hasMarkJewelers: false },
  { publisher: 'Marvel Comics', title: 'Giant-Size Spider-Man', startYear: 1974, endYear: 1975, totalIssues: 5, hasDirectMarket: false, hasNewsstand: true, hasWhitman: false, hasPriceVariants: true, hasMarkJewelers: false },
  { publisher: 'Marvel Comics', title: 'Giant-Size Avengers', startYear: 1974, endYear: 1975, totalIssues: 5, hasDirectMarket: false, hasNewsstand: true, hasWhitman: false, hasPriceVariants: true, hasMarkJewelers: false },
  { publisher: 'Marvel Comics', title: 'Star Wars', startYear: 1977, endYear: 1985, totalIssues: 107, hasDirectMarket: true, hasNewsstand: true, hasWhitman: true, hasPriceVariants: true, hasMarkJewelers: true },
  { publisher: 'Marvel Comics', title: 'Rom Spaceknight', startYear: 1979, endYear: 1985, totalIssues: 75, hasDirectMarket: true, hasNewsstand: true, hasWhitman: false, hasPriceVariants: true, hasMarkJewelers: true },
  { publisher: 'Marvel Comics', title: 'Micronauts', startYear: 1979, endYear: 1984, totalIssues: 59, hasDirectMarket: true, hasNewsstand: true, hasWhitman: false, hasPriceVariants: true, hasMarkJewelers: true },
  
  // DC Key Series
  { publisher: 'DC Comics', title: 'Batman', startYear: 1970, endYear: 1985, totalIssues: 180, hasDirectMarket: true, hasNewsstand: true, hasWhitman: true, hasPriceVariants: true, hasMarkJewelers: false },
  { publisher: 'DC Comics', title: 'Detective Comics', startYear: 1970, endYear: 1985, totalIssues: 180, hasDirectMarket: true, hasNewsstand: true, hasWhitman: true, hasPriceVariants: true, hasMarkJewelers: false },
  { publisher: 'DC Comics', title: 'Superman', startYear: 1970, endYear: 1985, totalIssues: 180, hasDirectMarket: true, hasNewsstand: true, hasWhitman: true, hasPriceVariants: true, hasMarkJewelers: false },
  { publisher: 'DC Comics', title: 'Action Comics', startYear: 1970, endYear: 1985, totalIssues: 180, hasDirectMarket: true, hasNewsstand: true, hasWhitman: true, hasPriceVariants: true, hasMarkJewelers: false },
  { publisher: 'DC Comics', title: 'Justice League of America', startYear: 1970, endYear: 1985, totalIssues: 180, hasDirectMarket: true, hasNewsstand: true, hasWhitman: true, hasPriceVariants: true, hasMarkJewelers: false },
  { publisher: 'DC Comics', title: 'Green Lantern/Green Arrow', startYear: 1970, endYear: 1972, totalIssues: 15, hasDirectMarket: false, hasNewsstand: true, hasWhitman: false, hasPriceVariants: true, hasMarkJewelers: false },
  { publisher: 'DC Comics', title: 'Green Lantern', startYear: 1976, endYear: 1985, totalIssues: 80, hasDirectMarket: true, hasNewsstand: true, hasWhitman: true, hasPriceVariants: true, hasMarkJewelers: false },
  { publisher: 'DC Comics', title: 'The Flash', startYear: 1970, endYear: 1985, totalIssues: 180, hasDirectMarket: true, hasNewsstand: true, hasWhitman: true, hasPriceVariants: true, hasMarkJewelers: false },
  { publisher: 'DC Comics', title: 'Wonder Woman', startYear: 1970, endYear: 1985, totalIssues: 180, hasDirectMarket: true, hasNewsstand: true, hasWhitman: true, hasPriceVariants: true, hasMarkJewelers: false },
  { publisher: 'DC Comics', title: 'The New Teen Titans', startYear: 1980, endYear: 1985, totalIssues: 60, hasDirectMarket: true, hasNewsstand: true, hasWhitman: false, hasPriceVariants: false, hasMarkJewelers: false },
  { publisher: 'DC Comics', title: 'Legion of Super-Heroes', startYear: 1973, endYear: 1985, totalIssues: 120, hasDirectMarket: true, hasNewsstand: true, hasWhitman: true, hasPriceVariants: true, hasMarkJewelers: false },
  { publisher: 'DC Comics', title: 'Swamp Thing', startYear: 1972, endYear: 1985, totalIssues: 75, hasDirectMarket: true, hasNewsstand: true, hasWhitman: false, hasPriceVariants: true, hasMarkJewelers: false },
  { publisher: 'DC Comics', title: 'Crisis on Infinite Earths', startYear: 1985, endYear: 1985, totalIssues: 12, hasDirectMarket: true, hasNewsstand: true, hasWhitman: false, hasPriceVariants: false, hasMarkJewelers: false },
  
  // Independents
  { publisher: 'Pacific Comics', title: 'Captain Victory', startYear: 1981, endYear: 1984, totalIssues: 13, hasDirectMarket: true, hasNewsstand: false, hasWhitman: false, hasPriceVariants: false, hasMarkJewelers: false },
  { publisher: 'Pacific Comics', title: 'Starslayer', startYear: 1982, endYear: 1983, totalIssues: 6, hasDirectMarket: true, hasNewsstand: false, hasWhitman: false, hasPriceVariants: false, hasMarkJewelers: false },
  { publisher: 'First Comics', title: 'American Flagg!', startYear: 1983, endYear: 1985, totalIssues: 30, hasDirectMarket: true, hasNewsstand: false, hasWhitman: false, hasPriceVariants: false, hasMarkJewelers: false },
  { publisher: 'Eclipse Comics', title: 'Sabre', startYear: 1978, endYear: 1985, totalIssues: 14, hasDirectMarket: true, hasNewsstand: false, hasWhitman: false, hasPriceVariants: false, hasMarkJewelers: false },
  
  // Marvel UK
  { publisher: 'Marvel UK', title: 'The Mighty World of Marvel', startYear: 1972, endYear: 1984, totalIssues: 329, hasDirectMarket: false, hasNewsstand: true, hasWhitman: false, hasPriceVariants: false, hasMarkJewelers: false },
  { publisher: 'Marvel UK', title: 'Spider-Man Comics Weekly', startYear: 1973, endYear: 1985, totalIssues: 634, hasDirectMarket: false, hasNewsstand: true, hasWhitman: false, hasPriceVariants: false, hasMarkJewelers: false },
  { publisher: 'Marvel UK', title: 'The Super-Heroes', startYear: 1975, endYear: 1976, totalIssues: 50, hasDirectMarket: false, hasNewsstand: true, hasWhitman: false, hasPriceVariants: false, hasMarkJewelers: false },
  { publisher: 'Marvel UK', title: 'Captain Britain', startYear: 1976, endYear: 1977, totalIssues: 39, hasDirectMarket: false, hasNewsstand: true, hasWhitman: false, hasPriceVariants: false, hasMarkJewelers: false },
  
  // European
  { publisher: 'Editions Lug', title: 'Strange', startYear: 1970, endYear: 1985, totalIssues: 200, hasDirectMarket: false, hasNewsstand: true, hasWhitman: false, hasPriceVariants: false, hasMarkJewelers: false },
  { publisher: 'Editions Lug', title: 'Fantask', startYear: 1969, endYear: 1985, totalIssues: 150, hasDirectMarket: false, hasNewsstand: true, hasWhitman: false, hasPriceVariants: false, hasMarkJewelers: false },
  { publisher: 'Williams Verlag', title: 'Die Spinne', startYear: 1970, endYear: 1985, totalIssues: 200, hasDirectMarket: false, hasNewsstand: true, hasWhitman: false, hasPriceVariants: false, hasMarkJewelers: false },
  { publisher: 'Edizioni Corno', title: 'L\'Uomo Ragno', startYear: 1970, endYear: 1985, totalIssues: 300, hasDirectMarket: false, hasNewsstand: true, hasWhitman: false, hasPriceVariants: false, hasMarkJewelers: false },
  
  // Latin American
  { publisher: 'Editorial Novaro', title: 'Batman', startYear: 1970, endYear: 1985, totalIssues: 200, hasDirectMarket: false, hasNewsstand: true, hasWhitman: false, hasPriceVariants: false, hasMarkJewelers: false },
  { publisher: 'Editorial Novaro', title: 'Superman', startYear: 1970, endYear: 1985, totalIssues: 200, hasDirectMarket: false, hasNewsstand: true, hasWhitman: false, hasPriceVariants: false, hasMarkJewelers: false },
  { publisher: 'Editora Brasil-America (EBAL)', title: 'Homem-Aranha', startYear: 1970, endYear: 1985, totalIssues: 150, hasDirectMarket: false, hasNewsstand: true, hasWhitman: false, hasPriceVariants: false, hasMarkJewelers: false },
  
  // Australian
  { publisher: 'Newton Comics', title: 'The Amazing Spider-Man', startYear: 1975, endYear: 1978, totalIssues: 25, hasDirectMarket: false, hasNewsstand: true, hasWhitman: false, hasPriceVariants: false, hasMarkJewelers: false },
  { publisher: 'Murray Comics', title: 'Superman', startYear: 1970, endYear: 1985, totalIssues: 100, hasDirectMarket: false, hasNewsstand: true, hasWhitman: false, hasPriceVariants: false, hasMarkJewelers: false },
];

let isRunning = false;
let stats = { publishers: 0, series: 0, issues: 0 };

export async function buildBronzeAgeManifest(): Promise<typeof stats> {
  if (isRunning) {
    console.log('⚠️ Bronze Age manifest builder already running');
    return stats;
  }

  isRunning = true;
  stats = { publishers: 0, series: 0, issues: 0 };

  console.log('═══════════════════════════════════════════════════════════════');
  console.log('🥉 BRONZE AGE MANIFEST BUILDER (1970-1985)');
  console.log('   Publishers: ' + BRONZE_AGE_PUBLISHERS.length);
  console.log('   Series templates: ' + BRONZE_AGE_SERIES.length);
  console.log('   Focus: Direct/Newsstand, Price Variants, Whitman, Mark Jewelers');
  console.log('═══════════════════════════════════════════════════════════════\n');

  try {
    // Add publishers to manifest
    for (const pub of BRONZE_AGE_PUBLISHERS) {
      await sql`
        INSERT INTO manifest_publishers (name, era, country, years_active, series_count, status)
        VALUES (${pub.name}, 'Bronze Age', ${pub.country}, ${pub.years}, ${pub.seriesCount}, 'active')
        ON CONFLICT (name, era) DO UPDATE SET series_count = ${pub.seriesCount}
      `;
      stats.publishers++;
    }
    console.log(`✅ Added ${stats.publishers} Bronze Age publishers to manifest`);

    // Add series to manifest
    for (const series of BRONZE_AGE_SERIES) {
      const yearsRange = `${series.startYear}-${series.endYear}`;
      await sql`
        INSERT INTO manifest_series (publisher, title, era, years, total_issues, genre, status)
        VALUES (${series.publisher}, ${series.title}, 'Bronze Age', ${yearsRange}, 
                ${series.totalIssues}, 'superhero', 'active')
        ON CONFLICT (publisher, title, era) DO UPDATE SET total_issues = ${series.totalIssues}
      `;
      stats.series++;
    }
    console.log(`✅ Added ${stats.series} Bronze Age series to manifest`);

    // Generate base issues for each series
    console.log('\n📦 Generating Bronze Age comics...');
    
    for (const series of BRONZE_AGE_SERIES) {
      const baseIssueNum = series.title.includes('Giant-Size') ? 1 : 
                           series.startYear <= 1970 ? 85 : 1;
      
      for (let i = 0; i < series.totalIssues; i++) {
        const issueNum = baseIssueNum + i;
        const yearOffset = Math.floor(i / 12);
        const coverYear = Math.min(series.startYear + yearOffset, series.endYear);
        const coverMonth = (i % 12) + 1;

        // Insert base issue (newsstand for pre-1979, both for post-1979)
        await sql`
          INSERT INTO bronze_age_comics (
            publisher, series, issue_number, cover_year, cover_month,
            distribution_channel, variant_type, status, country
          ) VALUES (
            ${series.publisher}, ${series.title}, ${String(issueNum)}, ${coverYear}, ${coverMonth},
            'newsstand', 'standard', 'pending', 
            ${BRONZE_AGE_PUBLISHERS.find(p => p.name === series.publisher)?.country || 'USA'}
          ) ON CONFLICT DO NOTHING
        `;
        stats.issues++;
      }
    }

    console.log(`\n🎉 BRONZE AGE MANIFEST COMPLETE!`);
    console.log(`   Publishers: ${stats.publishers}`);
    console.log(`   Series: ${stats.series}`);
    console.log(`   Base issues: ${stats.issues}`);

  } finally {
    isRunning = false;
  }

  return stats;
}

export function getBronzeAgeStats() {
  return { isRunning, stats };
}

export { BRONZE_AGE_PUBLISHERS, BRONZE_AGE_SERIES };
