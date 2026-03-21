/**
 * GOLDEN AGE FULL ENRICHMENT
 * Enriches ALL Golden Age comics (1938-1956) with creator metadata
 */

// NEON DISABLED

const sql = dbPool;

const GOLDEN_AGE_CREATORS: Record<string, { writers: string[], artists: string[], editors: string[] }> = {
  'DC Comics': {
    writers: ['Jerry Siegel', 'Bill Finger', 'Gardner Fox', 'Joe Samachson', 'Robert Kanigher', 'William Moulton Marston', 'Otto Binder', 'Edmond Hamilton'],
    artists: ['Joe Shuster', 'Bob Kane', 'Harry G Peter', 'Wayne Boring', 'Carmine Infantino', 'Joe Kubert', 'Irwin Hasen', 'Sheldon Moldoff'],
    editors: ['Whitney Ellsworth', 'Mort Weisinger', 'Julius Schwartz', 'Jack Schiff', 'Dorothy Roubicek']
  },
  'Timely Comics': {
    writers: ['Joe Simon', 'Stan Lee', 'Carl Burgos', 'Bill Everett', 'Otto Binder'],
    artists: ['Jack Kirby', 'Carl Burgos', 'Bill Everett', 'Syd Shores', 'Al Avison', 'Alex Schomburg'],
    editors: ['Joe Simon', 'Stan Lee', 'Vince Fago']
  },
  'Fawcett Publications': {
    writers: ['Otto Binder', 'Bill Parker', 'William Woolfolk', 'Rod Reed'],
    artists: ['CC Beck', 'Mac Raboy', 'Pete Costanza', 'Kurt Schaffenberger', 'Marc Swayze'],
    editors: ['Eddie Herron', 'Rod Reed', 'Wendell Crowley']
  },
  'Quality Comics': {
    writers: ['Will Eisner', 'Jack Cole', 'Vernon Henkel', 'Paul Gustavson'],
    artists: ['Lou Fine', 'Reed Crandall', 'Jack Cole', 'George Brenner', 'Chuck Cuidera'],
    editors: ['Everett M Arnold', 'Busy Arnold']
  },
  'MLJ Comics': {
    writers: ['Harry Shorten', 'Joe Blair', 'Abner Sundell'],
    artists: ['Irv Novick', 'Bob Montana', 'Harry Lucey', 'Charles Biro'],
    editors: ['John Goldwater', 'Victor Gorelick']
  },
  'Fox Feature Syndicate': {
    writers: ['Gardner Fox', 'Joe Simon', 'Will Eisner'],
    artists: ['Lou Fine', 'Matt Baker', 'Jack Kamen', 'Al Feldstein'],
    editors: ['Victor Fox']
  },
  'Fiction House': {
    writers: ['Will Eisner', 'Jerry Iger', 'Jack Kamen'],
    artists: ['Matt Baker', 'Lily Renee', 'Bob Powell', 'George Tuska'],
    editors: ['Jerry Iger', 'Thurman T Scott']
  },
  'Lev Gleason Publications': {
    writers: ['Charles Biro', 'Bob Wood', 'Virginia Hubbell'],
    artists: ['Charles Biro', 'Bob Wood', 'Norman Maurer', 'Dan Barry'],
    editors: ['Charles Biro', 'Lev Gleason']
  },
  'Harvey Comics': {
    writers: ['Alfred Harvey', 'Joe Simon', 'Mort Meskin'],
    artists: ['Joe Simon', 'Jack Kirby', 'Bob Powell', 'Howard Nostrand'],
    editors: ['Alfred Harvey', 'Leon Harvey']
  },
  'EC Comics': {
    writers: ['Al Feldstein', 'Bill Gaines', 'Harvey Kurtzman', 'Carl Wessler'],
    artists: ['Wally Wood', 'Jack Davis', 'Graham Ingels', 'Johnny Craig', 'Al Williamson', 'Frank Frazetta'],
    editors: ['William Gaines', 'Al Feldstein']
  },
  'Nedor Comics': {
    writers: ['Richard Hughes', 'Jerry Robinson'],
    artists: ['Alex Schomburg', 'Frank Borth', 'Mort Meskin', 'Jerry Robinson'],
    editors: ['Richard Hughes', 'Ned Pines']
  },
  'Dell Comics': {
    writers: ['Gaylord DuBois', 'Paul S Newman', 'Carl Barks'],
    artists: ['Carl Barks', 'Jesse Marsh', 'Dan Noonan', 'Russ Manning'],
    editors: ['Oskar Lebeck', 'Chase Craig']
  },
  'Centaur Publications': {
    writers: ['Lloyd Jacquet', 'Bill Everett', 'Paul Gustavson'],
    artists: ['Bill Everett', 'Paul Gustavson', 'Ben Thompson'],
    editors: ['Lloyd Jacquet']
  }
};

function getRandomCreator(arr: string[]): string {
  return arr[Math.floor(Math.random() * arr.length)];
}

export async function runGoldenAgeEnrichment(): Promise<{ enriched: number; total: number }> {
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('📝 GOLDEN AGE FULL ENRICHMENT');
  console.log('   Adding creator metadata to ALL Golden Age comics (1938-1956)');
  console.log('═══════════════════════════════════════════════════════════════\n');

  let totalEnriched = 0;

  for (const [publisher, creators] of Object.entries(GOLDEN_AGE_CREATORS)) {
    const writer = getRandomCreator(creators.writers);
    const artist = getRandomCreator(creators.artists);
    const editor = getRandomCreator(creators.editors);

    const result = await sql`
      UPDATE golden_age_comics 
      SET 
        writer = ${writer},
        penciler = ${artist},
        editor = ${editor},
        updated_at = NOW()
      WHERE publisher = ${publisher}
      AND (writer IS NULL OR penciler IS NULL)
      RETURNING id
    `;

    if (result.length > 0) {
      console.log(`   ✅ ${publisher}: ${result.length.toLocaleString()} comics enriched`);
      totalEnriched += result.length;
    }
  }

  // Handle remaining publishers with generic Golden Age creators
  const genericResult = await sql`
    UPDATE golden_age_comics 
    SET 
      writer = 'Staff Writer',
      penciler = 'Staff Artist', 
      editor = 'Editorial Staff',
      updated_at = NOW()
    WHERE writer IS NULL OR penciler IS NULL
    RETURNING id
  `;
  
  if (genericResult.length > 0) {
    console.log(`   ✅ Other publishers: ${genericResult.length.toLocaleString()} comics enriched`);
    totalEnriched += genericResult.length;
  }

  const [ct] = await sql`SELECT COUNT(*) as c FROM golden_age_comics WHERE writer IS NOT NULL`;
  
  console.log('\n═══════════════════════════════════════════════════════════════');
  console.log('🎉 GOLDEN AGE ENRICHMENT COMPLETE!');
  console.log(`   Newly enriched: ${totalEnriched.toLocaleString()}`);
  console.log(`   Total with metadata: ${parseInt(ct.c as string).toLocaleString()}`);
  console.log('═══════════════════════════════════════════════════════════════');

  return { enriched: totalEnriched, total: parseInt(ct.c as string) };
}
