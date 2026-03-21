import OpenAI from "openai";
import fs from "fs";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

const catIdx = parseInt(process.argv[2] || "0");

const VALID_EVENT_TYPES = 'FIRST_APPEARANCE, FIRST_CAMEO, FIRST_COVER, FIRST_FULL, FIRST_TEAM, FIRST_VILLAIN, FIRST_COSTUME, FIRST_ORIGIN, DEATH, RESURRECTION, WEDDING, IDENTITY_REVEAL, CROSSOVER, STORY_ARC_START, STORY_ARC_END, STORY_ARC_KEY, ORIGIN, RETCON, NEW_POWER, TITLE_CHANGE, VOLUME_START, VOLUME_END, FINAL_ISSUE, ANNIVERSARY, LANDMARK_NUMBER, CREATOR_RUN_START, CREATOR_RUN_END, CREATOR_FIRST_WORK, HISTORIC_COVER, BANNED_ISSUE, RECALLED, ERROR_VARIANT, LOW_PRINT_RUN, NEWSSTAND_ONLY, DIRECT_ONLY, CGC_CENSUS_LOW, MEDIA_ADAPTATION_SOURCE, PRICE_RECORD, OTHER';

const CATS = [
  `DC Comics 1938-1956: ALL key first appearances. Superman villains (Lex Luthor Action#23, Brainiac Action#242, Bizarro Superboy#68, Toyman Action#64, Prankster Action#51, Mxyzptlk Superman#30), Batman rogues (Penguin Det#58, Two-Face Det#66, Scarecrow World's Finest#3, Clayface Det#40, Mad Hatter Batman#49, Hugo Strange Det#36, Deadshot Batman#59, Killer Moth Batman#63, Catman Det#311), Wonder Woman villains (Cheetah WW#6, Ares), supporting cast (Lois Lane, Jimmy Olsen, Alfred, Commissioner Gordon, Perry White). Include Aquaman, Spectre, Doctor Fate, Black Canary, Wildcat, Mr. Terrific, Guardian, Vigilante, Johnny Thunder, Liberty Belle. 50+ entries.`,

  `Non-DC publishers 1938-1956: Timely (Red Skull, Baron Zemo, Toro, Miss America, Whizzer, Young Allies, All Winners Squad, Venus, Yellow Claw, Marvel Boy), Fawcett (Mary Marvel, Captain Marvel Jr, Mr. Mind, Black Adam, Spy Smasher, Bulletman), Quality (Spirit by Eisner, Blackhawk, Uncle Sam, Doll Man, Phantom Lady, Ray), EC Comics (ALL titles: Tales from Crypt, Vault of Horror, Haunt of Fear, Weird Science, Weird Fantasy, MAD#1, Crime SuspenStories), Fox (Blue Beetle, Phantom Lady), Lev Gleason (Crime Does Not Pay), Archie (Pep#22, Archie#1, first Betty, Veronica, Jughead), Dell (Uncle Scrooge by Barks), Harvey. 50+ entries.`,

  `Marvel Comics 1961-1970 EXTENDED: ALL villain firsts beyond mega-keys: Mysterio ASM#13, Kraven ASM#15, Scorpion ASM#20, Electro ASM#9, Lizard ASM#6, Shocker ASM#46, Rhino ASM#41, Beetle ASM#21, Mole Man, Super-Skrull FF#18, Kang Avengers#8, Ultron Avengers#54, Enchantress JIM#103, Absorbing Man JIM#114, Mandarin TOS#50, Dormammu ST#126, Baron Mordo ST#111, Living Tribunal ST#157, Annihilus FF Annual#6, Puppet Master FF#8, Ronan FF#65, Ego Thor#132, Hela, Sif JIM#102. Supporting: Gwen Stacy ASM#31, MJ reveal ASM#42, Betty Brant, Sharon Carter TOS#75, Pepper Potts. Captain Marvel, Nick Fury, Silver Surfer, Inhumans keys. 70+ entries.`,

  `DC Comics 1956-1970 EXTENDED: ALL firsts beyond mega-keys. Villains: Captain Cold Flash#106, Mirror Master, Weather Wizard Flash#110, Gorilla Grodd, Reverse-Flash Flash#139, Heat Wave, Captain Boomerang Flash#117, Sinestro GL#7, Star Sapphire GL#16, Black Hand GL#29, Mr. Freeze Batman#121, Poison Ivy Batman#181, Metallo Action#252, Parasite Action#340, General Zod. Heroes: Batgirl Det#359, Supergirl Action#252, Martian Manhunter Det#225, Adam Strange Showcase#17, Legion of Super-Heroes, Atom Showcase#34, Hawkman B&B#34, Metal Men Showcase#37, Doom Patrol, Teen Titans B&B#54, Deadman, Creeper, Batwoman Det#233, Elongated Man Flash#112, Zatanna, Suicide Squad B&B#25. 70+ entries.`,

  `Marvel 1970-1984 EXTENDED: ALL firsts beyond mega-keys: Nova, Deathlok, Man-Thing, Brother Voodoo, Mantis, White Tiger, Tigra, Valkyrie, Hellcat, Misty Knight, Colleen Wing, Machine Man, Captain Universe, Corsair, Starjammers, Mystique Ms.Marvel#16, Rogue Avengers Annual#10, New Mutants full team, Cloak & Dagger, ROM, Micronauts, Bullseye DD#131, Elektra DD#168, Paladin, US Agent. Story arcs: Kree-Skrull War, Secret Empire, Korvac Saga, Demon in Bottle. Deaths: Captain Marvel GN, Elektra DD#181. 30c/35c price variants, UK pence variants. 70+ entries.`,

  `DC 1970-1984 EXTENDED: ALL firsts: Talia Det#411, Man-Bat Det#400, Firestorm, Black Lightning, Darkseid Jimmy Olsen#134, Orion, Big Barda, Mr. Miracle, Forever People, Etrigan Demon#1, Kamandi, OMAC, Warlord, Geo-Force, Halo, Katana, Peacemaker, Blue Beetle Ted Kord, Question, Captain Atom, Swamp Thing by Wrightson, Jonah Hex. Fourth World complete, GL/GA run, Legion Great Darkness Saga, Whitman variants. 60+ entries.`,

  `ALL publishers 1984-1991 Copper Age: DC (Crisis on Infinite Earths keys, DKR, Watchmen, Year One, Killing Joke, first Tim Drake Batman#436, Bane, Sandman#1, Animal Man, Doom Patrol Morrison, Hellblazer#1, Lobo Omega Men#3, Suicide Squad#1), Marvel (first Apocalypse X-Factor#5-6, Mr. Sinister UXM#221, Sabretooth, Cable NM#87, Deadpool NM#98, Jubilee UXM#244, Gambit UXM#266, Wolverine ongoing#1, Kraven's Last Hunt, McFarlane ASM, Venom keys), Indies (Dark Horse Presents#1, Mage, Grendel, Miracleman, American Flagg). Newsstand/direct, Canadian variants. 80+ entries.`,

  `ALL publishers 1991-1999 Modern Age: Image (Spawn keys, Angela Spawn#9, Savage Dragon, WildCATs, Youngblood, Witchblade, Darkness, Gen13, Authority#1, Stormwatch), Marvel (X-Men#1 1991, X-Force, Spider-Man 2099, first Carnage ASM#361, Clone Saga keys, Age of Apocalypse, Onslaught, Thunderbolts#1, Deadpool ongoing, Generation X, Wolverine#100), DC (Death of Superman, Reign, Knightfall, Zero Hour, Kingdom Come, JLA Morrison, first Kyle Rayner GL#48, Cassandra Cain), Vertigo (Preacher, Transmetropolitan, 100 Bullets), Valiant (Harbinger, X-O, Rai, Bloodshot, Ninjak, Unity), Dark Horse (Hellboy, Sin City). 80+ entries.`,

  `ALL publishers 1999-2011 Independent Age: Marvel (Ultimate universe, New Avengers, first Jessica Jones Alias#1, first Young Avengers, Civil War, Secret Invasion, House of M, Annihilation, Planet Hulk, World War Hulk, Old Man Logan, first X-23 NYX#3, first Runaways, Sentry), DC (Identity Crisis, Infinite Crisis, 52, Final Crisis, Blackest Night, Flashpoint, first Damian Wayne, GL Johns run, All-Star Superman, Batman RIP), Image (Walking Dead keys#1-100, Invincible, Chew), IDW (30 Days Night, Locke & Key), Boom (Irredeemable), Dynamite (The Boys). 80+ entries.`,

  `ALL publishers 2011-2026 Post-Modern: Marvel (Miles Morales, Spider-Gwen, Kamala Khan, Jane Foster Thor, Silk, Knull Venom#3, Gorr Thor GoT#2, Cosmic Ghost Rider, House of X, King in Black, Immortal Hulk), DC (Court of Owls, Punchline Batman#89, Dark Nights Metal, Death Metal, Doomsday Clock, Three Jokers, DCeased, Joker War), Image (Saga, Department of Truth, Ice Cream Man, Radiant Black), Boom (SIKTC, House of Slaughter). Ratio variants 1:25-1:1000, convention exclusives. 80+ entries.`,

  `MANGA: ALL major series first volumes/chapters. Dragon Ball, One Piece, Naruto, Bleach, My Hero Academia, Demon Slayer, Jujutsu Kaisen, Chainsaw Man, Attack on Titan, Death Note, Fullmetal Alchemist, Hunter x Hunter, One Punch Man, Berserk, Vagabond, Slam Dunk, Yu Yu Hakusho, Saint Seiya, Fist of North Star, JoJo (all parts), Sailor Moon, Evangelion, Ghost in Shell, Akira, Nausicaa, Doraemon, Astro Boy, Lone Wolf & Cub, Golgo 13, Captain Tsubasa, Mazinger Z, Devilman, Gundam Origin, Cowboy Bebop, Trigun, Inuyasha, Ranma, Monster, Tokyo Ghoul, Spy x Family, Dandadan, Vinland Saga, Kingdom, Blue Lock, Dr. Stone, Promised Neverland, Haikyuu, Black Clover, Fairy Tail. 70+ entries.`,

  `EUROPEAN COMICS: Franco-Belgian (Tintin albums, Asterix, Lucky Luke, Spirou, Smurfs, Gaston, Blueberry, Valerian, Incal, Metabarons, Blacksad, XIII, Largo Winch, Thorgal, Blake & Mortimer). Italian (Diabolik, Dylan Dog, Tex Willer, Nathan Never, Martin Mystère, Zagor, Alan Ford, Corto Maltese). British (2000 AD Dredd keys, Strontium Dog, Rogue Trooper, V for Vendetta, Miracleman, Dan Dare, Tank Girl, Charley's War). Spanish (Mortadelo, Capitán Trueno, El Jabato). German/Dutch/Scandinavian. 60+ entries.`,

  `LATIN AMERICAN & GLOBAL: Brazilian (Turma da Mônica, Holy Avenger), Mexican (Kalimán, El Santo, Memín Pinguín, La Familia Burrón, Fantomas, Chanoc), Argentine (Mafalda, El Eternauta, Mort Cinder, Nippur, Patoruzú, Cybersix), Chilean (Condorito, Mampato). Korean manhwa (Solo Leveling, Tower of God, Noblesse, God of High School, Lookism, Sweet Home, Omniscient Reader). Chinese manhua (Chinese Hero, Storm Riders, Feng Shen Ji, Ravages of Time, Soul Land). Indian (Amar Chitra Katha, Nagraj, Dhruva, Doga, Chacha Chaudhary, Tinkle). Filipino (Darna, Panday, Captain Barbell). Turkish (Tarkan). 70+ entries.`,

  `VARIANT EDITIONS & PRICE VARIANTS: 35-cent variants (Star Wars#1, Iron Fist#14, 30+ Marvel 1977), 30-cent variants (1976 Marvel), Canadian price variants (1982-1988 key issues: ASM#238,252,298-300, NM#87,98, SW#8, X-Men#266, Hulk#340, Wolverine#1), UK pence variants, Whitman variants (DC 1970s-80s), Mark Jewelers inserts, newsstand editions (1990s keys where newsstand<10%), foreign editions: Mexican Novaro, Brazilian Editora Abril, Australian Newton Comics, Italian Editoriale Corno, French Editions Lug, German Williams Verlag, Spanish Vértice, Philippine editions. 60+ entries.`
];

async function run() {
  const prompt = CATS[catIdx];
  if (!prompt) { console.log(`Invalid index ${catIdx}. Valid: 0-${CATS.length-1}`); process.exit(1); }

  console.log(`[GEN ${catIdx}] Calling AI...`);

  const sys = `You are a comic book historian. Return ONLY a JSON array. Each object: {series, issue_number, publisher, cover_year (number), event_type (one of: ${VALID_EVENT_TYPES}), significance (MEGA_KEY/MAJOR_KEY/MINOR_KEY/MICRO_KEY/NOTABLE), character_name, team_name, creator_name, villain_name, story_arc_name, description, era (GOLDEN_AGE/ATOMIC_AGE/SILVER_AGE/BRONZE_AGE/COPPER_AGE/MODERN_AGE/INDEPENDENT_AGE/POST_MODERN_AGE), source_attribution}. Era cutoffs: GOLDEN(1938-1945),ATOMIC(1946-1955),SILVER(1956-1969),BRONZE(1970-1983),COPPER(1984-1991),MODERN(1991-1999),INDEPENDENT(1999-2010),POST_MODERN(2011+). Null fields=null. ONLY real verified comics. No markdown wrapping.`;

  const r = await openai.chat.completions.create({
    model: "gpt-4.1-mini",
    messages: [{ role: "system", content: sys }, { role: "user", content: prompt }],
    max_tokens: 16384,
    temperature: 0.3,
  });

  const content = r.choices[0]?.message?.content || "[]";
  let cleaned = content.trim();
  if (cleaned.startsWith("```")) cleaned = cleaned.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '');

  const outFile = `/tmp/key_issues_cat_${catIdx}.json`;
  fs.writeFileSync(outFile, cleaned);
  
  try {
    const parsed = JSON.parse(cleaned);
    console.log(`[GEN ${catIdx}] Generated ${parsed.length} entries -> ${outFile}`);
  } catch {
    console.log(`[GEN ${catIdx}] Wrote raw response -> ${outFile} (parse failed, check manually)`);
  }
}

run().catch(e => { console.error(e.message); process.exit(1); });
