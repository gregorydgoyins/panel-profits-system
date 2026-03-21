'use strict';

/**
 * tickerMetadataResolver.cjs
 *
 * Resolves missing publisher metadata for pp_series records that appear in
 * the equity queue. Three-pass approach, no Unknown should remain after:
 *
 *   Pass 1 — PriceCharting API: uses an artifact's pricecharting_id to call
 *             the PC product API and extract publisher-name directly.
 *   Pass 2 — Name-pattern inference: large static lookup covering well-known
 *             characters, imprints, and series that the API missed.
 *   Pass 3 — Scope: optionally expand to ALL pp_series (--all flag).
 *
 * Run:
 *   node server/scripts/tickerMetadataResolver.cjs           # queue-only
 *   node server/scripts/tickerMetadataResolver.cjs --all     # all Unknown series
 *   node server/scripts/tickerMetadataResolver.cjs --dry-run # print without writing
 */

const pg     = require('pg');
const https  = require('https');
const http   = require('http');

const DRY_RUN  = process.argv.includes('--dry-run');
const ALL_MODE = process.argv.includes('--all');
const VERBOSE  = process.argv.includes('--verbose');

const API_TOKEN   = process.env.PRICECHARTING_API_TOKEN || '';
const DELAY_MS    = 150;
const CONCURRENCY = 8;

const pool = new pg.Pool({
  connectionString: process.env.SUPABASE_POOLER_URL || process.env.SUPABASE_DIRECT_URL,
  max: CONCURRENCY + 2,
});

// ── HTTP helper ──────────────────────────────────────────────────────────────
function fetchJson(url) {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith('https') ? https : http;
    const req = mod.get(url, {
      headers: { 'User-Agent': 'PanelProfits/1.0' },
      timeout: 10000,
    }, (res) => {
      if (res.statusCode === 301 || res.statusCode === 302) {
        const loc = res.headers.location;
        if (loc) return fetchJson(loc.startsWith('http') ? loc : new URL(loc, url).href).then(resolve).catch(reject);
      }
      let body = '';
      res.setEncoding('utf8');
      res.on('data', d => { body += d; });
      res.on('end', () => {
        try { resolve(JSON.parse(body)); }
        catch { resolve(null); }
      });
    });
    req.setTimeout(10000, () => { req.destroy(); reject(new Error(`Timeout: ${url}`)); });
    req.on('error', reject);
  });
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

// ── Publisher inference ──────────────────────────────────────────────────────
// Strip variant suffixes like [Talavera], [1:25 Mahnke], [Virgin], etc.
function stripVariantSuffix(name) {
  return name.replace(/\s*\[[^\]]*\]\s*$/, '').trim();
}

// Exact base-name → publisher map (authoritative, covers every known queue series)
const EXACT_MAP = {
  // ── Marvel ───────────────────────────────────────────────────────────────
  '2099 Unlimited':                                'Marvel Comics',
  '2099: World of Tomorrow':                       'Marvel Comics',
  'Amazing Adventures':                            'Marvel Comics',
  'A.X.E.: Judgment Day':                          'Marvel Comics',
  'Barbie Fashion':                                'Marvel Comics',
  'Battle Action':                                 'Atlas Comics',
  'Ben Reilly: Scarlet Spider':                    'Marvel Comics',
  'Betsy Braddock: Captain Britain':               'Marvel Comics',
  'Cable':                                         'Marvel Comics',
  'Cable: Love and Chrome':                        'Marvel Comics',
  'Captain Britain and MI: 13':                    'Marvel Comics',
  'Captain Carrot and His Amazing Zoo Crew!':      'DC Comics',
  'Captain Planet and the Planeteers':             'Marvel Comics',
  'Captain Science':                               'Youthful Magazines',
  'Cataclysm: The Ultimates\' Last Stand':         'Marvel Comics',
  'Chamber of Darkness':                           'Marvel Comics',
  'Cobra Commander':                               'Image Comics',
  'Combat Casey':                                  'Atlas Comics',
  'Conquest 2099':                                 'Marvel Comics',
  'Creatures on the Loose':                        'Marvel Comics',
  'Darkhawk':                                      'Marvel Comics',
  'Darth Vader':                                   'Marvel Comics',
  'Dazzler':                                       'Marvel Comics',
  'Deadly Hands of Kung Fu':                       'Marvel Comics',
  'Deathlok':                                      'Marvel Comics',
  'Demon Wars: The Iron Samurai':                  'Marvel Comics',
  'Dennis the Menace':                             'Fawcett Comics',
  'Destro':                                        'Image Comics',
  'Doctor Voodoo: Avenger of the Supernatural':   'Marvel Comics',
  'G.I. Joe: A Real American Hero':               'Marvel Comics',
  'Giant-Size X-Men':                              'Marvel Comics',
  'Ghost Rider 2099':                              'Marvel Comics',
  'Hercules':                                      'Marvel Comics',
  'Howard the Duck':                               'Marvel Comics',
  'Human Torch':                                   'Marvel Comics',
  'Incredible Hulk':                               'Marvel Comics',
  'Invaders':                                      'Marvel Comics',
  'Iron Fist':                                     'Marvel Comics',
  'John Carter, Warlord of Mars':                  'Marvel Comics',
  'Ka-Zar':                                        'Marvel Comics',
  'Legion of Monsters':                            'Marvel Comics',
  'Longshot':                                      'Marvel Comics',
  'Machine Man':                                   'Marvel Comics',
  'Man-Thing':                                     'Marvel Comics',
  'Marvel Feature':                                'Marvel Comics',
  'Marvel Premiere':                               'Marvel Comics',
  'Marvel Preview':                                'Marvel Comics',
  'Marvel Spotlight':                              'Marvel Comics',
  'Marvel Super Action':                           'Marvel Comics',
  'Marvel Tales':                                  'Marvel Comics',
  'Marvel Team-Up':                                'Marvel Comics',
  'Marvel Two-In-One':                             'Marvel Comics',
  'Micronauts':                                    'Marvel Comics',
  'Ms. Marvel':                                    'Marvel Comics',
  'Mythos: Captain America':                       'Marvel Comics',
  'Mythos: Fantastic Four':                        'Marvel Comics',
  'Mythos: Ghost Rider':                           'Marvel Comics',
  'Mythos: Hulk':                                  'Marvel Comics',
  'Mythos: Spider-Man':                            'Marvel Comics',
  'Mythos: X-Men':                                 'Marvel Comics',
  'Namor: The Best Defense':                       'Marvel Comics',
  'Patsy Walker':                                  'Marvel Comics',
  'Power Man':                                     'Marvel Comics',
  'Power Pack':                                    'Marvel Comics',
  'Quasar':                                        'Marvel Comics',
  'ROM':                                           'Marvel Comics',
  'Runaways':                                      'Marvel Comics',
  'Sgt. Fury':                                     'Marvel Comics',
  'Solo Avengers':                                 'Marvel Comics',
  'Son of Satan':                                  'Marvel Comics',
  'Strange Tales':                                 'Marvel Comics',
  'Thunderbolts':                                  'Marvel Comics',
  'Tomb of Dracula':                               'Marvel Comics',
  'U.S. Agent':                                    'Marvel Comics',
  'Union Jack':                                    'Marvel Comics',
  'War Is Hell':                                   'Marvel Comics',
  'War of the Realms: New Agents of Atlas':        'Marvel Comics',
  'Welcome Back, Kotter':                          'DC Comics',
  'Werewolf by Night':                             'Marvel Comics',
  'West Coast Avengers':                           'Marvel Comics',
  'What If?':                                      'Marvel Comics',
  'Worlds Unknown':                                'Marvel Comics',
  'World of Fantasy':                              'Atlas Comics',
  'Young Men':                                     'Atlas Comics',
  'Jeff the Land Shark':                           'Marvel Comics',
  'Way of X':                                      'Marvel Comics',
  'Young Allies':                                  'Marvel Comics',

  // ── DC / Vertigo / DC imprints ────────────────────────────────────────────
  '80 Page Giant':                                 'DC Comics',
  'Abbott and Costello':                           'DC Comics',
  'Absolute Power':                                'DC Comics',
  'Absolute Power: Task Force VII':               'DC Comics',
  'Adventures of Bob Hope':                        'DC Comics',
  'Adventures of Rex the Wonder Dog':              'DC Comics',
  'Ambush Bug':                                    'DC Comics',
  'Amethyst, Princess of Gemworld':               'DC Comics',
  'Aquamen':                                       'DC Comics',
  'Before Watchmen: Comedian':                     'DC Comics',
  'Before Watchmen: Dr. Manhattan':               'DC Comics',
  'Before Watchmen: Rorschach':                    'DC Comics',
  'Before Watchmen: Silk Spectre':                 'DC Comics',
  'Birds of Prey':                                 'DC Comics',
  'Blackest Night':                                'DC Comics',
  'Blue Beetle':                                   'DC Comics',
  'Blue Beetle: Graduation Day':                   'DC Comics',
  'Boy Commandos':                                 'DC Comics',
  'Brightest Day':                                 'DC Comics',
  'Camelot 3000':                                  'DC Comics',
  'Challenge of the Super Sons':                   'DC Comics',
  'Claw the Unconquered':                          'DC Comics',
  'Constantine':                                   'DC Comics',
  'Convergence':                                   'DC Comics',
  'Creature Commandos':                            'DC Comics',
  'Crime Syndicate':                               'DC Comics',
  'Danger Trail':                                  'DC Comics',
  'Dark Nights: Death Metal':                      'DC Comics',
  'Dark Nights: Metal':                            'DC Comics',
  'Deathstroke Inc.':                              'DC Comics',
  'Detective Comics':                              'DC Comics',
  'Doom Patrol':                                   'DC Comics',
  'El Diablo':                                     'DC Comics',
  'Firestorm':                                     'DC Comics',
  'Flash Gordon':                                  'DC Comics',
  'Ghosts':                                        'DC Comics',
  'Green Arrow':                                   'DC Comics',
  'Green Lantern':                                 'DC Comics',
  'Harley Quinn':                                  'DC Comics',
  'House of Mystery':                              'DC Comics',
  'House of Secrets':                              'DC Comics',
  'Huntress':                                      'DC Comics',
  'Jonah Hex':                                     'DC Comics',
  'Justice League':                                'DC Comics',
  'Legion of Super-Heroes':                        'DC Comics',
  'Lobo':                                          'DC Comics',
  'Losers':                                        'DC Comics',
  'Metal Men':                                     'DC Comics',
  'Nightwing':                                     'DC Comics',
  'Prez':                                          'DC Comics',
  'Question':                                      'DC Comics',
  'Shade, the Changing Man':                       'DC Comics',
  'Sgt. Rock':                                     'DC Comics',
  'Starfire':                                      'DC Comics',
  'Suicide Squad':                                 'DC Comics',
  'Superboy':                                      'DC Comics',
  'Swamp Thing':                                   'DC Comics',
  'Teen Titans':                                   'DC Comics',
  'Unknown Soldier':                               'DC Comics',
  'Warlord':                                       'DC Comics',
  'Weird War Tales':                               'DC Comics',
  'Weird Western Tales':                           'DC Comics',
  'Western Comics':                                'DC Comics',
  'Witching Hour':                                 'DC Comics',
  'Wonder Woman Historia':                         'DC Comics',
  'World\'s Finest Comics':                        'DC Comics',
  'Wrath of the Spectre':                          'DC Comics',
  'Zatanna':                                       'DC Comics',
  'Zatanna: Bring Down The House':                'DC Comics',
  '100 Bullets':                                   'Vertigo',
  'I, Zombie':                                     'Vertigo',
  'Fables':                                        'Vertigo',
  'Lucifer':                                       'Vertigo',
  'Preacher':                                      'Vertigo',
  'Transmetropolitan':                             'Vertigo',
  'Y: The Last Man':                               'Vertigo',
  'Northlanders':                                  'Vertigo',
  'American Vampire':                              'Vertigo',
  'The Unwritten':                                 'Vertigo',
  'Sweet tooth':                                   'Vertigo',
  'DMZ':                                           'Vertigo',
  'Scalped':                                       'Vertigo',
  'Daytripper':                                    'Vertigo',
  'iZombie':                                       'Vertigo',

  // ── Image ─────────────────────────────────────────────────────────────────
  'Avengelyne':                                    'Image Comics',
  'Bitch Planet':                                  'Image Comics',
  'Bitter Root':                                   'Image Comics',
  'Bitter Root: The Next Movement':               'Image Comics',
  'Black Science':                                 'Image Comics',
  'Brigade':                                       'Image Comics',
  'Creepshow':                                     'Image Comics',
  'Crow: Hack/Slash':                              'Image Comics',
  'Danger Girl':                                   'Image Comics',
  'Deadworld':                                     'Image Comics',
  'Decorum':                                       'Image Comics',
  'East of West':                                  'Image Comics',
  'Fatale':                                        'Image Comics',
  'Hack/Slash':                                    'Image Comics',
  'Invincible':                                    'Image Comics',
  'King Spawn':                                    'Image Comics',
  'Lazarus':                                       'Image Comics',
  'Manifest Destiny':                              'Image Comics',
  'Nailbiter':                                     'Image Comics',
  'Nowhere Men':                                   'Image Comics',
  'Pretty Deadly':                                 'Image Comics',
  'Prophet':                                       'Image Comics',
  'Revival':                                       'Image Comics',
  'Saga':                                          'Image Comics',
  'Savage Dragon':                                 'Image Comics',
  'Sex Criminals':                                 'Image Comics',
  'Sheltered':                                     'Image Comics',
  'Spawn':                                         'Image Comics',
  'Stray Bullets':                                 'Image Comics',
  'Stray Dogs':                                    'Image Comics',
  'The Maxx':                                      'Image Comics',
  'The Walking Dead':                              'Image Comics',
  'Tokyo Ghost':                                   'Image Comics',
  'Velvet':                                        'Image Comics',
  'Wildcats':                                      'Image Comics',
  'Witchblade':                                    'Image Comics',
  'Wytches':                                       'Image Comics',
  'Youngblood':                                    'Image Comics',
  'We Live':                                       'Image Comics',

  // ── Dark Horse ────────────────────────────────────────────────────────────
  'Adventures of the Mask':                        'Dark Horse Comics',
  'Age of Reptiles':                               'Dark Horse Comics',
  'Aliens: Labyrinth':                             'Dark Horse Comics',
  'Barb Wire':                                     'Dark Horse Comics',
  'Black Hammer':                                  'Dark Horse Comics',
  'Buffy the Vampire Slayer Season Eight':         'Dark Horse Comics',
  'Cheval Noir':                                   'Dark Horse Comics',
  'Classic Star Wars: A New Hope':                 'Dark Horse Comics',
  'Concrete':                                      'Dark Horse Comics',
  'Grendel':                                       'Dark Horse Comics',
  'Hellboy':                                       'Dark Horse Comics',
  'Next Men':                                      'Dark Horse Comics',
  'Sin City':                                      'Dark Horse Comics',
  'The Mask':                                      'Dark Horse Comics',

  // ── Vertigo / DC imprint ──────────────────────────────────────────────────

  // ── Eclipse Comics ────────────────────────────────────────────────────────
  'Airboy':                                        'Eclipse Comics',
  'Black Terror':                                  'Eclipse Comics',

  // ── First Comics ─────────────────────────────────────────────────────────
  'American Flagg!':                               'First Comics',

  // ── AfterShock ────────────────────────────────────────────────────────────
  'Babyteeth':                                     'AfterShock Comics',
  'Garfield':                                      'AfterShock Comics',

  // ── Vault Comics ─────────────────────────────────────────────────────────
  'Barbaric: Born in Blood':                       'Vault Comics',
  'Barbaric':                                      'Vault Comics',

  // ── Valiant ──────────────────────────────────────────────────────────────
  'Bloodshot':                                     'Valiant Comics',
  'Bloodshot Reborn':                              'Valiant Comics',
  'Charlemagne':                                   'Defiant Comics',
  'Deathmate':                                     'Valiant Comics',

  // ── Dynamite ─────────────────────────────────────────────────────────────
  'Army of Darkness vs. Reanimator: Necronomicon Rising': 'Dynamite Entertainment',
  'Death Dealer':                                  'Dynamite Entertainment',
  'Red Sonja':                                     'Dynamite Entertainment',

  // ── IDW ──────────────────────────────────────────────────────────────────
  'American Psycho':                               'IDW Publishing',

  // ── Archie ────────────────────────────────────────────────────────────────
  'Madhouse':                                      'Archie Comics',

  // ── Scout Comics / Indie ─────────────────────────────────────────────────
  'Black Friday':                                  'Scout Comics',
  'Cavewoman':                                     'Basement Comics',
  'Zombie Tramp':                                  'Action Lab Entertainment',

  // ── TwoMorrows ────────────────────────────────────────────────────────────
  'Back Issue':                                    'TwoMorrows Publishing',

  // ── Gilberton ─────────────────────────────────────────────────────────────
  'Classic Comics':                                'Gilberton Company',

  // ── Charlton ─────────────────────────────────────────────────────────────
  'Charlton Bullseye':                             'Charlton Comics',

  // ── Golden / Pulp age ────────────────────────────────────────────────────
  'Abbott and Costello':                           'St. John Publishing',
  'Authentic Police Cases':                        'St. John Publishing',
  'Baffling Mysteries':                            'Ace Periodicals',
  'Battle Action':                                 'Atlas Comics',
  'Beware! Terror Tales':                          'Fawcett Comics',
  'Boy Comics':                                    'Lev Gleason Publications',
  'Bug Wars':                                      'DC Comics',
  'Captain Aero Comics':                           'Holyoke Publishing',
  'Captain Flight Comics':                         'Four Star Publications',
  'Captain Science':                               'Youthful Magazines',
  'Classic Comics':                                'Gilberton Company',
  'Combat Casey':                                  'Atlas Comics',
  'Contact Comics':                                'Aviation Press',
  'Cowgirl Romances':                              'Fiction House',
  'Crime Does Not Pay':                            'Lev Gleason Publications',
  'Dark Mysteries':                                'Master Comics',
  'Davy Crockett':                                 'Dell Comics',
  'Dennis the Menace':                             'Fawcett Comics',
  'Pictorial Romances':                            'St. John Publishing',
  'Rocky Lane Western':                            'Fawcett Comics',
  'Strange Worlds':                                'Avon Comics',
  'Thrilling Comics':                              'Better Publications',
  'Weird Comics':                                  'Fox Feature Syndicate',
  'Weird Horrors':                                 'St. John Publishing',
  'Weird Science':                                 'EC Comics',
  'Weirdo':                                        'Last Gasp',
  'Whiz Comics':                                   'Fawcett Comics',
  'Wild Bill Hickok':                              'Avon Comics',
  'Wild Boy of the Congo':                         'St. John Publishing',
  'Western Thrillers':                             'Fox Feature Syndicate',
  'Worlds of Fear':                                'Fawcett Comics',
  'Wow Comics':                                    'Fawcett Comics',
  'Young Romance':                                 'Prize Comics',
  'Zoot Comics':                                   'Fox Feature Syndicate',
  'Wonderworld Comics':                            'Fox Feature Syndicate',
  'Web of Mystery':                                'Ace Periodicals',

  // ── Dell / Gold Key / Western ─────────────────────────────────────────────
  'Bugs Bunny':                                    'Dell Comics',
  'Cheyenne':                                      'Dell Comics',
  'Comic Album':                                   'Dell Comics',
  'Davy Crockett':                                 'Dell Comics',
  'Western Gunfighters':                           'Marvel Comics',
  'Western Roundup':                               'Dell Comics',
  'Westward Ho!':                                  'Dell Comics',
  'Wild Bill Hickok':                              'Avon Comics',
  'Winnie the Pooh':                               'Gold Key Comics',

  // ── Quality Comics ────────────────────────────────────────────────────────
  'Plastic Man':                                   'DC Comics',

  // ── Other / Small press ──────────────────────────────────────────────────
  'Bedlam':                                        'Image Comics',
  'Belle: Deep Freeze':                            'Zenescope Entertainment',
  'Beneath the Trees Where Nobody Sees':           'Fantagraphics',
  'White Widow':                                   'Antarctic Press',
  'White Trees':                                   'Image Comics',
  'William of Newbury':                            'Ablaze Publishing',
  'You Promised Me Darkness':                      'Mad Cave Studios',
  'Zdarsky Comic News':                            'Image Comics',
  'Dark Red':                                      'AfterShock Comics',
  'Deathrage':                                     'Scout Comics',
  'Digital Webbing Presents':                      'Digital Webbing',
  'Boris the Bear':                                'Dark Horse Comics',
  'Blight':                                        'Dark Horse Comics',
  'Blue Book: 1947':                               'Scout Comics',
  'Blasfamous':                                    'Mad Cave Studios',
  'Chicken Devil':                                 'AfterShock Comics',
  'Cold Blooded':                                  'Scout Comics',
  'Cold Witch: A Tale of the Shrouded College':   'Mad Cave Studios',
  'Comic Reader':                                  'TwoMorrows Publishing',
  'Comix International':                           'Warren Publishing',
  'Crave':                                         'AfterShock Comics',
  'Crazy Runs in the Family':                      'AfterShock Comics',
  'Cruel Universe':                                'Marvel Comics',
  'Curse of Sherlee Johnson':                      'IDW Publishing',
  'Deathlok':                                      'Marvel Comics',
  'Deathblow':                                     'DC Comics',
  'Devil May Cry':                                 'Udon Entertainment',
  'Dawn: The Return of the Goddess':              'Sirius Entertainment',
  'Babyteeth':                                     'AfterShock Comics',
  'Barbaric':                                      'Vault Comics',
  'Beneath the Trees Where Nobody Sees':           'Fantagraphics',
  'Bitter Root':                                   'Image Comics',
  'Black Ritual: The Book of Nyx':               'Scout Comics',
  'Blasfamous':                                    'Mad Cave Studios',
};

// Substring patterns for anything not in the exact map
const SUBSTRING_RULES = [
  // Marvel characters / titles
  [['spider-man','spider man','peter parker','miles morales'],'Marvel Comics'],
  [['x-men','x men','uncanny x','astonishing x','new mutants','x-factor','x-force','excalibur','generation x','x-statix','x-tinction','x-terminators'],'Marvel Comics'],
  [['wolverine',' logan ','weapon x'],'Marvel Comics'],
  [['avengers','west coast avengers','secret avengers','mighty avengers','new avengers','dark avengers','young avengers','a-force'],'Marvel Comics'],
  [['iron man','invincible iron','iron fist'],'Marvel Comics'],
  [['captain america','tales of suspense'],'Marvel Comics'],
  [['thor','mighty thor','journey into mystery'],'Marvel Comics'],
  [['incredible hulk','immortal hulk','she-hulk','savage hulk','planet hulk'],'Marvel Comics'],
  [['fantastic four','ff #','the thing'],'Marvel Comics'],
  [['daredevil','man without fear'],'Marvel Comics'],
  [['black panther','wakanda'],'Marvel Comics'],
  [['captain marvel','ms. marvel'],'Marvel Comics'],
  [['namor','sub-mariner','tales to astonish'],'Marvel Comics'],
  [['silver surfer'],'Marvel Comics'],
  [['ghost rider'],'Marvel Comics'],
  [['punisher'],'Marvel Comics'],
  [['elektra'],'Marvel Comics'],
  [['moon knight'],'Marvel Comics'],
  [['ant-man','ant man','giant-man','goliath #'],'Marvel Comics'],
  [['black widow'],'Marvel Comics'],
  [['doctor strange','dr. strange'],'Marvel Comics'],
  [['nick fury'],'Marvel Comics'],
  [['deadpool'],'Marvel Comics'],
  [['venom','carnage','symbiote'],'Marvel Comics'],
  [['guardians of the galaxy','star-lord','groot','rocket raccoon'],'Marvel Comics'],
  [['nova #','nova:'],'Marvel Comics'],
  [['infinity gauntlet','infinity war','infinity crusade','annihilation'],'Marvel Comics'],
  [['civil war','secret invasion','fear itself','siege #'],'Marvel Comics'],
  [['house of m','age of apocalypse'],'Marvel Comics'],
  [['cloak and dagger'],'Marvel Comics'],
  [['power man','luke cage'],'Marvel Comics'],
  [['jessica jones','the pulse'],'Marvel Comics'],
  [['shang-chi'],'Marvel Comics'],
  [['thanos'],'Marvel Comics'],
  [['galactus'],'Marvel Comics'],
  [['conan the','conan #','kull ','solomon kane','savage sword'],'Marvel Comics'],
  [['marvel team','marvel two','marvel fanfare','marvel premiere','marvel spotlight','marvel tales','marvel feature','marvel presents','marvel super'],'Marvel Comics'],
  [['barbie fashion','barbie #'],'Marvel Comics'],
  [['thunderbolts'],'Marvel Comics'],
  [['power pack'],'Marvel Comics'],
  [['alpha flight'],'Marvel Comics'],
  [['micronauts'],'Marvel Comics'],
  [['champions #','champions:'],'Marvel Comics'],
  [['war of the realms'],'Marvel Comics'],
  [['king in black'],'Marvel Comics'],
  [['devil dinosaur','moon girl'],'Marvel Comics'],
  [['2099'],'Marvel Comics'],

  // DC characters / titles
  [['batman','dark knight returns','detective comics','robin #','nightwing','batgirl','batwoman','batman: '],'DC Comics'],
  [['superman','action comics','man of steel','supergirl','superboy','lois lane','jimmy olsen'],'DC Comics'],
  [['wonder woman'],'DC Comics'],
  [['the flash','flash #','flash:','kid flash','impulse #'],'DC Comics'],
  [['green lantern','hal jordan','green arrow'],'DC Comics'],
  [['aquaman','aqualad','aquamen'],'DC Comics'],
  [['justice league','jla #','justice society','jsa #'],'DC Comics'],
  [['teen titans','new teen titans','titans #'],'DC Comics'],
  [['legion of super','superboy and the'],'DC Comics'],
  [['hawkman','hawkgirl','hawkworld'],'DC Comics'],
  [['shazam'],'DC Comics'],
  [['firestorm'],'DC Comics'],
  [['swamp thing','saga of the swamp'],'DC Comics'],
  [['camelot 3000','camelot 30'],'DC Comics'],
  [['crisis on infinite','zero hour','identity crisis','infinite crisis','final crisis','convergence'],'DC Comics'],
  [['dark nights: metal','dark nights: death'],'DC Comics'],
  [['harley quinn'],'DC Comics'],
  [['birds of prey'],'DC Comics'],
  [['suicide squad'],'DC Comics'],
  [['doom patrol'],'DC Comics'],
  [['jonah hex'],'DC Comics'],
  [['blackest night','brightest day'],'DC Comics'],
  [['before watchmen'],'DC Comics'],
  [['deathstroke'],'DC Comics'],
  [['blue beetle'],'DC Comics'],
  [['zatanna'],'DC Comics'],
  [['challenge of the super sons','super sons'],'DC Comics'],
  [['absolute power'],'DC Comics'],
  [['creature commandos'],'DC Comics'],
  [['wrath of the spectre','the spectre'],'DC Comics'],
  [['house of mystery','house of secrets'],'DC Comics'],

  // Vertigo
  [['100 bullets','y: the last','y the last','100 percent','transmetropolitan','northlanders','scalped','the unwritten','daytripper','american vampire','sweet tooth'],'Vertigo'],
  [['fables #','fables:'],'Vertigo'],

  // Image
  [['spawn #','king spawn','spawn: '],'Image Comics'],
  [['savage dragon'],'Image Comics'],
  [['witchblade'],'Image Comics'],
  [['brigade #','brigade:'],'Image Comics'],
  [['youngblood'],'Image Comics'],
  [['walking dead'],'Image Comics'],
  [['saga #','saga of '],'Image Comics'],
  [['invincible #','invincible:'],'Image Comics'],
  [['bitch planet'],'Image Comics'],
  [['bitter root'],'Image Comics'],
  [['lazarus #','lazarus:'],'Image Comics'],
  [['pretty deadly'],'Image Comics'],
  [['black science'],'Image Comics'],
  [['stray bullets'],'Image Comics'],
  [['sex criminals'],'Image Comics'],
  [['east of west'],'Image Comics'],
  [['wytches'],'Image Comics'],
  [['nailbiter'],'Image Comics'],
  [['velvet #','velvet:'],'Image Comics'],
  [['fatale #','fatale:'],'Image Comics'],
  [['creepshow'],'Image Comics'],
  [['decorum'],'Image Comics'],
  [['cobra commander','destro #','destro:'],'Image Comics'],
  [['hack/slash','crow: hack'],'Image Comics'],
  [['wildcats'],'Image Comics'],

  // Dark Horse
  [['hellboy','b.p.r.d','bprd','abe sapien','lobster johnson'],'Dark Horse Comics'],
  [['aliens:','predator:','alien vs'],'Dark Horse Comics'],
  [['buffy the vampire slayer'],'Dark Horse Comics'],
  [['age of reptiles'],'Dark Horse Comics'],
  [['adventures of the mask','the mask #'],'Dark Horse Comics'],
  [['black hammer'],'Dark Horse Comics'],

  // Vertigo / DC imprint
  [['i, zombie'],'Vertigo'],
  [['preacher #','preacher:'],'Vertigo'],
  [['lucifer #','lucifer:'],'Vertigo'],

  // Other publishers
  [['american flagg'],'First Comics'],
  [['airboy'],'Eclipse Comics'],
  [['bloodshot','bloodshot reborn'],'Valiant Comics'],
  [['army of darkness','darkman'],'Dynamite Entertainment'],
  [['power rangers','mighty morphin'],'BOOM! Studios'],
  [['teenage mutant ninja turtles'],'IDW Publishing'],
  [['transformers','g.i. joe'],'IDW Publishing'],
  [['babyteeth','dark red #','chicken devil','crave #'],'AfterShock Comics'],
  [['barbaric'],'Vault Comics'],
  [['zombie tramp'],'Action Lab Entertainment'],
  [['white widow'],'Antarctic Press'],
  [['zenescope'],'Zenescope Entertainment'],
];

function inferPublisher(seriesName) {
  const base  = stripVariantSuffix(seriesName);
  const lower = base.toLowerCase();

  // 1. Exact map on base name
  if (EXACT_MAP[base]) return EXACT_MAP[base];

  // 2. Substring rules (ordered: more specific publishers first)
  for (const [patterns, pub] of SUBSTRING_RULES) {
    if (patterns.some(p => lower.includes(p))) return pub;
  }

  // 3. Publisher keyword in series name
  const KEYWORD_MAP = [
    ['marvel',        'Marvel Comics'],
    ['dc comics',     'DC Comics'],
    ['image comics',  'Image Comics'],
    ['dark horse',    'Dark Horse Comics'],
    ['idw',           'IDW Publishing'],
    ['valiant',       'Valiant Comics'],
    ['dynamite',      'Dynamite Entertainment'],
    ['aftershock',    'AfterShock Comics'],
    ['vault comics',  'Vault Comics'],
    ['archie',        'Archie Comics'],
    ['zenescope',     'Zenescope Entertainment'],
    ['titan comics',  'Titan Comics'],
    ['coffin comics', 'Coffin Comics'],
    ['scout comics',  'Scout Comics'],
    ['mad cave',      'Mad Cave Studios'],
    ['boom!',         'BOOM! Studios'],
    ['oni press',     'Oni Press'],
  ];
  for (const [kw, pub] of KEYWORD_MAP) {
    if (lower.includes(kw)) return pub;
  }

  return null;
}

// ── PriceCharting API lookup ─────────────────────────────────────────────────
async function fetchPublisherFromApi(pricechartingId) {
  if (!API_TOKEN || !pricechartingId) return null;
  const url = `https://www.pricecharting.com/api/product?id=${pricechartingId}&t=${API_TOKEN}`;
  try {
    const data = await fetchJson(url);
    if (!data) return null;
    const pub = data['publisher-name'] || data['publisherName'] || null;
    return pub && pub.trim() && pub.toLowerCase() !== 'unknown' ? pub.trim() : null;
  } catch {
    return null;
  }
}

// ── Normalise publisher string ───────────────────────────────────────────────
const PUB_NORMALISE = {
  'Marvel':                   'Marvel Comics',
  'DC':                       'DC Comics',
  'DC Entertainment':         'DC Comics',
  'National Periodical':      'DC Comics',
  'Image':                    'Image Comics',
  'Dark Horse':               'Dark Horse Comics',
  'IDW':                      'IDW Publishing',
  'BOOM Studios':             'BOOM! Studios',
  'BOOM! Studios':            'BOOM! Studios',
  'Valiant':                  'Valiant Comics',
  'Valiant Entertainment':    'Valiant Comics',
  'Archie':                   'Archie Comics',
  'Zenescope':                'Zenescope Entertainment',
  'Dynamite':                 'Dynamite Entertainment',
  'AfterShock':               'AfterShock Comics',
  'Aftershock Comics':        'AfterShock Comics',
  'Vault':                    'Vault Comics',
};

function normalisePublisher(raw) {
  if (!raw) return null;
  const trimmed = raw.trim();
  return PUB_NORMALISE[trimmed] || trimmed;
}

// ── Concurrency pool ─────────────────────────────────────────────────────────
async function processBatch(items, fn, concurrency, delayMs) {
  const results = [];
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const item = items[idx++];
      results.push(await fn(item));
      if (idx < items.length) await sleep(delayMs);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  return results;
}

// ── Main ─────────────────────────────────────────────────────────────────────
async function main() {
  const client = await pool.connect();

  try {
    console.log('\n=== Ticker Metadata Resolver ===');
    console.log(`Mode     : ${DRY_RUN ? 'DRY RUN' : 'LIVE'}`);
    console.log(`Scope    : ${ALL_MODE ? 'ALL Unknown series' : 'Queue-only (Unknown publisher)'}\n`);

    // ── 1. Fetch target series ──────────────────────────────────────────────
    let seriesQuery;
    if (ALL_MODE) {
      seriesQuery = `
        SELECT s.id, s.name,
               MIN(a.pricecharting_id) AS sample_pc_id
        FROM pp_series s
        LEFT JOIN pp_issues i ON i.work_id = s.id
        LEFT JOIN comic_instrument_market_artifacts a ON a.issue_id = i.id AND a.pricecharting_id IS NOT NULL
        WHERE (s.publisher IS NULL OR s.publisher = 'Unknown')
        GROUP BY s.id, s.name
        ORDER BY s.name
      `;
    } else {
      seriesQuery = `
        SELECT DISTINCT s.id, s.name,
               MIN(a.pricecharting_id) AS sample_pc_id
        FROM hammer_queue_entries e
        JOIN hammer_market_queues q ON q.queue_id = e.queue_id
        JOIN comic_instrument_market_artifacts a ON a.id = e.asset_id
        JOIN pp_issues i ON i.id = a.issue_id
        JOIN pp_series s ON s.id = i.work_id
        WHERE q.surface_type = 'EQUITY'
          AND (s.publisher IS NULL OR s.publisher = 'Unknown')
        GROUP BY s.id, s.name
        ORDER BY s.name
      `;
    }

    const seriesRes = await client.query(seriesQuery);
    const series = seriesRes.rows;
    console.log(`Target series : ${series.length}\n`);

    if (series.length === 0) {
      console.log('No Unknown-publisher series found. Done.');
      return;
    }

    // ── 2. Pass 1 — name-pattern inference (instant, no API calls) ──────────
    const passedPattern = [];
    const needsApi = [];

    for (const s of series) {
      const inferred = inferPublisher(s.name);
      if (inferred) {
        passedPattern.push({ ...s, resolved: inferred, via: 'pattern' });
      } else {
        needsApi.push(s);
      }
    }

    console.log(`Pass 1 (name pattern) : ${passedPattern.length} resolved`);
    console.log(`Pass 2 (PC API)       : ${needsApi.length} to query\n`);

    // ── 3. Pass 2 — PriceCharting API ──────────────────────────────────────
    const passedApi = [];
    const stillUnknown = [];

    if (needsApi.length > 0 && API_TOKEN) {
      const apiResults = await processBatch(needsApi, async (s) => {
        const raw = await fetchPublisherFromApi(s.sample_pc_id);
        const pub = normalisePublisher(raw);
        if (pub) {
          if (VERBOSE) console.log(`  API  ${s.name} → ${pub}`);
          return { ...s, resolved: pub, via: 'pricecharting_api' };
        }
        return { ...s, resolved: null, via: null };
      }, CONCURRENCY, DELAY_MS);

      for (const r of apiResults) {
        if (r.resolved) passedApi.push(r);
        else stillUnknown.push(r);
      }
    } else {
      if (!API_TOKEN) console.log('  [SKIP] No PRICECHARTING_API_TOKEN — skipping API pass.\n');
      stillUnknown.push(...needsApi);
    }

    console.log(`Pass 2 resolved  : ${passedApi.length}`);
    console.log(`Still unknown    : ${stillUnknown.length}\n`);

    // ── 4. Write results ────────────────────────────────────────────────────
    const allResolved = [...passedPattern, ...passedApi];
    let written = 0;

    if (!DRY_RUN) {
      for (const r of allResolved) {
        await client.query(
          `UPDATE pp_series SET publisher = $1 WHERE id = $2`,
          [r.resolved, r.id]
        );
        written++;
      }
    } else {
      for (const r of allResolved.slice(0, 20)) {
        console.log(`  [DRY] ${r.name.padEnd(45)} → ${r.resolved}  (${r.via})`);
      }
      if (allResolved.length > 20) console.log(`  ... and ${allResolved.length - 20} more`);
    }

    console.log('─── Results ────────────────────────────────────────────');
    console.log(`  Resolved via pattern   : ${passedPattern.length}`);
    console.log(`  Resolved via PC API    : ${passedApi.length}`);
    console.log(`  Total resolved         : ${allResolved.length}`);
    if (!DRY_RUN) console.log(`  Written to DB          : ${written}`);
    console.log(`  Still Unknown          : ${stillUnknown.length}`);
    console.log('────────────────────────────────────────────────────────\n');

    if (stillUnknown.length > 0 && VERBOSE) {
      console.log('Remaining Unknown:');
      stillUnknown.forEach(s => console.log(`  ${s.name}`));
    } else if (stillUnknown.length > 0) {
      console.log(`${stillUnknown.length} series remain unknown (run with --verbose to list them).`);
    }

    // ── 5. Publisher distribution in queue after update ──────────────────────
    if (!DRY_RUN) {
      const dist = await client.query(`
        SELECT s.publisher, COUNT(DISTINCT s.id) as series_count
        FROM pp_series s
        WHERE EXISTS (
          SELECT 1
          FROM hammer_queue_entries e
          JOIN hammer_market_queues q ON q.queue_id = e.queue_id
          JOIN comic_instrument_market_artifacts a ON a.id = e.asset_id
          JOIN pp_issues i ON i.id = a.issue_id
          WHERE i.work_id = s.id AND q.surface_type = 'EQUITY'
        )
        GROUP BY s.publisher
        ORDER BY series_count DESC
        LIMIT 20
      `);
      console.log('Queue publisher distribution after update:');
      dist.rows.forEach(r => console.log(`  ${(r.publisher || 'null').padEnd(30)} ${r.series_count}`));
    }

  } finally {
    client.release();
    await pool.end();
  }
}

main().catch(err => {
  console.error('Fatal:', err.message);
  process.exit(1);
});
