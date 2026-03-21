import OpenAI from "openai";
import pg from "pg";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

const pool = new pg.Pool({ connectionString: process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL, max: 5 });

const VALID_EVENT_TYPES = [
  'FIRST_APPEARANCE', 'FIRST_CAMEO', 'FIRST_COVER', 'FIRST_FULL', 'FIRST_TEAM',
  'FIRST_VILLAIN', 'FIRST_COSTUME', 'FIRST_ORIGIN', 'DEATH', 'RESURRECTION',
  'WEDDING', 'IDENTITY_REVEAL', 'CROSSOVER', 'STORY_ARC_START', 'STORY_ARC_END',
  'STORY_ARC_KEY', 'ORIGIN', 'RETCON', 'NEW_POWER', 'TITLE_CHANGE',
  'VOLUME_START', 'VOLUME_END', 'FINAL_ISSUE', 'ANNIVERSARY', 'LANDMARK_NUMBER',
  'CREATOR_RUN_START', 'CREATOR_RUN_END', 'CREATOR_FIRST_WORK', 'HISTORIC_COVER',
  'BANNED_ISSUE', 'RECALLED', 'ERROR_VARIANT', 'LOW_PRINT_RUN', 'NEWSSTAND_ONLY',
  'DIRECT_ONLY', 'CGC_CENSUS_LOW', 'MEDIA_ADAPTATION_SOURCE', 'PRICE_RECORD', 'OTHER'
];
const VALID_SIGNIFICANCE = ['MEGA_KEY', 'MAJOR_KEY', 'MINOR_KEY', 'MICRO_KEY', 'NOTABLE'];
const VALID_ERAS = ['GOLDEN_AGE', 'ATOMIC_AGE', 'SILVER_AGE', 'BRONZE_AGE', 'COPPER_AGE', 'MODERN_AGE', 'INDEPENDENT_AGE', 'POST_MODERN_AGE'];

const categoryIndex = parseInt(process.argv[2] || "0");

const SYSTEM_PROMPT = `You are a world-class comic book historian with encyclopedic knowledge of Overstreet, CGC census, GoCollect, and international comics markets.

RULES:
1. Return ONLY a valid JSON array. No markdown, no explanation.
2. Each object: { series, issue_number, publisher, cover_year, event_type, significance, character_name, team_name, creator_name, villain_name, story_arc_name, description, era, source_attribution }
3. event_type must be one of: ${VALID_EVENT_TYPES.join(', ')}
4. significance must be one of: ${VALID_SIGNIFICANCE.join(', ')}
5. era must be one of: ${VALID_ERAS.join(', ')}
   Boundaries: GOLDEN_AGE(1938-1945), ATOMIC_AGE(1946-1955), SILVER_AGE(1956-1969), BRONZE_AGE(1970-1983), COPPER_AGE(1984-1991), MODERN_AGE(1991-1999), INDEPENDENT_AGE(1999-2010), POST_MODERN_AGE(2011+)
6. source_attribution: "Overstreet", "CGC Census", "GoCollect", "Historical", "Key Collector"
7. ONLY real, verifiable comics. No invented issues.
8. Null fields use null, not empty string.`;

const CATEGORIES: { name: string; prompt: string }[] = [
  { name: "DC Golden/Atomic",
    prompt: `List 60+ key issues from DC/National/All-American Comics 1938-1956. Include ALL first appearances: Superman villains (Lex Luthor Action#23, Brainiac Action#242, Bizarro Superboy#68, Metallo Action#252, Toyman Action#64, Prankster Action#51, Mr. Mxyzptlk Superman#30, Parasite), Batman rogues (Penguin Det#58, Two-Face Det#66, Scarecrow World's Finest#3, Clayface Det#40, Mad Hatter Batman#49, Hugo Strange Det#36, Deadshot Batman#59, Killer Moth Batman#63, Firefly Det#184, Calendar Man Det#259), Wonder Woman villains (Cheetah WW#6, Ares, Circe, Giganta), supporting cast (Lois Lane, Jimmy Olsen, Perry White, Alfred, Commissioner Gordon, Batcave first, Batmobile first, Utility Belt first). Include Green Lantern, Flash, Hawkman, Atom, Aquaman, Spectre, Sandman, Starman, Hourman, Doctor Fate, Black Canary, Wildcat, Mr. Terrific, Vigilante, Johnny Thunder, Liberty Belle, Guardian. Cover Adventure Comics, More Fun, Star Spangled, World's Finest, Sensation Comics.` },
  { name: "Timely/Atlas/Fawcett/Quality/Other Golden",
    prompt: `List 50+ key issues from ALL non-DC publishers 1938-1956. Timely: Human Torch, Sub-Mariner, Captain America, Bucky, Red Skull, Baron Zemo, Toro, Miss America, Whizzer, Young Allies, All Winners Squad, Venus, Yellow Claw, Marvel Boy. Fawcett: Captain Marvel/Shazam, Mary Marvel, Captain Marvel Jr, Mr. Mind, Black Adam, Spy Smasher, Bulletman, Minute-Man. Quality: Plastic Man, The Spirit (by Will Eisner), Blackhawk, Uncle Sam, Doll Man, Human Bomb, Phantom Lady, Ray. EC Comics: Tales from Crypt, Vault of Horror, Haunt of Fear, Weird Science, Weird Fantasy, MAD #1, Two-Fisted Tales, Frontline Combat, Crime SuspenStories, Shock SuspenStories. Fox: Blue Beetle, Phantom Lady. Fiction House: Sheena, Planet Comics, Rangers. Lev Gleason: Crime Does Not Pay, Daredevil (original). Archie: Pep #22, Archie#1, first Betty, first Veronica, first Jughead. Dell: Uncle Scrooge, Walt Disney Comics. Harvey: Casper, Richie Rich. Charlton, ACG, Prize.` },
  { name: "Marvel Silver Age Extended",
    prompt: `List 80+ key issues from Marvel Comics 1961-1970 BEYOND the biggest mega-keys. Focus on ALL villain firsts: Mysterio ASM#13, Kraven ASM#15, Scorpion ASM#20, Shocker ASM#46, Rhino ASM#41, Electro ASM#9, Lizard ASM#6, Hobgoblin, Beetle ASM#21, Molten Man ASM#28, Mole Man FF#1, Super-Skrull FF#18, Kang Avengers#8, Ultron Avengers#54-55, Enchantress JIM#103, Executioner, Hela, Absorbing Man JIM#114, Wrecker, Destroyer, Annihilus FF Annual#6, Puppet Master FF#8, Red Ghost FF#13, Frightful Four FF#36, Ronan FF#65, Ego Thor#132, Hela Thor#133, Sif JIM#102, Baron Mordo ST#111, Dormammu ST#126, Living Tribunal ST#157, Mandarin TOS#50, Titanium Man TOS#69, Crimson Dynamo TOS#46. Supporting cast: Gwen Stacy ASM#31, MJ face reveal ASM#42, Harry Osborn, Betty Brant ASM#4, Ned Leeds ASM#18, Captain Stacy ASM#56, Sharon Carter TOS#75, Pepper Potts/Happy Hogan TOS#45, Rick Jones, Jarvis. Include Sub-Mariner keys, Nick Fury Agent of SHIELD keys, Captain Marvel keys, Doctor Strange keys, Inhumans keys.` },
  { name: "DC Silver Age Extended",
    prompt: `List 80+ key issues from DC Comics 1956-1970 BEYOND the main mega-keys. ALL villain firsts: Captain Cold Flash#106, Mirror Master Flash#105, Weather Wizard Flash#110, Gorilla Grodd Flash#106, Reverse-Flash Flash#139, Heat Wave Flash#140, Captain Boomerang Flash#117, Sinestro GL#7, Star Sapphire GL#16, Black Hand GL#29, Hector Hammond GL#5, Mr. Freeze Batman#121, Poison Ivy Batman#181, Blockbuster Det#345, Catman Det#311, Brainiac Action#242, Bizarro Superboy#68, Metallo Action#252, Parasite Action#340, General Zod Adv#283, Mongul. Hero firsts: Batgirl Det#359, Supergirl Action#252, Martian Manhunter Det#225, Adam Strange Showcase#17, Legion of Super-Heroes Adv#247, Atom Showcase#34, Hawkman B&B#34, Metal Men Showcase#37, Doom Patrol My Greatest Adventure#80, Teen Titans B&B#54, Deadman Strange Adventures#205, Creeper Showcase#73, Hawk & Dove Showcase#75, Batwoman Det#233, Elongated Man Flash#112, Zatanna Hawkman#4. Include Suicide Squad B&B#25, JLA/JSA crossovers, Flash of Two Worlds.` },
  { name: "Marvel Bronze Age Extended",
    prompt: `List 100+ key issues from Marvel Comics 1970-1984. ALL first appearances not yet covered: Nova Nova#1, Deathlok Astonishing Tales#25, Man-Thing Savage Tales#1, Brother Voodoo Strange Tales#169, Mantis Avengers#112, White Tiger Deadly Hands#19, Jack of Hearts Deadly Hands#22, Tigra Giant-Size Creatures#1, Valkyrie Avengers#83, Hellcat Avengers#144, Misty Knight Marvel Premiere#21, Colleen Wing Marvel Premiere#19, Paladin Daredevil#150, Machine Man 2001#8, US Agent Captain America#323, Quasar Incredible Hulk#234, Captain Universe Micronauts#8, Corsair X-Men#107, Starjammers X-Men#107, Mystique Ms.Marvel#16, Rogue Avengers Annual#10, Rachel Summers UXM#141, Madelyne Pryor UXM#168, Caliban UXM#148, Callisto UXM#169, Forge UXM#184, Psylocke Captain Britain#8, Karma Marvel Team-Up#100, Cannonball Marvel GN#4, Sunspot, Wolfsbane, Mirage, Magma, Warlock NM#18, Cypher NM#13, Doug Ramsey, Magik NM#14, Rom ROM#1, Micronauts Micronauts#1, Cloak & Dagger PPSSM#64. ALL story arcs: Kree-Skrull War Avengers#89-97, Secret Empire CA#169-175, Korvac Saga Avengers#167-177, Contest of Champions, Secret Wars. Deaths: Captain Marvel Death of CM GN, Elektra DD#181, Phoenix X-Men#137. Price variants: 30-cent, 35-cent. UK pence copies.` },
  { name: "DC Bronze Age Extended",
    prompt: `List 80+ key issues from DC Comics 1970-1984. ALL first appearances: Talia al Ghul Det#411, Man-Bat Det#400, Bronze Tiger Richard Dragon#1, Vixen Action#521, Firestorm Firestorm#1, Blue Devil, Amethyst, Warlord 1st Issue Special#8, Kamandi Kamandi#1, OMAC Kamandi, Mister Miracle Mister Miracle#1, Big Barda Mister Miracle#4, New Gods (Darkseid first Jimmy Olsen#134, Orion New Gods#1, Desaad Forever People#2, Kalibak New Gods#1, Granny Goodness Mister Miracle#2, DeSaad, Black Racer New Gods#3, Metron New Gods#1, Lightray New Gods#1, Forever People), Etrigan Demon#1, Black Lightning Black Lightning#1, Geo-Force B&B#200, Halo B&B#200, Katana B&B#200, Looker, Captain Atom, Blue Beetle/Ted Kord, Question, Nightshade, Peacemaker. Include Jack Kirby Fourth World keys, O'Neil/Adams Batman & GL/GA complete, Neal Adams cover keys, Swamp Thing by Wrightson, Jonah Hex keys, Legion Great Darkness Saga, Whitman variants, Mark Jewelers inserts.` },
  { name: "Copper Age All Publishers",
    prompt: `List 100+ key issues from ALL publishers 1984-1991. DC: Crisis on Infinite Earths keys (#1,#7 Supergirl death, #8 Flash death, #12), DKR, Watchmen, Year One, Killing Joke, Death in Family, Arkham Asylum, first Tim Drake Batman#436, first Bane Vengeance of Bane#1, Sandman#1, Animal Man#1, Doom Patrol#19, Shade#1, Hellblazer#1, Lobo first in Omega Men#3, Suicide Squad#1. Marvel: Secret Wars II, Mutant Massacre UXM#210-213, Fall of Mutants, Inferno, Acts of Vengeance, first Apocalypse X-Factor#5-6, first Mr. Sinister UXM#221, first Sabretooth full, first Cable NM#87, first Deadpool NM#98, first Jubilee UXM#244, first Gambit UXM#266, Web of Spider-Man#1, Kraven's Last Hunt, McFarlane ASM run, Jim Lee X-Men, all symbiote keys, Wolverine ongoing#1, Punisher ongoing keys. Indies: First Comics, Comico, Eclipse, Pacific, Dark Horse early, Mage, Grendel, Nexus, American Flagg, Miracleman, DNAgents. Newsstand vs direct keys, Canadian price variants.` },
  { name: "Modern Age 1991-1999",
    prompt: `List 100+ key issues from ALL publishers 1991-1999. Image: Spawn #1-#9, first Angela Spawn#9, Savage Dragon#1, WildC.A.T.s#1, Youngblood#1, Cyberforce#1, Gen13#1, Witchblade#1, Darkness#1, Stormwatch, Authority#1. Marvel: X-Men#1 (8M copies), X-Force#1-2, Spider-Man 2099#1, Venom Lethal Protector#1, first Carnage ASM#361, Maximum Carnage, Clone Saga keys (first Ben Reilly, first Kaine, first Scarlet Spider), Age of Apocalypse, Onslaught, Heroes Reborn, Heroes Return, Thunderbolts#1, Deadpool limited#1, Deadpool ongoing#1, Generation X#1, first Blink, Wolverine#100 bone claws, Fantastic Four#375. DC: Death of Superman#75, Reign of Supermen (all 4 first appearances), Knightfall (Bane breaks back Batman#497), KnightsEnd, Zero Hour, Kingdom Come, JLA#1 Morrison, Starman#1, Flash by Waid keys, first Kyle Rayner GL#48, first Connor Hawke GA#0, first Cassandra Cain Batman#567. Vertigo: Preacher#1, Transmetropolitan#1, 100 Bullets#1. Valiant complete keys. Dark Horse: Hellboy, Sin City, Mask, Star Wars Dark Empire. Malibu Ultraverse keys.` },
  { name: "Independent Age 1999-2011",
    prompt: `List 100+ key issues from ALL publishers 1999-2011. Marvel: Ultimate Spider-Man#1, Ultimate X-Men#1, Ultimates#1, New Avengers#1, first Jessica Jones Alias#1, first Sentry Sentry#1, first Ronin New Avengers#11, first Hood New Avengers#35, first Young Avengers Young Avengers#1, first Amadeus Cho Amazing Fantasy#15 (2006), first Runaways Runaways#1, Civil War#1-7, Secret Invasion, Dark Reign, Siege, Fear Itself, House of M, Annihilation, War of Kings, Planet Hulk, World War Hulk, Old Man Logan Wolverine#66, X-23 origin, first X-23 NYX#3, Wolverine Origins, first Laura Kinney solo. DC: Identity Crisis, Infinite Crisis, 52 weekly, Final Crisis, Blackest Night (all lantern corps first keys), Brightest Day, Flashpoint, Batman RIP, Battle for Cowl, first Damian Wayne Batman#655, GL by Johns keys (Sinestro Corps War, Blackest Night), All-Star Superman, Red Robin, Batman Inc. Image: Walking Dead#1,#2,#19,#27,#48,#100, Invincible keys, Chew#1. IDW: 30 Days of Night, Locke & Key. Dark Horse: Umbrella Academy#1, BPRD. Boom: Irredeemable. Dynamite: The Boys#1.` },
  { name: "Post-Modern Age 2011-2026",
    prompt: `List 100+ key issues from ALL publishers 2011-2026. Marvel: first Miles Morales Ultimate Fallout#4, first Spider-Gwen Edge of Spider-Verse#2, first Kamala Khan CWII#1/Ms Marvel#1, first Jane Foster Thor#1, first Silk Amazing Spider-Man#1 (2014), first Cindy Moon, first Gwenpool, first Knull Venom#3, first Gorr Thor God of Thunder#2, first Cosmic Ghost Rider Thanos#13, House of X/Powers of X, first Moira X reveal, X-Men Hickman era, King in Black, Venom by Cates, Immortal Hulk, Absolute Carnage, first Punchline Batman#89, first Clownhunter, Court of Owls Batman#1, Death of Family, Endgame, Dark Nights Metal, Death Metal, Doomsday Clock, Three Jokers, DCeased, Joker War. Image: Saga#1, East of West#1, Deadly Class, Paper Girls#1, Radiant Black#1, Department of Truth#1, Ice Cream Man. Boom: Something is Killing Children#1, House of Slaughter. IDW, AfterShock, DSTLRY keys. Include ALL significant ratio variants (1:25, 1:50, 1:100), convention exclusives.` },
  { name: "Manga Complete",
    prompt: `List 80+ key manga first chapters/volumes. Include ALL major series: Dragon Ball, One Piece, Naruto, Bleach, My Hero Academia, Demon Slayer, Jujutsu Kaisen, Chainsaw Man, Attack on Titan, Death Note, Fullmetal Alchemist, Hunter x Hunter, One Punch Man, Berserk, Vagabond, Slam Dunk, Yu Yu Hakusho, Rurouni Kenshin, Saint Seiya, Fist of the North Star, JoJo's Bizarre Adventure (all parts), Sailor Moon, Cardcaptor Sakura, Neon Genesis Evangelion, Ghost in the Shell, Akira, Nausicaa, Doraemon, Astro Boy, Lone Wolf and Cub, Golgo 13, City Hunter, Captain Tsubasa, Mazinger Z, Devilman, Mobile Suit Gundam Origin, Cowboy Bebop, Trigun, Inuyasha, Ranma 1/2, Monster, 20th Century Boys, Tokyo Ghoul, Spy x Family, Dandadan, Sakamoto Days, Kaiju No. 8, Vinland Saga, Kingdom, Blue Lock, Dr. Stone, Promised Neverland, Haikyuu, Kuroko's Basketball, Black Clover, Fire Force, Fairy Tail, Seven Deadly Sins, Boruto. Include publisher (Shueisha, Kodansha, Shogakukan, etc).` },
  { name: "European BD Complete",
    prompt: `List 60+ key European comics. Franco-Belgian: Tintin (Hergé) key albums, Asterix key albums, Lucky Luke, Spirou, Smurfs, Gaston Lagaffe, Blueberry, Valerian and Laureline, The Incal, Metabarons, Blacksad, XIII, Largo Winch, Thorgal, Yoko Tsuno, Blake and Mortimer, Alix. Italian: Diabolik, Dylan Dog, Tex Willer, Nathan Never, Martin Mystère, Zagor, Alan Ford, Corto Maltese. British: 2000 AD Judge Dredd keys, Strontium Dog, Rogue Trooper, Nemesis, Slaine, ABC Warriors, V for Vendetta, Halo Jones, Miracleman, Dan Dare, Tank Girl, Charley's War. Spanish: Mortadelo y Filemón, Capitán Trueno, El Jabato, Superlópez. German: Fix und Foxi, Perry Rhodan. Dutch: Suske en Wiske, Tom Poes.` },
  { name: "Latin American and Global",
    prompt: `List 80+ key comics from Latin America, Asia (non-Japan), and rest of world. Brazilian: Turma da Mônica all major firsts, Holy Avenger. Mexican: Kalimán, El Santo, Memín Pinguín, La Familia Burrón, Fantomas. Argentine: Mafalda, El Eternauta, Mort Cinder, Nippur de Lagash, Patoruzú, Cybersix, Cazador. Chilean: Condorito, Mampato. Korean manhwa: Solo Leveling, Tower of God, Noblesse, The Breaker, God of High School, Lookism, Sweet Home, Omniscient Reader, Beginning After the End. Chinese manhua: Chinese Hero, Storm Riders, Feng Shen Ji, Ravages of Time, Battle Through Heavens, Soul Land, The King's Avatar. Hong Kong: Oriental Heroes, Dragon Tiger Gate. Indian: Amar Chitra Katha, Nagraj, Super Commando Dhruva, Parmanu, Doga, Chacha Chaudhary, Tinkle. Filipino: Darna, Panday, Captain Barbell, Lastikman. Turkish: Tarkan.` },
  { name: "Variants and Price Variants",
    prompt: `List 60+ significant VARIANT editions that command premium prices. Include: 35-cent variants (Star Wars#1, Iron Fist#14, 30+ Marvel titles 1977), 30-cent variants (1976 Marvel), Canadian price variants (1982-1988 Marvel/DC higher cover prices, key issues: ASM#238, #252, #298-300, NM#87, #98, Secret Wars#8, X-Men#266, Hulk#340, Wolverine#1), UK pence variants (Marvel UK editions of key issues), Whitman variants (DC 1970s-80s, Star Wars, Gold Key), Mark Jewelers inserts (Marvel 1970s-80s), newsstand editions (1990s keys where newsstand <10% of print run), foreign editions: Mexican Novaro editions of DC/Marvel, Brazilian Editora Abril Marvel editions, Australian Newton Comics reprints, Italian Editoriale Corno Marvel editions, French Editions Lug, German Williams Verlag, Spanish Ediciones Vértice, Philippine editions. Include specific issue numbers and why each variant is significant.` }
];

async function run() {
  const cat = CATEGORIES[categoryIndex];
  if (!cat) {
    console.log(`Invalid category index: ${categoryIndex}. Valid: 0-${CATEGORIES.length - 1}`);
    process.exit(1);
  }

  console.log(`[CAT ${categoryIndex}] ${cat.name}...`);
  
  const response = await openai.chat.completions.create({
    model: "gpt-4.1-mini",
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: cat.prompt }
    ],
    max_tokens: 16384,
  });

  const content = response.choices[0]?.message?.content || "[]";
  let cleaned = content.trim();
  if (cleaned.startsWith("```json")) cleaned = cleaned.slice(7);
  if (cleaned.startsWith("```")) cleaned = cleaned.slice(3);
  if (cleaned.endsWith("```")) cleaned = cleaned.slice(0, -3);
  cleaned = cleaned.trim();

  let parsed: any[];
  try {
    parsed = JSON.parse(cleaned);
  } catch (e) {
    console.error(`[CAT ${categoryIndex}] JSON parse error. Content starts with:`, cleaned.substring(0, 200));
    await pool.end();
    process.exit(1);
  }

  console.log(`[CAT ${categoryIndex}] Parsed ${parsed.length} entries`);

  let inserted = 0, skipped = 0, errors = 0;

  for (const ki of parsed) {
    if (!ki.series || !ki.issue_number || !ki.publisher || !ki.cover_year || !ki.description) { errors++; continue; }
    if (!VALID_EVENT_TYPES.includes(ki.event_type)) ki.event_type = 'OTHER';
    if (!VALID_SIGNIFICANCE.includes(ki.significance)) ki.significance = 'NOTABLE';
    if (!VALID_ERAS.includes(ki.era)) {
      if (ki.cover_year <= 1945) ki.era = 'GOLDEN_AGE';
      else if (ki.cover_year <= 1955) ki.era = 'ATOMIC_AGE';
      else if (ki.cover_year <= 1969) ki.era = 'SILVER_AGE';
      else if (ki.cover_year <= 1983) ki.era = 'BRONZE_AGE';
      else if (ki.cover_year <= 1991) ki.era = 'COPPER_AGE';
      else if (ki.cover_year <= 1999) ki.era = 'MODERN_AGE';
      else if (ki.cover_year <= 2010) ki.era = 'INDEPENDENT_AGE';
      else ki.era = 'POST_MODERN_AGE';
    }

    try {
      const check = await pool.query(
        `SELECT id FROM key_issue_events WHERE series = $1 AND issue_number = $2 AND event_type = $3 AND publisher = $4 LIMIT 1`,
        [ki.series, ki.issue_number, ki.event_type, ki.publisher]
      );
      if (check.rows.length > 0) { skipped++; continue; }

      await pool.query(
        `INSERT INTO key_issue_events (series, issue_number, publisher, cover_year, event_type, significance, character_name, team_name, creator_name, villain_name, story_arc_name, description, era, source_attribution, verified) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
        [ki.series, ki.issue_number, ki.publisher, ki.cover_year, ki.event_type, ki.significance, ki.character_name||null, ki.team_name||null, ki.creator_name||null, ki.villain_name||null, ki.story_arc_name||null, ki.description, ki.era, ki.source_attribution||'AI Generated', false]
      );
      inserted++;
    } catch (err: any) {
      console.error(`  Error: ${ki.series}#${ki.issue_number}: ${err.message}`);
      errors++;
    }
  }

  const total = await pool.query('SELECT COUNT(*) as cnt FROM key_issue_events');
  console.log(`[CAT ${categoryIndex}] ${cat.name}: +${inserted} new, ${skipped} dupes, ${errors} errors`);
  console.log(`[CAT ${categoryIndex}] Total in DB: ${total.rows[0].cnt}`);
  await pool.end();
}

run().catch(e => { console.error(e); process.exit(1); });
