const PUBLISHER_RULES: Array<{ name: string; patterns: RegExp }> = [
  // ── US MAJOR ──
  { name: 'Marvel', patterns: /\b(marvel|spider.?man|x.?men|avengers?|hulk|iron.?man|captain america|thor|wolverine|fantastic four|daredevil|punisher|deadpool|venom|black panther|doctor strange|moon knight|she.?hulk|ms\.?\s?marvel|ghost rider|silver surfer|blade|elektra|nova|hawkeye|ant.?man|wasp|scarlet witch|black widow|luke cage|iron fist|jessica jones|shang.?chi|new mutants|excalibur|alpha flight|squadron supreme|thunderbolts|runaways|young avengers|secret wars|civil war|infinity gauntlet|annihilation|house of m|age of apocalypse|marvels|marvel comics|marvel super.?heroes|marvel two.?in.?one|marvel premiere|marvel spotlight|marvel team.?up|marvel tales|astonishing|uncanny|incredible|amazing|spectacular|sensational|web of|mighty|invincible iron|immortal|savage|journey into mystery|tales of suspense|tales to astonish|strange tales)\b/i },
  { name: 'DC Comics', patterns: /\b(dc comics|batman|superman|wonder woman|justice league|flash|green lantern|aquaman|green arrow|teen titans|action comics|detective comics|swamp thing|sandman|hellblazer|watchmen|crisis on|infinite crisis|dark knight|harley quinn|batgirl|batwoman|nightwing|robin|red hood|suicide squad|doom patrol|legion of super|supergirl|superboy|shazam|firestorm|hawkman|hawkgirl|zatanna|constantine|metal men|booster gold|blue beetle|question|atom|spectre|starman|power girl|justice society|world'?s finest|brave and the bold|all.?star|new 52|rebirth|black label|vertigo|wildstorm|milestone|dc universe|adventure comics)\b/i },
  { name: 'Image Comics', patterns: /\b(image comics|spawn|walking dead|invincible|saga |savage dragon|witchblade|darkness\b|cyberforce|youngblood|gen13|stormwatch|authority|planetary|chew|east of west|monstress|die\b|ice cream man|paper girls|black science|descender|ascender|deadly class|criminal|kill or be killed|southern bastards|manhattan projects|wicked \+ divine|lazarus |sex criminals|rat queens|outcast|nailbiter|birthright|oblivion song)\b/i },
  { name: 'Dark Horse', patterns: /\b(dark horse|hellboy|bprd|b\.p\.r\.d|sin city|the mask\b|barb wire|ghost\b|x |aliens\b|predator|terminator|star wars dark horse|buffy|angel\b|conan dark horse|usagi yojimbo|grendel|concrete|next men|comics greatest world|dark horse presents|300\b|umbrella academy|black hammer)\b/i },
  { name: 'IDW Publishing', patterns: /\b(idw|transformers|g\.?i\.?\s?joe|teenage mutant|tmnt|star trek|ghostbusters|my little pony|sonic the hedgehog|locke.?key|30 days of night|wynonna earp|dungeons.?dragons|magic.?gathering)\b/i },

  // ── US MAJOR-INDIE ──
  { name: 'Archie Comics', patterns: /\b(archie|betty|veronica|jughead|josie.?pussycats|sabrina|riverdale|sonic archie|mega man archie|red circle|mlj|archie adventure)\b/i },
  { name: 'Valiant', patterns: /\b(valiant|x.?o manowar|harbinger|bloodshot|shadowman|rai\b|ninjak|quantum and woody|archer.?armstrong|faith\b|divinity|imperium|unity\b|eternal warrior)\b/i },
  { name: 'BOOM! Studios', patterns: /\b(boom! studios|boom studios|boom!|lumberjanes|mighty morphin|power rangers|something is killing|once.?future|wynd|house of slaughter|keanu reeves)\b/i },
  { name: 'Dynamite Entertainment', patterns: /\b(dynamite entertainment|dynamite|red sonja|vampirella|army of darkness|project superpowers|lone ranger dynamite|zorro dynamite|james bond dynamite)\b/i },
  { name: 'Oni Press', patterns: /\b(oni press|oni\b|scott pilgrim|rick and morty|letter 44|sixth gun|stumptown|queen.?country)\b/i },
  { name: 'AfterShock Comics', patterns: /\b(aftershock|animosity|babyteeth|american monster)\b/i },
  { name: 'AWA Studios', patterns: /\b(awa studios|awa\b|artists writers artisans)\b/i },
  { name: 'Scout Comics', patterns: /\b(scout comics)\b/i },
  { name: 'Vault Comics', patterns: /\b(vault comics)\b/i },
  { name: 'Mad Cave Studios', patterns: /\b(mad cave)\b/i },
  { name: 'Ablaze', patterns: /\b(ablaze publishing|ablaze\b)\b/i },
  { name: 'Titan Comics', patterns: /\b(titan comics|titan books|doctor who titan|tank girl)\b/i },
  { name: 'Abstract Studio', patterns: /\b(abstract studio|strangers in paradise|terry moore|rachel rising|motor girl)\b/i },

  // ── US CLASSIC / GOLDEN AGE ──
  { name: 'Timely Comics', patterns: /\b(timely comics|timely|human torch timely|sub.?mariner timely|captain america timely|all.?winners|all.?select|mystic comics timely|daring comics|marvel mystery|miss america|usa comics|young allies)\b/i },
  { name: 'Atlas Comics', patterns: /\b(atlas comics|atlas\/marvel|atlas|menace|astonishing atlas|journey into unknown|mystery tales|mystic atlas|strange tales atlas|world of fantasy|world of suspense)\b/i },
  { name: 'EC Comics', patterns: /\b(ec comics|ec\b|tales from the crypt|vault of horror|haunt of fear|weird science|weird fantasy|shock suspenstories|crime suspenstories|mad magazine|frontline combat|two.?fisted tales|impact ec|incredible science)\b/i },
  { name: 'Fawcett Comics', patterns: /\b(fawcett|captain marvel fawcett|whiz comics|spy smasher|bulletman|minute.?man|master comics|captain marvel jr|mary marvel|marvel family)\b/i },
  { name: 'Dell Comics', patterns: /\b(dell comics|dell\b|dell publishing|four color|walt disney dell|looney tunes dell|lone ranger dell|tarzan dell|magnus)\b/i },
  { name: 'Gold Key', patterns: /\b(gold key|doctor solar|turok|magnus robot|star trek gold|twilight zone gold|boris karloff)\b/i },
  { name: 'Harvey Comics', patterns: /\b(harvey comics|harvey|casper|richie rich|hot stuff|wendy the witch|sad sack|little lotta|little dot|little audrey|baby huey|friendly ghost|harvey hits)\b/i },
  { name: 'Charlton Comics', patterns: /\b(charlton|blue beetle charlton|captain atom charlton|peacemaker charlton|question charlton|e-man|yang\b)\b/i },
  { name: 'Quality Comics', patterns: /\b(quality comics|quality|plastic man quality|blackhawk quality|spirit quality|uncle sam quality|doll man|hit comics)\b/i },
  { name: 'Fiction House', patterns: /\b(fiction house|planet comics|wings comics|jungle comics|sheena|rangers comics|fight comics)\b/i },
  { name: 'Fox Features', patterns: /\b(fox features|fox comics|blue beetle fox|phantom lady|wonderworld|mystery men|flame fox)\b/i },
  { name: 'Lev Gleason', patterns: /\b(lev gleason|crime does not pay|daredevil lev|silver streak|boy comics)\b/i },
  { name: 'MLJ/Archie', patterns: /\b(mlj|shield mlj|hangman|black hood|pep comics|zip comics|top.?notch)\b/i },
  { name: 'Nedor/Standard/Better', patterns: /\b(nedor|standard comics|better publications|thrilling comics|exciting comics|startling comics|wonder comics|fighting yank|black terror|american eagle)\b/i },
  { name: 'Centaur Publications', patterns: /\b(centaur publications|centaur|amazing man|arrow centaur|fantoman)\b/i },
  { name: 'ACG', patterns: /\b(acg|american comics group|adventures into|forbidden worlds|herbie|unknown worlds)\b/i },
  { name: 'Tower Comics', patterns: /\b(tower comics|thunder agents|t\.h\.u\.n\.d\.e\.r)\b/i },
  { name: 'Warren Publishing', patterns: /\b(warren publishing|warren|creepy|eerie|vampirella warren|blazing combat|1984 magazine|comix international)\b/i },
  { name: 'Whitman', patterns: /\b(whitman|whitman comics|gold key whitman)\b/i },
  { name: 'St. John Publications', patterns: /\b(st\.?\s?john|saint john)\b/i },
  { name: 'Hillman Periodicals', patterns: /\b(hillman|airboy|heap\b|clue comics)\b/i },
  { name: 'Avon Comics', patterns: /\b(avon comics|avon periodicals|avon publications)\b/i },
  { name: 'Ace Comics', patterns: /\b(ace comics|ace magazines|ace periodicals)\b/i },
  { name: 'Ajax-Farrell', patterns: /\b(ajax.?farrell|ajax comics|farrell publications)\b/i },
  { name: 'Ziff-Davis', patterns: /\b(ziff.?davis)\b/i },
  { name: 'Prize Comics', patterns: /\b(prize comics|prize publications|headline comics|young romance prize)\b/i },
  { name: 'Eastern Color', patterns: /\b(eastern color|famous funnies)\b/i },

  // ── US MODERN INDIE / UNDERGROUND ──
  { name: 'Fantagraphics', patterns: /\b(fantagraphics|love and rockets|hate\b|eightball|acme novelty|usagi yojimbo fanta|zap comix)\b/i },
  { name: 'Drawn & Quarterly', patterns: /\b(drawn.?(?:&|and)\s?quarterly|d\+q|d&q)\b/i },
  { name: 'Top Shelf', patterns: /\b(top shelf|top shelf productions)\b/i },
  { name: 'First Comics', patterns: /\b(first comics|american flagg|grimjack|nexus first|badger first|e-man first)\b/i },
  { name: 'Comico', patterns: /\b(comico|elementals|grendel comico|mage comico|robotech comico)\b/i },
  { name: 'Eclipse Comics', patterns: /\b(eclipse comics|eclipse|scout eclipse|miracleman eclipse|dnagents)\b/i },
  { name: 'Pacific Comics', patterns: /\b(pacific comics|pacific|starslayer|groo pacific|captain victory)\b/i },
  { name: 'CrossGen', patterns: /\b(crossgen|sigil|meridian|scion|mystic crossgen|negation|way of the rat)\b/i },
  { name: 'Acclaim/Valiant', patterns: /\b(acclaim comics|acclaim|quantum and woody acclaim)\b/i },
  { name: 'Malibu Comics', patterns: /\b(malibu|ultraverse|prime malibu|mantra|hardcase|ultraforce|freex|night man|sludge)\b/i },
  { name: 'WildStorm', patterns: /\b(wildstorm|wildcats|gen\s?13 wildstorm|stormwatch wildstorm|authority wildstorm|planetary wildstorm|sleeper wildstorm)\b/i },
  { name: 'Mirage Studios', patterns: /\b(mirage studios|mirage|tmnt mirage|teenage mutant mirage)\b/i },
  { name: 'Caliber Comics', patterns: /\b(caliber comics|caliber|crow caliber|baker street)\b/i },
  { name: 'Avatar Press', patterns: /\b(avatar press|avatar|crossed\b|providence avatar|neonomicon)\b/i },
  { name: 'Antarctic Press', patterns: /\b(antarctic press|gold digger|ninja high school|steam wars)\b/i },
  { name: 'Aspen Comics', patterns: /\b(aspen comics|aspen|fathom|soulfire|executive assistant)\b/i },
  { name: 'Zenescope', patterns: /\b(zenescope|grimm fairy tales|wonderland zenescope)\b/i },
  { name: 'Top Cow', patterns: /\b(top cow|witchblade top cow|darkness top cow|cyberforce top cow|artifacts)\b/i },
  { name: 'Harris Comics', patterns: /\b(harris comics|harris|vampirella harris)\b/i },
  { name: 'Now Comics', patterns: /\b(now comics|speed racer now|green hornet now)\b/i },
  { name: 'Innovation Comics', patterns: /\b(innovation comics|innovation publishing)\b/i },
  { name: 'Chaos! Comics', patterns: /\b(chaos! comics|chaos comics|lady death|evil ernie|chastity|purgatori)\b/i },
  { name: 'Continuity Comics', patterns: /\b(continuity comics|neal adams continuity|ms\. mystic)\b/i },
  { name: 'Defiant Comics', patterns: /\b(defiant comics|defiant|warriors of plasm|dark dominion)\b/i },
  { name: 'Broadway Comics', patterns: /\b(broadway comics|fatale broadway|knights on broadway)\b/i },
  { name: 'Last Gasp', patterns: /\b(last gasp|underground comix|zap comix|slow death)\b/i },
  { name: 'Rip Off Press', patterns: /\b(rip off press|freak brothers|fabulous furry)\b/i },
  { name: 'Kitchen Sink Press', patterns: /\b(kitchen sink|kitchen sink press|spirit kitchen sink)\b/i },

  // ── JAPANESE PUBLISHERS ──
  { name: 'Shueisha', patterns: /\b(shueisha|shonen jump|one piece|naruto|bleach|dragon ball|my hero academia|demon slayer|kimetsu no yaiba|jujutsu kaisen|hunter.?x.?hunter|one.?punch|death note|slam dunk|rurouni kenshin|yu.?gi.?oh|saint seiya|jojo|haikyuu|black clover|promised neverland|dr\.?\s?stone|chainsaw man|spy.?x.?family|boruto|yu yu hakusho|fist of the north star|captain tsubasa|dragon quest|weekly shonen|ultra jump|grand jump|v jump|young jump|ribon|margaret|cocohana)\b/i },
  { name: 'Kodansha', patterns: /\b(kodansha|attack on titan|shingeki no kyojin|fairy tail|seven deadly sins|blue lock|tokyo revengers|fire force|space brothers|vinland saga|parasyte|akira|ghost in the shell|initial d|chobits|love hina|negima|card captor|tsubasa|clamp|xxxholic|beck\b|wave listen|a silent voice|to your eternity|edens zero|afternoon|shonen magazine|young magazine|morning|kiss|dessert|nakayoshi|weekly shonen magazine)\b/i },
  { name: 'Shogakukan', patterns: /\b(shogakukan|detective conan|case closed|inuyasha|komi can't|ranma|urusei yatsura|maison ikkoku|touch\b|major\b|zatch bell|megaman nt|pokemon adventures|doraemon|shin.?chan|sunday|big comic|coro coro|flower comics|shonen sunday|betsucomi|petit comic)\b/i },
  { name: 'Kadokawa', patterns: /\b(kadokawa|evangelion|haruhi suzumiya|full metal panic|goblin slayer|overlord|re:zero|konosuba|shield hero|rising of the shield|sword art online|accel world|durarara|baccano|spice and wolf|gundam origin|gundam ace|comp ace|dragon age|asuka)\b/i },
  { name: 'Square Enix', patterns: /\b(square enix|gangan|fullmetal alchemist|soul eater|black butler|final fantasy|kingdom hearts|dragon quest manga|pandora hearts)\b/i },
  { name: 'Hakusensha', patterns: /\b(hakusensha|berserk|fruits basket|ouran|skip beat|vampire knight|natsume|hana to yume|lala|melody|young animal|jets)\b/i },
  { name: 'Shinchosha', patterns: /\b(shinchosha|gantz|battle royale manga)\b/i },
  { name: 'Akita Shoten', patterns: /\b(akita shoten|crying freeman|lone wolf and cub|lady snowblood|baki|prison school|champion)\b/i },
  { name: 'Tokuma Shoten', patterns: /\b(tokuma shoten|animage|nausicaa)\b/i },
  { name: 'Futabasha', patterns: /\b(futabasha|crayon shin.?chan)\b/i },
  { name: 'Takeshobo', patterns: /\b(takeshobo|bamboo comics|manga life)\b/i },
  { name: 'Ichijinsha', patterns: /\b(ichijinsha|comic rex|zero sum)\b/i },
  { name: 'Nihon Bungeisha', patterns: /\b(nihon bungeisha|weekly manga goraku)\b/i },
  { name: 'Coamix/North Stars', patterns: /\b(coamix|north stars|zenon|comic zenon)\b/i },
  { name: 'Shonengahosha', patterns: /\b(shonengahosha|young king)\b/i },

  // ── US MANGA PUBLISHERS ──
  { name: 'VIZ Media', patterns: /\b(viz media|viz\b|shonen jump viz|viz signature)\b/i },
  { name: 'Tokyopop', patterns: /\b(tokyopop|mixx|mixxzine)\b/i },
  { name: 'Yen Press', patterns: /\b(yen press|yen\b)\b/i },
  { name: 'Seven Seas', patterns: /\b(seven seas|ghost ship)\b/i },
  { name: 'Vertical', patterns: /\b(vertical comics|vertical inc)\b/i },
  { name: 'J-Novel Club', patterns: /\b(j.?novel club)\b/i },
  { name: 'Udon Entertainment', patterns: /\b(udon entertainment|udon comics)\b/i },

  // ── EUROPEAN — FRANCO-BELGIAN ──
  { name: 'Dargaud', patterns: /\b(dargaud|asterix|lucky luke|blueberry|valérian|valerian|XIII|largo winch|blake.?mortimer)\b/i },
  { name: 'Dupuis', patterns: /\b(dupuis|spirou|marsupilami|gaston lagaffe|smurfs|les schtroumpfs|lucky luke dupuis|jijé|franquin)\b/i },
  { name: 'Le Lombard', patterns: /\b(le lombard|lombard|tintin|ric hochet|thorgal|largo winch lombard)\b/i },
  { name: 'Casterman', patterns: /\b(casterman|tintin casterman|corto maltese|alix|adèle blanc.?sec|pratt casterman)\b/i },
  { name: 'Glénat', patterns: /\b(glénat|glenat|titeuf|dragon ball glenat|one piece glenat|naruto glenat|lanfeust|trolls de troy)\b/i },
  { name: 'Soleil Productions', patterns: /\b(soleil|soleil productions|lanfeust|trolls|arleston)\b/i },
  { name: 'Delcourt', patterns: /\b(delcourt|sillage|walking dead delcourt)\b/i },
  { name: 'Éditions Albert René', patterns: /\b(albert rené|albert rene|asterix albert)\b/i },
  { name: 'Futuropolis', patterns: /\b(futuropolis)\b/i },
  { name: "Les Humanoïdes Associés", patterns: /\b(humanoides associes|humanoïdes|métal hurlant|metal hurlant|incal|jodorowsky|moebius)\b/i },
  { name: 'Ankama', patterns: /\b(ankama|wakfu|dofus)\b/i },
  { name: 'Kana', patterns: /\b(kana\b|kana editions)\b/i },
  { name: 'Pika Édition', patterns: /\b(pika edition|pika\b)\b/i },
  { name: 'Ki-oon', patterns: /\b(ki.?oon)\b/i },
  { name: 'Cinebook', patterns: /\b(cinebook)\b/i },

  // ── EUROPEAN — ITALIAN ──
  { name: 'Sergio Bonelli Editore', patterns: /\b(bonelli|sergio bonelli|tex willer|dylan dog|nathan never|martin mystere|zagor|dampyr|julia bonelli|dragonero)\b/i },
  { name: 'Panini Comics', patterns: /\b(panini comics|panini|marvel panini)\b/i },
  { name: 'Star Comics (Italy)', patterns: /\b(star comics italy|star comics manga)\b/i },
  { name: 'Edizioni BD', patterns: /\b(edizioni bd)\b/i },
  { name: 'Bao Publishing', patterns: /\b(bao publishing)\b/i },

  // ── EUROPEAN — UK ──
  { name: '2000 AD/Rebellion', patterns: /\b(2000\s?ad|rebellion|judge dredd|slaine|rogue trooper|nemesis|abc warriors|strontium dog|halo jones)\b/i },
  { name: 'Fleetway/IPC', patterns: /\b(fleetway|ipc|battle picture|war picture|commando comics|eagle comic|dan dare|roy of the rovers|action fleetway)\b/i },
  { name: 'DC Thomson', patterns: /\b(dc thomson|thomson|beano|dandy|warlord|starblazer|commando dc thomson)\b/i },
  { name: 'Marvel UK', patterns: /\b(marvel uk|captain britain|death'?s head|dragon'?s claws)\b/i },

  // ── EUROPEAN — SPANISH ──
  { name: 'Bruguera', patterns: /\b(bruguera|mortadelo|capitán trueno|capitan trueno|super humor|ole bruguera)\b/i },
  { name: 'Norma Editorial', patterns: /\b(norma editorial)\b/i },
  { name: 'ECC Ediciones', patterns: /\b(ecc ediciones)\b/i },

  // ── EUROPEAN — OTHER ──
  { name: 'Egmont', patterns: /\b(egmont|ehapa|donald duck egmont|walt disney egmont|micky maus)\b/i },
  { name: 'Carlsen Verlag', patterns: /\b(carlsen verlag|carlsen comics)\b/i },
  { name: 'Splitter Verlag', patterns: /\b(splitter verlag|splitter\b)\b/i },
  { name: 'Dark Dragon Books', patterns: /\b(dark dragon books)\b/i },

  // ── SOUTH KOREAN (MANHWA) ──
  { name: 'LINE Webtoon', patterns: /\b(webtoon|line webtoon|naver webtoon|tower of god|god of high school|noblesse|unordinary|lore olympus)\b/i },
  { name: 'Lezhin Comics', patterns: /\b(lezhin)\b/i },
  { name: 'Tapas', patterns: /\b(tapas media|tapas comics)\b/i },
  { name: 'Daewon C.I.', patterns: /\b(daewon|daiwon)\b/i },
  { name: 'Seoul Cultural Publishers', patterns: /\b(seoul cultural)\b/i },

  // ── CHINESE (MANHUA) ──
  { name: 'Bilibili Comics', patterns: /\b(bilibili)\b/i },
  { name: 'Kuaikan Comics', patterns: /\b(kuaikan)\b/i },
  { name: 'Tencent Comics', patterns: /\b(tencent comics|tencent animation)\b/i },
  { name: 'Jade Dynasty', patterns: /\b(jade dynasty)\b/i },

  // ── DISNEY / LICENSED ──
  { name: 'Disney Comics', patterns: /\b(disney|mickey mouse|donald duck|uncle scrooge|walt disney|ducktales|goofy|chip.?dale|darkwing duck|gladstone)\b/i },
  { name: 'Gemstone Publishing', patterns: /\b(gemstone|gemstone publishing|disney gemstone)\b/i },
  { name: 'Gladstone Publishing', patterns: /\b(gladstone publishing|gladstone disney)\b/i },

  // ── EDUCATIONAL / RELIGIOUS / SPECIALTY ──
  { name: 'Classics Illustrated', patterns: /\b(classics illustrated|gilberton)\b/i },
  { name: 'Treasure Chest', patterns: /\b(treasure chest|catholic comics)\b/i },
  { name: 'Catechetical Guild', patterns: /\b(catechetical guild|topix comics)\b/i },

  // ── NEWSPAPER STRIP COLLECTIONS ──
  { name: 'King Features', patterns: /\b(king features|phantom\b|flash gordon|mandrake|prince valiant|popeye|blondie|beetle bailey|hi and lois)\b/i },
  { name: 'United Features', patterns: /\b(united features|peanuts|snoopy|charlie brown|garfield|dilbert)\b/i },

  // ── WEBCOMICS / DIGITAL ──
  { name: 'ComiXology Originals', patterns: /\b(comixology originals)\b/i },
];

export function detectPublisher(text: string, existingPublisher?: string): string {
  if (existingPublisher
    && existingPublisher !== 'Independent'
    && existingPublisher !== 'Public Domain'
    && existingPublisher !== 'Manga Publisher'
    && existingPublisher !== 'Manga'
    && existingPublisher !== 'Unknown'
    && existingPublisher !== '') {
    return existingPublisher;
  }

  for (const rule of PUBLISHER_RULES) {
    if (rule.patterns.test(text)) {
      return rule.name;
    }
  }

  return existingPublisher || 'Independent';
}

export function detectMangaPublisher(title: string, genres: string[] = []): string {
  const combined = `${title} ${genres.join(' ')}`;

  for (const rule of PUBLISHER_RULES) {
    if (rule.patterns.test(combined)) {
      return rule.name;
    }
  }

  if (/manga|manhwa|manhua|anime|light novel|webtoon/i.test(combined)) {
    return 'Manga Publisher';
  }

  return 'Independent';
}

export function reclassifyPublisher(currentPublisher: string, title: string, series?: string): string {
  if (currentPublisher !== 'Independent'
    && currentPublisher !== 'Public Domain'
    && currentPublisher !== 'Manga Publisher'
    && currentPublisher !== 'Manga'
    && currentPublisher !== 'Unknown') {
    return currentPublisher;
  }

  const searchText = series ? `${title} ${series}` : title;
  return detectPublisher(searchText, currentPublisher);
}

export const PUBLISHER_COUNT = PUBLISHER_RULES.length;
