import OpenAI from "openai";
import pg from "pg";
import { batchProcess } from "../../replit_integrations/batch/index.js";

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

interface KeyIssueAI {
  series: string;
  issue_number: string;
  publisher: string;
  cover_year: number;
  event_type: string;
  significance: string;
  character_name?: string;
  team_name?: string;
  creator_name?: string;
  villain_name?: string;
  story_arc_name?: string;
  description: string;
  era: string;
  source_attribution: string;
}

const PROMPTS: { category: string; prompt: string }[] = [
  {
    category: "DC Golden/Atomic Age",
    prompt: `List ALL key issue comic books from DC Comics (and predecessor National/All-American) from 1938-1956. Include EVERY first appearance, first villain, origin story, first cover appearance, team debut, and notable issue. Cover ALL characters including: Superman supporting cast (Lois Lane, Jimmy Olsen, Perry White, Brainiac, Bizarro, Metallo, Lex Luthor), Batman rogues gallery (Penguin, Two-Face, Scarecrow, Clayface, Mad Hatter, Hugo Strange, Deadshot), Wonder Woman villains (Cheetah, Ares, Circe), Green Lantern, Flash, Hawkman, Atom, Aquaman, Spectre, Sandman (Wesley Dodds), Starman, Hourman, Doctor Fate, Black Canary, Wildcat. Include Adventure Comics, More Fun Comics, Star Spangled Comics, World's Finest Comics. Include Canadian editions and price variants where known. Minimum 60 entries.`
  },
  {
    category: "Timely/Atlas Golden/Atomic Age",
    prompt: `List ALL key issue comic books from Timely Comics and Atlas Comics (Marvel predecessors) from 1939-1956. Include EVERY first appearance including: Human Torch, Sub-Mariner, Captain America, Bucky, Red Skull, Baron Zemo, Toro, Miss America, Whizzer, Blonde Phantom, Young Allies, All Winners Squad, Venus, Marvel Boy, Yellow Claw. Include war comics, horror comics (pre-Code), western comics. Cover series: Marvel Mystery Comics, All Winners Comics, USA Comics, Young Allies, Sub-Mariner Comics, Captain America Comics, Human Torch Comics, Venus, Marvel Tales, Journey Into Mystery (pre-Thor). Minimum 40 entries.`
  },
  {
    category: "Other Golden/Atomic Publishers",
    prompt: `List ALL key issue comic books from ALL OTHER publishers 1938-1956 (NOT DC or Timely/Atlas). Include: Fawcett (Captain Marvel/Shazam, Mary Marvel, Captain Marvel Jr, Mr. Mind, Black Adam, Spy Smasher), Quality Comics (Plastic Man, Spirit, Blackhawk, Uncle Sam), Fox Features (Blue Beetle, Phantom Lady), Fiction House (Sheena, Rangers Comics, Planet Comics), Lev Gleason (Daredevil/original, Crime Does Not Pay, Boy Comics), EC Comics (ALL horror/sci-fi/war titles: Tales from the Crypt, Vault of Horror, Haunt of Fear, Weird Science, Weird Fantasy, Two-Fisted Tales, Frontline Combat, MAD Magazine #1), Dell Comics (Disney, Uncle Scrooge by Carl Barks), Harvey Comics (Casper, Richie Rich), Archie Comics (Archie #1, first Betty, first Veronica, Pep Comics #22), Charlton Comics, ACG, Prize Comics, MLJ/Archie. Include pre-Code horror keys, crime comics keys, funny animal keys. Include Canadian "whites" editions. Minimum 50 entries.`
  },
  {
    category: "Marvel Silver Age Complete",
    prompt: `List ALL key issue comic books from Marvel Comics 1961-1970 that are NOT already commonly listed (assume the biggest keys like AF15, FF1, ASM1, Hulk 1, X-Men 1, Avengers 1, JIM 83 are already in the database). Focus on: ALL villain first appearances (Mysterio ASM #13, Kraven ASM #15, Green Goblin ASM #14, Shocker ASM #46, Rhino ASM #41, Kingpin ASM #50, Scorpion ASM #20, Electro ASM #9, Lizard ASM #6, Mole Man FF#1, Super-Skrull FF#18, Kang Avengers#8, Ultron Avengers#54-55, Abomination Tales to Astonish#90, Leader TtA#62-63, Enchantress JIM#103, Executioner, Hela, Absorbing Man, Destroyer, Wrecker, Annihilus FF Annual#6, Puppet Master FF#8, Red Ghost FF#13, Frightful Four FF#36, Ronan FF#65, Sentry#459, Ego TH#132), supporting cast appearances (Gwen Stacy ASM#31, Mary Jane Watson face reveal ASM#42, Harry Osborn, Aunt May, J Jonah Jameson, Betty Brant, Flash Thompson, Foggy Nelson, Karen Page, Rick Jones, Sharon Carter, Pepper Potts), team debuts, crossover events, costume changes. Include Tales of Suspense, Tales to Astonish, Strange Tales split books. Minimum 80 entries.`
  },
  {
    category: "DC Silver Age Complete",
    prompt: `List ALL key issue comic books from DC Comics 1956-1970 that expand beyond the commonly listed mega-keys. Include: ALL villain first appearances (Captain Cold Flash#106, Mirror Master Flash#105, Weather Wizard Flash#110, Gorilla Grodd Flash#106, Reverse-Flash Flash#139, Sinestro GL#7, Star Sapphire GL#16, Black Hand GL#29, Hector Hammond GL#5, Brainiac Action#242, Bizarro Superboy#68, Metallo Action#252, Parasite Action#340, Mr. Freeze Batman#121, Poison Ivy Batman#181, Clayface Det#298, Man-Bat Det#400, Catman Det#311, Blockbuster Det#345, Deathstroke), hero first appearances (Batgirl Det#359, Supergirl Action#252, Martian Manhunter Det#225, Adam Strange Showcase#17, Legion of Super-Heroes Adv#247, Atom Showcase#34, Hawkman B&B#34, Metal Men Showcase#37, Doom Patrol My Greatest Adventure#80, Teen Titans B&B#54, Deadman Strange Adventures#205, Creeper Showcase#73, Hawk and Dove Showcase#75, Batwoman Det#233, Ace the Bat-Hound Batman#92), team books, crossovers (JLA/JSA), landmark issues. Include Showcase, Brave and the Bold, DC Comics Presents. Minimum 80 entries.`
  },
  {
    category: "Marvel Bronze Age Expanded",
    prompt: `List ALL key issue comic books from Marvel Comics 1970-1984 beyond the commonly listed mega-keys. Focus on: ALL remaining first appearances (White Tiger, Nova, Jack of Hearts, Deathlok, Man-Thing, Brother Voodoo, Mantis, Shang-Chi, Sons of the Tiger, Tigra, Valkyrie, Hellcat, Misty Knight, Colleen Wing, Daughters of the Dragon, Jessica Drew/Spider-Woman, Jocasta, Machine Man, Dazzler, She-Hulk, Captain Universe, Madame Hydra/Viper, Bullseye, Taskmaster, Elektra, Hobgoblin, Mystique, Rogue, Emma Frost, Kitty Pryde, Phoenix/Dark Phoenix, Corsair, Starjammers, Forge, Rachel Summers, Psylocke, Madelyne Pryor, Caliban, Callisto, Morlocks, Marauders, New Mutants team, Cannonball, Sunspot, Wolfsbane, Magik, Warlock, Cypher, Karma, Mirage, Magma, all Micronauts, ROM). Include ALL key storylines (Kree-Skrull War, Secret Empire, Korvac Saga, Demon in a Bottle, Dark Phoenix Saga, Days of Future Past, Brood Saga, Contest of Champions, Secret Wars). Include ALL death issues, wedding issues, costume changes. Include price variants (30-cent, 35-cent variants). Include UK price variants. Minimum 100 entries.`
  },
  {
    category: "DC Bronze Age Expanded",
    prompt: `List ALL key issue comic books from DC Comics 1970-1984 beyond the commonly listed mega-keys. Include: ALL first appearances (Talia al Ghul Det#411, Man-Bat Det#400, Bronze Tiger, Vixen, Firestorm, Blue Devil, Amethyst, Vigilante, Atari Force, Warlord, Kamandi, OMAC, Mister Miracle, Big Barda, New Gods characters, Darkseid first in Jimmy Olsen#134, Orion, Desaad, Kalibak, Granny Goodness, Forever People, Black Racer, Metron, Lightray, Etrigan the Demon, Black Lightning, Thunder, Geo-Force, Halo, Katana, Looker, Captain Atom, Blue Beetle/Ted Kord, Question, Nightshade, Peacemaker), Jack Kirby's Fourth World complete keys, Green Lantern/Green Arrow run keys, O'Neil/Adams Batman keys, Swamp Thing keys, Jonah Hex keys, Warlord keys, Legion of Super-Heroes keys (Great Darkness Saga), ALL Neal Adams cover keys. Include Whitman variants, price variants (Mark Jewelers inserts). Minimum 80 entries.`
  },
  {
    category: "Copper Age Complete",
    prompt: `List ALL key issue comic books from ALL publishers 1984-1991. Include: DC (Crisis on Infinite Earths ALL key issues, Dark Knight Returns, Watchmen, Batman Year One, Killing Joke, Death in Family, Arkham Asylum, Lobo, Sandman, Shade, Animal Man by Grant Morrison, Doom Patrol by Morrison, All-Star Squadron, Infinity Inc, Millennium, Invasion, first Tim Drake, first Bane), Marvel (Secret Wars II, Mutant Massacre, Fall of the Mutants, Inferno, Atlantis Attacks, Acts of Vengeance, X-Factor #1-6 original Angel transformation, first Apocalypse X-Factor#5-6, first Psylocke UK Captain Britain, first Sabretooth full in Iron Fist, first Cable, first Deadpool, first Jubilee, first Gambit, Web of Spider-Man #1, Spectacular Spider-Man keys, Kraven's Last Hunt, Todd McFarlane Spider-Man run, Jim Lee X-Men), Image founders pre-Image work, Indie publishers (Comico: Mage, Grendel; First Comics: Nexus, Badger, American Flagg; Eclipse: Miracleman, Scout, DNAgents; Pacific: Captain Victory, Starslayer; Dark Horse early: Dark Horse Presents #1, first Concrete, first The Mask). Include ALL newsstand vs direct edition keys, Canadian price variants. Minimum 100 entries.`
  },
  {
    category: "Modern Age 1991-1999",
    prompt: `List ALL key issue comic books from ALL publishers 1991-1999. Include: Image Comics (Spawn complete keys, Savage Dragon, WildC.A.T.s, Youngblood, Cyberforce, Wetworks, Stormwatch, The Authority, Gen13, Witchblade, The Darkness, Savage Dragon, Pitt, Chapel, Badrock, Curse of the Spawn, Angela), Marvel (X-Force, X-Men Vol 2, Spider-Man 2099, Venom Lethal Protector, Carnage keys, Maximum Carnage, Clone Saga keys, Age of Apocalypse, Onslaught, Heroes Reborn, Heroes Return, Thunderbolts #1, Deadpool limited/ongoing, Cable/Deadpool, Generation X, Wolverine bone claws reveal, Death of Superman/Reign tie-ins on Marvel side), DC (Death of Superman, Reign of Supermen, Knightfall complete, KnightsEnd, Prodigal, No Man's Land, Cataclysm, Zero Hour, Kingdom Come, DC One Million, JLA by Morrison, Flash by Waid/Johns, Starman by Robinson, first Azrael, first Bane, first Harley Quinn), Vertigo (Preacher, Transmetropolitan, 100 Bullets, Y The Last Man early), Dark Horse (Hellboy, Sin City, The Mask, Concrete, Star Wars Dark Empire, Aliens vs Predator), Valiant complete keys (Harbinger, X-O Manowar, Rai, Bloodshot, Ninjak, Solar, Magnus, Turok, Archer & Armstrong, Shadowman, Eternal Warrior, Unity crossover), Malibu/Ultraverse. Minimum 100 entries.`
  },
  {
    category: "Independent Age 1999-2011",
    prompt: `List ALL key issue comic books from ALL publishers 1999-2011. Include: Marvel (Ultimate Spider-Man, Ultimate X-Men, Ultimates, Ultimate Fantastic Four, New Avengers, Civil War, Secret Invasion, Dark Reign, Siege, Fear Itself, House of M, Decimation, Messiah Complex, Second Coming, Annihilation, Annihilation Conquest, War of Kings, Realm of Kings, Thanos Imperative, World War Hulk, Planet Hulk, Old Man Logan, Wolverine Origins, X-23 complete, first Miles Morales, first Jessica Jones in Alias #1, first Maria Hill, first Amadeus Cho, first Sentry, first Ronin, first Hood, first Echo, first Young Avengers), DC (Identity Crisis, Infinite Crisis, 52, Final Crisis, Blackest Night, Brightest Day, Flashpoint, Batman RIP, Battle for the Cowl, first Damian Wayne, Green Lantern by Johns complete, Sinestro Corps War, Red Lanterns, Blue Lanterns, Black Lanterns, Batman Inc, first Red Hood return, first Batwoman Kate Kane, All-Star Superman, All-Star Batman & Robin), Image (Walking Dead ALL major keys through #100, Invincible keys, Chew, Morning Glories), IDW (30 Days of Night, Locke & Key, TMNT), Dark Horse (Hellboy/BPRD, Umbrella Academy), Boom Studios (Irredeemable), Dynamite (The Boys). Minimum 100 entries.`
  },
  {
    category: "Post-Modern Age 2011-2026",
    prompt: `List ALL key issue comic books from ALL publishers 2011-2026. Include: Marvel (first Miles Morales Ultimate Fallout #4, first Spider-Gwen, first Kamala Khan, first Jane Foster Thor, first America Chavez, first Riri Williams, first Moon Girl, first Silk, first Cindy Moon, first Gwenpool, first Knull, first Gorr the God Butcher, Immortal Hulk keys, first Cosmic Ghost Rider, King in Black, first Absolute Carnage, Venom by Cates keys, X-Men by Hickman/Krakoa era complete, House of X/Powers of X, first Moira X reveal, first Krakoa, first Orchis, Fall of X, X-Men #1 2024, Ultimate Universe 2024 relaunch, Blood Hunt, Gang War), DC (New 52 ALL first issues worth noting, Court of Owls, Death of the Family Joker, Batman Endgame, Dark Nights Metal, Dark Nights Death Metal, Doomsday Clock, Three Jokers, first Punchline Batman #89, first Clownhunter, first Flatline, Joker War, Fear State, Dark Crisis, Absolute Power, Batman by Snyder complete, Tom King Batman keys, DCeased, Injustice), Image (Saga keys, East of West, Deadly Class, Paper Girls, Die, Radiant Black, Department of Truth, Ice Cream Man, Something is Killing the Children Boom Studios, House of Slaughter, W0rldtr33, Local Man, Geiger), Other publishers (Boom Studios SIKTC, Oni Press, AfterShock, DSTLRY, Titan Comics, Ablaze). Include ALL ratio variant keys (1:10, 1:25, 1:50, 1:100, 1:200, 1:500, 1:1000), virgin variants, foil variants, convention exclusives (SDCC, NYCC, C2E2, ECCC), store exclusives (Midtown, Unknown, Frankie's), 2nd-6th print keys. Minimum 100 entries.`
  },
  {
    category: "Manga Complete",
    prompt: `List ALL key manga first appearances and landmark issues. Include Japanese publishers (Shueisha/Weekly Shonen Jump, Kodansha, Shogakukan, Square Enix, Hakusensha, Akita Shoten, Tokuma Shoten, ASCII Media Works, Kadokawa). Cover ALL major manga: Dragon Ball, One Piece, Naruto, Bleach, My Hero Academia, Demon Slayer, Jujutsu Kaisen, Chainsaw Man, Attack on Titan, Death Note, Fullmetal Alchemist, Hunter x Hunter, One Punch Man, Berserk, Vagabond, Slam Dunk, Yu Yu Hakusho, Rurouni Kenshin, Saint Seiya, Fist of the North Star, JoJo's Bizarre Adventure, Sailor Moon, Cardcaptor Sakura, Neon Genesis Evangelion, Ghost in the Shell, Akira, Nausicaa, Doraemon, Astro Boy, Lone Wolf and Cub, Golgo 13, Crying Freeman, City Hunter, Captain Tsubasa, Mazinger Z, Devilman, Getter Robo, Mobile Suit Gundam, Cowboy Bebop, Trigun, Inuyasha, Ranma 1/2, Urusei Yatsura, Maison Ikkoku, Monster, 20th Century Boys, Pluto, Tokyo Ghoul, Spy x Family, Dandadan, Sakamoto Days, Kaiju No. 8, Vinland Saga, Kingdom, Blue Lock. First volume/chapter, key story arcs, character first appearances. Minimum 80 entries.`
  },
  {
    category: "European BD Complete",
    prompt: `List ALL key European comic (bande dessinée) first appearances and landmark issues. Include: Franco-Belgian (Tintin ALL albums, Asterix ALL significant albums, Lucky Luke, Spirou, The Smurfs, Gaston Lagaffe, Blueberry, Valerian and Laureline, The Incal, Metabarons, Bouncer, Blacksad, XIII, Largo Winch, Thorgal, Yoko Tsuno, Blake and Mortimer, Alix, Corto Maltese, Hugo Pratt works), Italian fumetti (Diabolik, Dylan Dog, Tex Willer, Nathan Never, Martin Mystère, Julia, Zagor, Dampyr, Corto Maltese Italian editions, Alan Ford), British comics (2000 AD complete Judge Dredd keys, Strontium Dog, Rogue Trooper, Nemesis the Warlock, Slaine, ABC Warriors, V for Vendetta, Halo Jones, Miracleman/Marvelman, Warrior magazine, Eagle/Dan Dare, Beano/Dennis the Menace, Action comics UK, Battle, Charley's War, Tank Girl, Viz), Spanish comics (Mortadelo y Filemón, Capitán Trueno, El Jabato, Superlópez, 13 Rue del Percebe, Zipi y Zape), German comics (Fix und Foxi, Mosaik, Nick Knatterton, Perry Rhodan comics), Dutch comics (Suske en Wiske, Tom Poes), Scandinavian comics (Modesty Blaise by Holdaway/O'Donnell, Pondus, Nemi). Minimum 60 entries.`
  },
  {
    category: "Latin American and Global Comics",
    prompt: `List ALL key comic first appearances from Latin America, Asia (non-Japan), Middle East, and Africa. Include: Brazilian (Turma da Mônica/Monica's Gang ALL key first issues, O Tico-Tico, Ziraldo works, Mauricio de Sousa complete, Castelo Rá-Tim-Bum, Holy Avenger), Mexican (Kalimán complete keys, El Santo, Memín Pinguín, La Familia Burrón, El Libro Vaquero, Chanoc, El Payo, Fantomas, Hermelinda Linda, Los Supermachos, Los Agachados), Argentine (Mafalda, El Eternauta, Mort Cinder, Nippur de Lagash, Patoruzú, Cazador, El Loco Chavez, Inodoro Pereyra, Boogie el Aceitoso, Cybersix), Chilean (Condorito, Barrabases, Mampato), Colombian, Peruvian, Cuban comics, Korean manhwa (Solo Leveling, Tower of God, Noblesse, The Breaker, God of High School, Lookism, Sweet Home, Omniscient Reader, Beginning After the End, The Boxer), Chinese manhua (Chinese Hero, Storm Riders, Feng Shen Ji, The Ravages of Time, Martial Universe, Battle Through the Heavens, Soul Land, Douluo Dalu, The King's Avatar, Scissor Seven), Hong Kong manhua (Oriental Heroes, Dragon Tiger Gate, The Blood Sword), Taiwanese, Indian (Amar Chitra Katha, Nagraj, Super Commando Dhruva, Parmanu, Doga, Chacha Chaudhary, Suppandi, Tinkle), Filipino (Darna, Panday, Lastikman, Volta, Captain Barbell, Mars Ravelo characters), Thai comics, Indonesian comics, Turkish comics (Tommiks, Tarkan). Minimum 80 entries.`
  },
  {
    category: "Variant Types and Price Variants",
    prompt: `List ALL known significant VARIANT TYPES and PRICE VARIANT issues across comic history that command premium prices. Include: 
    - Price variants: 30-cent variants (1977 Marvel), 35-cent variants (1977-1978 Marvel like Star Wars #1 35c, Iron Fist #14 35c), Canadian price variants (1982-1988 Marvel/DC with higher cover prices), UK pence variants (Marvel/DC UK editions), Australian price variants
    - Newsstand vs Direct Edition splits: Key issues where newsstand editions are significantly rarer (post-1985 era, especially 1990s when newsstand print runs dropped below 10%)
    - Manufacturing variants: Mark Jewelers inserts (1970s-1980s Marvel), Whitman variants (1970s-1980s DC/Gold Key/Whitman), Diamond Comics distributors variants
    - Test market variants: Marvel multi-packs, Whitman 3-packs
    - Foreign edition keys: Mexican editions (Novaro, Editorial Vid), Brazilian editions (Editora Abril, Bloch), UK editions (Marvel UK, DC Thomson), Australian editions (Newton Comics, Murray/Planet Comics, Federal/Page Publications), Philippine editions (National Bookstore), Indian editions (Star/Rave Comics Marvel reprints), Spanish editions (Ediciones Vértice, Forum/Planeta), Italian editions (Editoriale Corno, Star Comics Italy, Panini Italy), French editions (Editions Lug, Semic, Panini France), German editions (Williams Verlag, Condor, Panini Germany), Japanese editions of American comics, South African editions
    For each entry specify the specific issue, the variant type, why it's significant, and approximate rarity. Minimum 60 entries.`
  }
];

async function generateKeyIssues(category: string, prompt: string): Promise<KeyIssueAI[]> {
  console.log(`[AI] Generating: ${category}...`);

  const systemPrompt = `You are a world-class comic book historian and price guide expert with encyclopedic knowledge of Overstreet, CGC census data, GoCollect, and international comics markets. Generate comprehensive key issue data.

RULES:
1. Return ONLY a JSON array of objects. No markdown, no explanation, no wrapping.
2. Each object must have these exact fields:
   - series (string): Exact series title as published
   - issue_number (string): Issue number (e.g. "1", "181", "Annual 16")
   - publisher (string): Publisher name
   - cover_year (number): Cover date year
   - event_type (string): One of: ${VALID_EVENT_TYPES.join(', ')}
   - significance (string): One of: ${VALID_SIGNIFICANCE.join(', ')}
   - character_name (string or null): Character involved
   - team_name (string or null): Team involved
   - creator_name (string or null): Key creator(s)
   - villain_name (string or null): Villain involved
   - story_arc_name (string or null): Story arc name
   - description (string): Brief factual description
   - era (string): One of: ${VALID_ERAS.join(', ')}
     Era boundaries: GOLDEN_AGE(1938-1945), ATOMIC_AGE(1946-1955), SILVER_AGE(1956-1969), BRONZE_AGE(1970-1983), COPPER_AGE(1984-1991), MODERN_AGE(1991-1999), INDEPENDENT_AGE(1999-2010), POST_MODERN_AGE(2011-present)
   - source_attribution (string): "Overstreet", "CGC Census", "GoCollect", "Historical", "ComicBookRealm", or "Key Collector"
3. Be ACCURATE with cover dates, issue numbers, and character names. Do not invent issues that don't exist.
4. Include the variant_detail in description when the entry is about a specific variant (e.g. "35-cent price variant", "Canadian price variant", "newsstand edition", "UK pence variant").
5. For international comics, use the original language title with English translation in description.
6. EVERY entry must be a real, verifiable comic book issue.`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4.1-mini",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: prompt }
      ],
      max_tokens: 16384,
    });

    const content = response.choices[0]?.message?.content || "[]";

    let cleaned = content.trim();
    if (cleaned.startsWith("```json")) cleaned = cleaned.slice(7);
    if (cleaned.startsWith("```")) cleaned = cleaned.slice(3);
    if (cleaned.endsWith("```")) cleaned = cleaned.slice(0, -3);
    cleaned = cleaned.trim();

    const parsed = JSON.parse(cleaned) as KeyIssueAI[];

    const validated = parsed.filter(item => {
      if (!item.series || !item.issue_number || !item.publisher || !item.cover_year || !item.description) return false;
      if (!VALID_EVENT_TYPES.includes(item.event_type)) {
        item.event_type = 'OTHER';
      }
      if (!VALID_SIGNIFICANCE.includes(item.significance)) {
        item.significance = 'NOTABLE';
      }
      if (!VALID_ERAS.includes(item.era)) {
        if (item.cover_year <= 1945) item.era = 'GOLDEN_AGE';
        else if (item.cover_year <= 1955) item.era = 'ATOMIC_AGE';
        else if (item.cover_year <= 1969) item.era = 'SILVER_AGE';
        else if (item.cover_year <= 1983) item.era = 'BRONZE_AGE';
        else if (item.cover_year <= 1991) item.era = 'COPPER_AGE';
        else if (item.cover_year <= 1999) item.era = 'MODERN_AGE';
        else if (item.cover_year <= 2010) item.era = 'INDEPENDENT_AGE';
        else item.era = 'POST_MODERN_AGE';
      }
      return true;
    });

    console.log(`[AI] ${category}: Generated ${parsed.length} entries, ${validated.length} valid`);
    return validated;
  } catch (err: any) {
    console.error(`[AI] Error generating ${category}:`, err.message);
    return [];
  }
}

async function insertKeyIssues(issues: KeyIssueAI[]): Promise<{ inserted: number; skipped: number }> {
  let inserted = 0;
  let skipped = 0;

  for (const ki of issues) {
    try {
      const check = await pool.query(
        `SELECT id FROM key_issue_events WHERE series = $1 AND issue_number = $2 AND event_type = $3 AND publisher = $4 LIMIT 1`,
        [ki.series, ki.issue_number, ki.event_type, ki.publisher]
      );
      if (check.rows.length > 0) {
        skipped++;
        continue;
      }

      await pool.query(
        `INSERT INTO key_issue_events (
          series, issue_number, publisher, cover_year, event_type, significance,
          character_name, team_name, creator_name, villain_name, story_arc_name,
          description, era, source_attribution, verified
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
        [
          ki.series, ki.issue_number, ki.publisher, ki.cover_year,
          ki.event_type, ki.significance,
          ki.character_name || null, ki.team_name || null,
          ki.creator_name || null, ki.villain_name || null,
          ki.story_arc_name || null,
          ki.description, ki.era, ki.source_attribution, false
        ]
      );
      inserted++;
    } catch (err: any) {
      console.error(`[INSERT] Error on ${ki.series} #${ki.issue_number}:`, err.message);
    }
  }

  return { inserted, skipped };
}

async function main() {
  console.log(`[EXPAND] Starting AI-powered key issue expansion — ${PROMPTS.length} categories`);

  const before = await pool.query('SELECT COUNT(*) as cnt FROM key_issue_events');
  console.log(`[EXPAND] Starting count: ${before.rows[0].cnt}`);

  let totalInserted = 0;
  let totalSkipped = 0;

  for (const { category, prompt } of PROMPTS) {
    const issues = await generateKeyIssues(category, prompt);
    if (issues.length > 0) {
      const { inserted, skipped } = await insertKeyIssues(issues);
      totalInserted += inserted;
      totalSkipped += skipped;
      console.log(`[EXPAND] ${category}: +${inserted} new, ${skipped} skipped`);
    }
    await new Promise(r => setTimeout(r, 2000));
  }

  const after = await pool.query('SELECT COUNT(*) as cnt FROM key_issue_events');
  const byEra = await pool.query('SELECT era, COUNT(*) as cnt FROM key_issue_events GROUP BY era ORDER BY era');
  const bySignificance = await pool.query('SELECT significance, COUNT(*) as cnt FROM key_issue_events GROUP BY significance ORDER BY cnt DESC');
  const byPublisher = await pool.query('SELECT publisher, COUNT(*) as cnt FROM key_issue_events GROUP BY publisher ORDER BY cnt DESC LIMIT 30');
  const byEventType = await pool.query('SELECT event_type, COUNT(*) as cnt FROM key_issue_events GROUP BY event_type ORDER BY cnt DESC LIMIT 15');

  console.log(`\n[EXPAND] ═══ FINAL RESULTS ═══`);
  console.log(`[EXPAND] Total inserted: ${totalInserted} | Skipped: ${totalSkipped}`);
  console.log(`[EXPAND] Total in database: ${after.rows[0].cnt}`);
  console.log(`\n[EXPAND] By Era:`);
  for (const row of byEra.rows) console.log(`  ${row.era}: ${row.cnt}`);
  console.log(`\n[EXPAND] By Significance:`);
  for (const row of bySignificance.rows) console.log(`  ${row.significance}: ${row.cnt}`);
  console.log(`\n[EXPAND] Top Publishers:`);
  for (const row of byPublisher.rows) console.log(`  ${row.publisher}: ${row.cnt}`);
  console.log(`\n[EXPAND] Top Event Types:`);
  for (const row of byEventType.rows) console.log(`  ${row.event_type}: ${row.cnt}`);

  await pool.end();
  console.log('[EXPAND] Done');
}

main().catch(e => { console.error(e); process.exit(1); });
