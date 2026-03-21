export interface KeyIssueSeed {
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

export const KEY_ISSUES: KeyIssueSeed[] = [

  // ═══════════════════════════════════════════
  // GOLDEN AGE (1938-1946) & ATOMIC AGE (1946-1956)
  // ═══════════════════════════════════════════

  // DC / National Comics
  { series: "Action Comics", issue_number: "1", publisher: "DC", cover_year: 1938, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Superman", creator_name: "Jerry Siegel, Joe Shuster", description: "First appearance of Superman. Birth of the superhero genre.", era: "GOLDEN_AGE", source_attribution: "Overstreet" },
  { series: "Detective Comics", issue_number: "27", publisher: "DC", cover_year: 1939, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Batman", creator_name: "Bob Kane, Bill Finger", description: "First appearance of Batman.", era: "GOLDEN_AGE", source_attribution: "Overstreet" },
  { series: "Detective Comics", issue_number: "31", publisher: "DC", cover_year: 1939, event_type: "HISTORIC_COVER", significance: "MAJOR_KEY", character_name: "Batman", description: "Classic Batman cover. First Batman cover appearance.", era: "GOLDEN_AGE", source_attribution: "Overstreet" },
  { series: "Detective Comics", issue_number: "33", publisher: "DC", cover_year: 1939, event_type: "ORIGIN", significance: "MAJOR_KEY", character_name: "Batman", description: "Origin of Batman first told.", era: "GOLDEN_AGE", source_attribution: "Overstreet" },
  { series: "Detective Comics", issue_number: "38", publisher: "DC", cover_year: 1940, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Robin (Dick Grayson)", description: "First appearance of Robin.", era: "GOLDEN_AGE", source_attribution: "Overstreet" },
  { series: "Detective Comics", issue_number: "140", publisher: "DC", cover_year: 1948, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Riddler", villain_name: "Riddler", description: "First appearance of the Riddler.", era: "ATOMIC_AGE", source_attribution: "Overstreet" },
  { series: "Batman", issue_number: "1", publisher: "DC", cover_year: 1940, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Joker", villain_name: "Joker", description: "First appearance of the Joker and Catwoman.", era: "GOLDEN_AGE", source_attribution: "Overstreet" },
  { series: "Batman", issue_number: "1", publisher: "DC", cover_year: 1940, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Catwoman", description: "First appearance of Catwoman (as The Cat).", era: "GOLDEN_AGE", source_attribution: "Overstreet" },
  { series: "All-American Comics", issue_number: "16", publisher: "DC", cover_year: 1940, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Green Lantern (Alan Scott)", description: "First appearance of Green Lantern (Alan Scott).", era: "GOLDEN_AGE", source_attribution: "Overstreet" },
  { series: "Flash Comics", issue_number: "1", publisher: "DC", cover_year: 1940, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Flash (Jay Garrick)", description: "First appearance of the Flash (Jay Garrick) and Hawkman.", era: "GOLDEN_AGE", source_attribution: "Overstreet" },
  { series: "More Fun Comics", issue_number: "73", publisher: "DC", cover_year: 1941, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Green Arrow", description: "First appearance of Green Arrow and Aquaman.", era: "GOLDEN_AGE", source_attribution: "Overstreet" },
  { series: "All Star Comics", issue_number: "3", publisher: "DC", cover_year: 1940, event_type: "FIRST_TEAM", significance: "MEGA_KEY", team_name: "Justice Society of America", description: "First appearance of the Justice Society of America.", era: "GOLDEN_AGE", source_attribution: "Overstreet" },
  { series: "All Star Comics", issue_number: "8", publisher: "DC", cover_year: 1941, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Wonder Woman", creator_name: "William Moulton Marston", description: "First appearance of Wonder Woman.", era: "GOLDEN_AGE", source_attribution: "Overstreet" },
  { series: "Wonder Woman", issue_number: "1", publisher: "DC", cover_year: 1942, event_type: "VOLUME_START", significance: "MEGA_KEY", character_name: "Wonder Woman", description: "First issue of Wonder Woman solo series.", era: "GOLDEN_AGE", source_attribution: "Overstreet" },
  { series: "Sensation Comics", issue_number: "1", publisher: "DC", cover_year: 1942, event_type: "FIRST_COVER", significance: "MAJOR_KEY", character_name: "Wonder Woman", description: "First Wonder Woman cover appearance.", era: "GOLDEN_AGE", source_attribution: "Overstreet" },
  { series: "Superman", issue_number: "1", publisher: "DC", cover_year: 1939, event_type: "VOLUME_START", significance: "MEGA_KEY", character_name: "Superman", description: "First issue of Superman solo series.", era: "GOLDEN_AGE", source_attribution: "Overstreet" },

  // Timely / Marvel precursors
  { series: "Marvel Comics", issue_number: "1", publisher: "Timely", cover_year: 1939, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Human Torch (Jim Hammond)", creator_name: "Carl Burgos", description: "First appearance of Human Torch. First Marvel comic.", era: "GOLDEN_AGE", source_attribution: "Overstreet" },
  { series: "Marvel Comics", issue_number: "1", publisher: "Timely", cover_year: 1939, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Sub-Mariner", creator_name: "Bill Everett", description: "First appearance of Sub-Mariner (Namor).", era: "GOLDEN_AGE", source_attribution: "Overstreet" },
  { series: "Captain America Comics", issue_number: "1", publisher: "Timely", cover_year: 1941, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Captain America", creator_name: "Joe Simon, Jack Kirby", description: "First appearance of Captain America and Bucky.", era: "GOLDEN_AGE", source_attribution: "Overstreet" },

  // Fawcett
  { series: "Whiz Comics", issue_number: "2", publisher: "Fawcett", cover_year: 1940, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Captain Marvel (Shazam)", creator_name: "C.C. Beck, Bill Parker", description: "First appearance of Captain Marvel (Shazam).", era: "GOLDEN_AGE", source_attribution: "Overstreet" },

  // Quality Comics
  { series: "Police Comics", issue_number: "1", publisher: "Quality", cover_year: 1941, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Plastic Man", creator_name: "Jack Cole", description: "First appearance of Plastic Man.", era: "GOLDEN_AGE", source_attribution: "Overstreet" },

  // ═══════════════════════════════════════════
  // SILVER AGE (1956-1970)
  // ═══════════════════════════════════════════

  { series: "Showcase", issue_number: "4", publisher: "DC", cover_year: 1956, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Flash (Barry Allen)", creator_name: "Robert Kanigher, Carmine Infantino", description: "First appearance of the Silver Age Flash. Start of Silver Age.", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "Showcase", issue_number: "22", publisher: "DC", cover_year: 1959, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Green Lantern (Hal Jordan)", creator_name: "John Broome, Gil Kane", description: "First appearance of Green Lantern (Hal Jordan).", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "The Brave and the Bold", issue_number: "28", publisher: "DC", cover_year: 1960, event_type: "FIRST_TEAM", significance: "MEGA_KEY", team_name: "Justice League of America", description: "First appearance of the Justice League of America.", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "The Flash", issue_number: "123", publisher: "DC", cover_year: 1961, event_type: "CROSSOVER", significance: "MEGA_KEY", character_name: "Flash (Jay Garrick)", story_arc_name: "Flash of Two Worlds", description: "Flash of Two Worlds. First Silver/Golden Age crossover. Establishes DC multiverse.", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "Green Lantern", issue_number: "76", publisher: "DC", cover_year: 1970, event_type: "CREATOR_RUN_START", significance: "MEGA_KEY", creator_name: "Denny O'Neil, Neal Adams", description: "Start of legendary O'Neil/Adams Green Lantern/Green Arrow run.", era: "SILVER_AGE", source_attribution: "Overstreet" },

  // Marvel Silver Age
  { series: "Fantastic Four", issue_number: "1", publisher: "Marvel", cover_year: 1961, event_type: "FIRST_TEAM", significance: "MEGA_KEY", team_name: "Fantastic Four", creator_name: "Stan Lee, Jack Kirby", description: "First appearance of the Fantastic Four. Birth of Marvel Age.", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "Fantastic Four", issue_number: "4", publisher: "Marvel", cover_year: 1962, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Sub-Mariner (Silver Age)", description: "First Silver Age appearance of Sub-Mariner.", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "Fantastic Four", issue_number: "5", publisher: "Marvel", cover_year: 1962, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Doctor Doom", villain_name: "Doctor Doom", creator_name: "Stan Lee, Jack Kirby", description: "First appearance of Doctor Doom.", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "Fantastic Four", issue_number: "12", publisher: "Marvel", cover_year: 1963, event_type: "CROSSOVER", significance: "MAJOR_KEY", character_name: "Hulk", description: "Fantastic Four vs Hulk crossover.", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "Fantastic Four", issue_number: "45", publisher: "Marvel", cover_year: 1965, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Inhumans", team_name: "Inhumans", description: "First appearance of the Inhumans.", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "Fantastic Four", issue_number: "48", publisher: "Marvel", cover_year: 1966, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Silver Surfer", villain_name: "Galactus", story_arc_name: "Galactus Trilogy", description: "First appearance of Silver Surfer and Galactus.", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "Fantastic Four", issue_number: "52", publisher: "Marvel", cover_year: 1966, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Black Panther", creator_name: "Stan Lee, Jack Kirby", description: "First appearance of Black Panther.", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "Amazing Fantasy", issue_number: "15", publisher: "Marvel", cover_year: 1962, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Spider-Man", creator_name: "Stan Lee, Steve Ditko", description: "First appearance of Spider-Man.", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "Amazing Spider-Man", issue_number: "1", publisher: "Marvel", cover_year: 1963, event_type: "VOLUME_START", significance: "MEGA_KEY", character_name: "Spider-Man", description: "First issue of Amazing Spider-Man. First J. Jonah Jameson and Chameleon.", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "Amazing Spider-Man", issue_number: "2", publisher: "Marvel", cover_year: 1963, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Vulture", villain_name: "Vulture", description: "First appearance of the Vulture.", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "Amazing Spider-Man", issue_number: "3", publisher: "Marvel", cover_year: 1963, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Doctor Octopus", villain_name: "Doctor Octopus", description: "First appearance of Doctor Octopus.", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "Amazing Spider-Man", issue_number: "4", publisher: "Marvel", cover_year: 1963, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Sandman", villain_name: "Sandman", description: "First appearance of Sandman.", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "Amazing Spider-Man", issue_number: "14", publisher: "Marvel", cover_year: 1964, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Green Goblin", villain_name: "Green Goblin", description: "First appearance of the Green Goblin.", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "Amazing Spider-Man", issue_number: "28", publisher: "Marvel", cover_year: 1965, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Molten Man", description: "First appearance of Molten Man.", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "Amazing Spider-Man", issue_number: "50", publisher: "Marvel", cover_year: 1967, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Kingpin", villain_name: "Kingpin", story_arc_name: "Spider-Man No More", description: "First appearance of Kingpin. Spider-Man No More iconic story.", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "Tales of Suspense", issue_number: "39", publisher: "Marvel", cover_year: 1963, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Iron Man", creator_name: "Stan Lee, Don Heck, Larry Lieber, Jack Kirby", description: "First appearance of Iron Man.", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "Tales of Suspense", issue_number: "52", publisher: "Marvel", cover_year: 1964, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Black Widow", description: "First appearance of Black Widow.", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "Tales to Astonish", issue_number: "27", publisher: "Marvel", cover_year: 1962, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Ant-Man (Hank Pym)", creator_name: "Stan Lee, Jack Kirby", description: "First appearance of Hank Pym (later Ant-Man).", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "Tales to Astonish", issue_number: "44", publisher: "Marvel", cover_year: 1963, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Wasp", description: "First appearance of the Wasp.", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "Journey Into Mystery", issue_number: "83", publisher: "Marvel", cover_year: 1962, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Thor", creator_name: "Stan Lee, Jack Kirby", description: "First appearance of Thor.", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "Journey Into Mystery", issue_number: "85", publisher: "Marvel", cover_year: 1962, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Loki", villain_name: "Loki", description: "First appearance of Loki.", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "Incredible Hulk", issue_number: "1", publisher: "Marvel", cover_year: 1962, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Hulk", creator_name: "Stan Lee, Jack Kirby", description: "First appearance of the Hulk.", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "Incredible Hulk", issue_number: "181", publisher: "Marvel", cover_year: 1974, event_type: "FIRST_FULL", significance: "MEGA_KEY", character_name: "Wolverine", creator_name: "Len Wein, Herb Trimpe", description: "First full appearance of Wolverine.", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "Incredible Hulk", issue_number: "180", publisher: "Marvel", cover_year: 1974, event_type: "FIRST_CAMEO", significance: "MAJOR_KEY", character_name: "Wolverine", description: "First cameo appearance of Wolverine (last panel).", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "Avengers", issue_number: "1", publisher: "Marvel", cover_year: 1963, event_type: "FIRST_TEAM", significance: "MEGA_KEY", team_name: "Avengers", creator_name: "Stan Lee, Jack Kirby", description: "First appearance of the Avengers.", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "Avengers", issue_number: "4", publisher: "Marvel", cover_year: 1964, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Captain America (Silver Age)", description: "First Silver Age appearance of Captain America.", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "Avengers", issue_number: "57", publisher: "Marvel", cover_year: 1968, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Vision", description: "First appearance of Vision.", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "X-Men", issue_number: "1", publisher: "Marvel", cover_year: 1963, event_type: "FIRST_TEAM", significance: "MEGA_KEY", team_name: "X-Men", character_name: "Magneto", creator_name: "Stan Lee, Jack Kirby", description: "First appearance of the X-Men and Magneto.", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "X-Men", issue_number: "4", publisher: "Marvel", cover_year: 1964, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Scarlet Witch", team_name: "Brotherhood of Evil Mutants", description: "First appearance of Scarlet Witch, Quicksilver, Brotherhood.", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "X-Men", issue_number: "12", publisher: "Marvel", cover_year: 1965, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Juggernaut", villain_name: "Juggernaut", description: "First appearance of Juggernaut. Origin of Professor X.", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "X-Men", issue_number: "14", publisher: "Marvel", cover_year: 1965, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Sentinels", description: "First appearance of the Sentinels.", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "Strange Tales", issue_number: "110", publisher: "Marvel", cover_year: 1963, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Doctor Strange", creator_name: "Stan Lee, Steve Ditko", description: "First appearance of Doctor Strange.", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "Strange Tales", issue_number: "135", publisher: "Marvel", cover_year: 1965, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Nick Fury", team_name: "S.H.I.E.L.D.", description: "First appearance of Nick Fury, Agent of S.H.I.E.L.D.", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "Daredevil", issue_number: "1", publisher: "Marvel", cover_year: 1964, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Daredevil", creator_name: "Stan Lee, Bill Everett", description: "First appearance of Daredevil.", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "Sgt. Fury and his Howling Commandos", issue_number: "1", publisher: "Marvel", cover_year: 1963, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Nick Fury", creator_name: "Stan Lee, Jack Kirby", description: "First appearance of Nick Fury.", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "Silver Surfer", issue_number: "1", publisher: "Marvel", cover_year: 1968, event_type: "VOLUME_START", significance: "MAJOR_KEY", character_name: "Silver Surfer", description: "First issue of Silver Surfer solo series.", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "Captain Marvel", issue_number: "1", publisher: "Marvel", cover_year: 1968, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Captain Marvel (Mar-Vell)", description: "First appearance of Captain Marvel (Mar-Vell).", era: "SILVER_AGE", source_attribution: "Overstreet" },

  // ═══════════════════════════════════════════
  // BRONZE AGE (1970-1984)
  // ═══════════════════════════════════════════

  { series: "Amazing Spider-Man", issue_number: "101", publisher: "Marvel", cover_year: 1971, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Morbius", villain_name: "Morbius", description: "First appearance of Morbius the Living Vampire.", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "Amazing Spider-Man", issue_number: "121", publisher: "Marvel", cover_year: 1973, event_type: "DEATH", significance: "MEGA_KEY", character_name: "Gwen Stacy", story_arc_name: "The Night Gwen Stacy Died", description: "Death of Gwen Stacy. One of most important comics ever published.", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "Amazing Spider-Man", issue_number: "122", publisher: "Marvel", cover_year: 1973, event_type: "DEATH", significance: "MEGA_KEY", character_name: "Green Goblin (Norman Osborn)", story_arc_name: "The Night Gwen Stacy Died", description: "Death of Norman Osborn / Green Goblin.", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "Amazing Spider-Man", issue_number: "129", publisher: "Marvel", cover_year: 1974, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Punisher", creator_name: "Gerry Conway, Ross Andru", description: "First appearance of the Punisher.", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "Amazing Spider-Man", issue_number: "194", publisher: "Marvel", cover_year: 1979, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Black Cat", description: "First appearance of Black Cat.", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "Amazing Spider-Man", issue_number: "238", publisher: "Marvel", cover_year: 1983, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Hobgoblin", villain_name: "Hobgoblin", description: "First appearance of the Hobgoblin.", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "Amazing Spider-Man", issue_number: "252", publisher: "Marvel", cover_year: 1984, event_type: "FIRST_COSTUME", significance: "MEGA_KEY", character_name: "Spider-Man (Black Suit)", description: "First appearance of Spider-Man's black costume (alien symbiote).", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "Amazing Spider-Man", issue_number: "298", publisher: "Marvel", cover_year: 1988, event_type: "FIRST_CAMEO", significance: "MAJOR_KEY", character_name: "Venom", creator_name: "Todd McFarlane", description: "First cameo of Venom. First Todd McFarlane art on ASM.", era: "COPPER_AGE", source_attribution: "Overstreet" },
  { series: "Amazing Spider-Man", issue_number: "300", publisher: "Marvel", cover_year: 1988, event_type: "FIRST_FULL", significance: "MEGA_KEY", character_name: "Venom", villain_name: "Venom", creator_name: "David Michelinie, Todd McFarlane", description: "First full appearance of Venom.", era: "COPPER_AGE", source_attribution: "Overstreet" },
  { series: "Amazing Spider-Man", issue_number: "361", publisher: "Marvel", cover_year: 1992, event_type: "FIRST_FULL", significance: "MEGA_KEY", character_name: "Carnage", villain_name: "Carnage", description: "First full appearance of Carnage.", era: "MODERN_AGE", source_attribution: "Overstreet" },

  { series: "Giant-Size X-Men", issue_number: "1", publisher: "Marvel", cover_year: 1975, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Storm", team_name: "New X-Men", creator_name: "Len Wein, Dave Cockrum", description: "First appearance of Storm, Colossus, Nightcrawler, Thunderbird. New X-Men team.", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "X-Men", issue_number: "94", publisher: "Marvel", cover_year: 1975, event_type: "CREATOR_RUN_START", significance: "MEGA_KEY", creator_name: "Chris Claremont", team_name: "X-Men", description: "New X-Men begin. Start of Claremont era.", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "X-Men", issue_number: "101", publisher: "Marvel", cover_year: 1976, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Phoenix", description: "First appearance of Phoenix. Origin of Phoenix Force.", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "X-Men", issue_number: "120", publisher: "Marvel", cover_year: 1979, event_type: "FIRST_CAMEO", significance: "MAJOR_KEY", character_name: "Alpha Flight", team_name: "Alpha Flight", description: "First appearance of Alpha Flight.", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "X-Men", issue_number: "129", publisher: "Marvel", cover_year: 1980, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Kitty Pryde", team_name: "Hellfire Club", story_arc_name: "Dark Phoenix Saga", description: "First appearance of Kitty Pryde and Emma Frost. Dark Phoenix Saga begins.", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "X-Men", issue_number: "130", publisher: "Marvel", cover_year: 1980, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Dazzler", story_arc_name: "Dark Phoenix Saga", description: "First appearance of Dazzler.", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "X-Men", issue_number: "135", publisher: "Marvel", cover_year: 1980, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Dark Phoenix", story_arc_name: "Dark Phoenix Saga", description: "First appearance of Dark Phoenix.", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "X-Men", issue_number: "137", publisher: "Marvel", cover_year: 1980, event_type: "DEATH", significance: "MEGA_KEY", character_name: "Jean Grey", story_arc_name: "Dark Phoenix Saga", description: "Death of Jean Grey / Phoenix. End of Dark Phoenix Saga.", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "X-Men", issue_number: "141", publisher: "Marvel", cover_year: 1981, event_type: "STORY_ARC_START", significance: "MEGA_KEY", story_arc_name: "Days of Future Past", description: "Days of Future Past Part 1. Iconic dystopian future story.", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "X-Men", issue_number: "266", publisher: "Marvel", cover_year: 1990, event_type: "FIRST_FULL", significance: "MAJOR_KEY", character_name: "Gambit", creator_name: "Chris Claremont, Jim Lee", description: "First full appearance of Gambit.", era: "COPPER_AGE", source_attribution: "Overstreet" },

  { series: "New Mutants", issue_number: "87", publisher: "Marvel", cover_year: 1990, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Cable", creator_name: "Rob Liefeld", description: "First appearance of Cable.", era: "COPPER_AGE", source_attribution: "Overstreet" },
  { series: "New Mutants", issue_number: "98", publisher: "Marvel", cover_year: 1991, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Deadpool", creator_name: "Rob Liefeld, Fabian Nicieza", description: "First appearance of Deadpool.", era: "MODERN_AGE", source_attribution: "Overstreet" },
  { series: "New Mutants", issue_number: "100", publisher: "Marvel", cover_year: 1991, event_type: "FINAL_ISSUE", significance: "MINOR_KEY", description: "Last issue. Leads into X-Force #1.", era: "MODERN_AGE", source_attribution: "Overstreet" },

  { series: "Iron Fist", issue_number: "14", publisher: "Marvel", cover_year: 1977, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Sabretooth", villain_name: "Sabretooth", description: "First appearance of Sabretooth.", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "Hero for Hire", issue_number: "1", publisher: "Marvel", cover_year: 1972, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Luke Cage", description: "First appearance of Luke Cage.", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "Marvel Premiere", issue_number: "15", publisher: "Marvel", cover_year: 1974, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Iron Fist", description: "First appearance of Iron Fist.", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "Werewolf by Night", issue_number: "32", publisher: "Marvel", cover_year: 1975, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Moon Knight", description: "First appearance of Moon Knight.", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "Marvel Spotlight", issue_number: "5", publisher: "Marvel", cover_year: 1972, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Ghost Rider (Johnny Blaze)", description: "First appearance of Ghost Rider (Johnny Blaze).", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "Ms. Marvel", issue_number: "1", publisher: "Marvel", cover_year: 1977, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Ms. Marvel (Carol Danvers)", description: "First appearance of Ms. Marvel (Carol Danvers).", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "Star Wars", issue_number: "1", publisher: "Marvel", cover_year: 1977, event_type: "MEDIA_ADAPTATION_SOURCE", significance: "MAJOR_KEY", description: "First Star Wars comic adaptation. 30-cent cover variant is key.", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "Marvel Super Heroes Secret Wars", issue_number: "8", publisher: "Marvel", cover_year: 1984, event_type: "FIRST_COSTUME", significance: "MEGA_KEY", character_name: "Spider-Man", story_arc_name: "Secret Wars", description: "Origin of Spider-Man's alien symbiote black costume (later becomes Venom).", era: "BRONZE_AGE", source_attribution: "Overstreet" },

  // DC Bronze Age
  { series: "New Teen Titans", issue_number: "1", publisher: "DC", cover_year: 1980, event_type: "FIRST_TEAM", significance: "MAJOR_KEY", team_name: "New Teen Titans", creator_name: "Marv Wolfman, George Perez", description: "First appearance of the New Teen Titans.", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "New Teen Titans", issue_number: "2", publisher: "DC", cover_year: 1980, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Deathstroke", villain_name: "Deathstroke", description: "First appearance of Deathstroke the Terminator.", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "DC Comics Presents", issue_number: "26", publisher: "DC", cover_year: 1980, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Cyborg", team_name: "New Teen Titans", description: "First appearance of Cyborg, Starfire, Raven (preview).", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "Batman", issue_number: "232", publisher: "DC", cover_year: 1971, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Ra's al Ghul", villain_name: "Ra's al Ghul", creator_name: "Denny O'Neil, Neal Adams", description: "First appearance of Ra's al Ghul.", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "Batman", issue_number: "227", publisher: "DC", cover_year: 1970, event_type: "HISTORIC_COVER", significance: "MAJOR_KEY", character_name: "Batman", creator_name: "Neal Adams", description: "Classic Neal Adams cover. Homage to Detective Comics #31.", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "Batman", issue_number: "251", publisher: "DC", cover_year: 1973, event_type: "HISTORIC_COVER", significance: "MAJOR_KEY", character_name: "Joker", creator_name: "Neal Adams", description: "Classic Joker cover by Neal Adams. Joker's Five-Way Revenge.", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "Batman", issue_number: "357", publisher: "DC", cover_year: 1983, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Jason Todd", description: "First appearance of Jason Todd (pre-Crisis).", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "Swamp Thing", issue_number: "37", publisher: "DC", cover_year: 1985, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "John Constantine", creator_name: "Alan Moore", description: "First appearance of John Constantine.", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "House of Secrets", issue_number: "92", publisher: "DC", cover_year: 1971, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Swamp Thing", creator_name: "Len Wein, Bernie Wrightson", description: "First appearance of Swamp Thing.", era: "BRONZE_AGE", source_attribution: "Overstreet" },

  // Independent Bronze Age
  { series: "Teenage Mutant Ninja Turtles", issue_number: "1", publisher: "Mirage", cover_year: 1984, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", team_name: "Teenage Mutant Ninja Turtles", creator_name: "Kevin Eastman, Peter Laird", description: "First appearance of the TMNT. Indie comic phenomenon.", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "Cerebus the Aardvark", issue_number: "1", publisher: "Aardvark-Vanaheim", cover_year: 1977, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Cerebus", creator_name: "Dave Sim", description: "First appearance of Cerebus. Landmark indie comic.", era: "BRONZE_AGE", source_attribution: "Overstreet" },

  // ═══════════════════════════════════════════
  // COPPER AGE (1984-1991) & MODERN AGE (1991-1999)
  // ═══════════════════════════════════════════

  { series: "Batman: The Dark Knight Returns", issue_number: "1", publisher: "DC", cover_year: 1986, event_type: "STORY_ARC_START", significance: "MEGA_KEY", character_name: "Batman", creator_name: "Frank Miller", story_arc_name: "The Dark Knight Returns", description: "Start of Dark Knight Returns. Redefined Batman.", era: "COPPER_AGE", source_attribution: "Overstreet" },
  { series: "Watchmen", issue_number: "1", publisher: "DC", cover_year: 1986, event_type: "STORY_ARC_START", significance: "MEGA_KEY", creator_name: "Alan Moore, Dave Gibbons", story_arc_name: "Watchmen", description: "Start of Watchmen. Greatest graphic novel ever written.", era: "COPPER_AGE", source_attribution: "Overstreet" },
  { series: "Batman", issue_number: "404", publisher: "DC", cover_year: 1987, event_type: "STORY_ARC_START", significance: "MEGA_KEY", character_name: "Batman", creator_name: "Frank Miller, David Mazzucchelli", story_arc_name: "Batman: Year One", description: "Batman: Year One begins.", era: "COPPER_AGE", source_attribution: "Overstreet" },
  { series: "Batman", issue_number: "423", publisher: "DC", cover_year: 1988, event_type: "HISTORIC_COVER", significance: "MAJOR_KEY", character_name: "Batman", creator_name: "Todd McFarlane", description: "Classic Todd McFarlane Batman cover.", era: "COPPER_AGE", source_attribution: "Overstreet" },
  { series: "Batman", issue_number: "426", publisher: "DC", cover_year: 1988, event_type: "STORY_ARC_START", significance: "MAJOR_KEY", character_name: "Jason Todd", villain_name: "Joker", story_arc_name: "A Death in the Family", description: "A Death in the Family begins.", era: "COPPER_AGE", source_attribution: "Overstreet" },
  { series: "Batman", issue_number: "428", publisher: "DC", cover_year: 1988, event_type: "DEATH", significance: "MEGA_KEY", character_name: "Jason Todd (Robin)", story_arc_name: "A Death in the Family", description: "Death of Robin (Jason Todd). Reader vote decided his fate.", era: "COPPER_AGE", source_attribution: "Overstreet" },
  { series: "Batman Adventures", issue_number: "12", publisher: "DC", cover_year: 1993, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Harley Quinn", creator_name: "Paul Dini, Bruce Timm", description: "First comic appearance of Harley Quinn.", era: "MODERN_AGE", source_attribution: "Overstreet" },
  { series: "Batman", issue_number: "497", publisher: "DC", cover_year: 1993, event_type: "STORY_ARC_KEY", significance: "MAJOR_KEY", character_name: "Batman", villain_name: "Bane", story_arc_name: "Knightfall", description: "Bane breaks Batman's back.", era: "MODERN_AGE", source_attribution: "Overstreet" },
  { series: "Crisis on Infinite Earths", issue_number: "7", publisher: "DC", cover_year: 1985, event_type: "DEATH", significance: "MEGA_KEY", character_name: "Supergirl", story_arc_name: "Crisis on Infinite Earths", description: "Death of Supergirl.", era: "COPPER_AGE", source_attribution: "Overstreet" },
  { series: "Crisis on Infinite Earths", issue_number: "8", publisher: "DC", cover_year: 1985, event_type: "DEATH", significance: "MEGA_KEY", character_name: "Flash (Barry Allen)", story_arc_name: "Crisis on Infinite Earths", description: "Death of Flash (Barry Allen).", era: "COPPER_AGE", source_attribution: "Overstreet" },

  { series: "Saga of the Swamp Thing", issue_number: "21", publisher: "DC", cover_year: 1984, event_type: "CREATOR_RUN_START", significance: "MAJOR_KEY", character_name: "Swamp Thing", creator_name: "Alan Moore", description: "Alan Moore begins writing Swamp Thing. The Anatomy Lesson.", era: "COPPER_AGE", source_attribution: "Overstreet" },
  { series: "The Sandman", issue_number: "1", publisher: "DC/Vertigo", cover_year: 1989, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Morpheus (Dream)", creator_name: "Neil Gaiman", description: "First appearance of Morpheus/Dream. Start of Sandman.", era: "COPPER_AGE", source_attribution: "Overstreet" },

  // Image Comics
  { series: "Spawn", issue_number: "1", publisher: "Image", cover_year: 1992, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Spawn", creator_name: "Todd McFarlane", description: "First appearance of Spawn. Image Comics launch title.", era: "MODERN_AGE", source_attribution: "Overstreet" },
  { series: "The Walking Dead", issue_number: "1", publisher: "Image", cover_year: 2003, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Rick Grimes", creator_name: "Robert Kirkman, Tony Moore", description: "First appearance of Rick Grimes. Start of The Walking Dead.", era: "INDEPENDENT_AGE", source_attribution: "Overstreet" },
  { series: "Saga", issue_number: "1", publisher: "Image", cover_year: 2012, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Alana", creator_name: "Brian K. Vaughan, Fiona Staples", description: "First issue of Saga.", era: "POST_MODERN_AGE", source_attribution: "Overstreet" },
  { series: "Invincible", issue_number: "1", publisher: "Image", cover_year: 2003, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Invincible (Mark Grayson)", creator_name: "Robert Kirkman, Cory Walker", description: "First appearance of Invincible.", era: "INDEPENDENT_AGE", source_attribution: "Overstreet" },

  // ═══════════════════════════════════════════
  // INDEPENDENT AGE (1999-2010) & POST-MODERN AGE (2011-Present)
  // ═══════════════════════════════════════════

  { series: "X-Force", issue_number: "1", publisher: "Marvel", cover_year: 1991, event_type: "VOLUME_START", significance: "MINOR_KEY", team_name: "X-Force", creator_name: "Rob Liefeld", description: "First issue of X-Force. Multiple variant covers.", era: "MODERN_AGE", source_attribution: "Overstreet" },
  { series: "X-Men", issue_number: "1", publisher: "Marvel", cover_year: 1991, event_type: "VOLUME_START", significance: "MAJOR_KEY", team_name: "X-Men", creator_name: "Chris Claremont, Jim Lee", description: "X-Men Vol 2 #1. Best-selling comic of all time (8+ million copies).", era: "MODERN_AGE", source_attribution: "Overstreet" },
  { series: "Spider-Man", issue_number: "1", publisher: "Marvel", cover_year: 1990, event_type: "VOLUME_START", significance: "MINOR_KEY", character_name: "Spider-Man", creator_name: "Todd McFarlane", description: "Spider-Man #1 by McFarlane. Multiple cover variants.", era: "COPPER_AGE", source_attribution: "Overstreet" },
  { series: "Ultimate Spider-Man", issue_number: "1", publisher: "Marvel", cover_year: 2000, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Spider-Man (Ultimate)", creator_name: "Brian Michael Bendis, Mark Bagley", description: "First issue Ultimate Spider-Man. Start of Ultimate Universe.", era: "INDEPENDENT_AGE", source_attribution: "Overstreet" },
  { series: "Ultimate Fallout", issue_number: "4", publisher: "Marvel", cover_year: 2011, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Miles Morales", creator_name: "Brian Michael Bendis, Sara Pichelli", description: "First appearance of Miles Morales as Spider-Man.", era: "POST_MODERN_AGE", source_attribution: "Overstreet" },
  { series: "Edge of Spider-Verse", issue_number: "2", publisher: "Marvel", cover_year: 2014, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Spider-Gwen", description: "First appearance of Spider-Gwen (Ghost-Spider).", era: "POST_MODERN_AGE", source_attribution: "Overstreet" },
  { series: "Ms. Marvel", issue_number: "1", publisher: "Marvel", cover_year: 2014, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Kamala Khan", creator_name: "G. Willow Wilson, Adrian Alphona", description: "First Kamala Khan solo issue. First Muslim character to headline.", era: "POST_MODERN_AGE", source_attribution: "Overstreet" },
  { series: "Thor", issue_number: "1", publisher: "Marvel", cover_year: 2014, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Jane Foster (Thor)", creator_name: "Jason Aaron, Russell Dauterman", description: "First appearance of Jane Foster as Thor.", era: "POST_MODERN_AGE", source_attribution: "Overstreet" },
  { series: "Venom", issue_number: "3", publisher: "Marvel", cover_year: 2018, event_type: "FIRST_FULL", significance: "MAJOR_KEY", character_name: "Knull", villain_name: "Knull", creator_name: "Donny Cates, Ryan Stegman", description: "First full appearance of Knull, God of Symbiotes.", era: "POST_MODERN_AGE", source_attribution: "Overstreet" },

  // Modern DC
  { series: "Superman", issue_number: "75", publisher: "DC", cover_year: 1993, event_type: "DEATH", significance: "MEGA_KEY", character_name: "Superman", story_arc_name: "The Death of Superman", description: "Death of Superman. Massive cultural event.", era: "MODERN_AGE", source_attribution: "Overstreet" },
  { series: "Batman", issue_number: "635", publisher: "DC", cover_year: 2005, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Red Hood (Jason Todd)", story_arc_name: "Under the Hood", description: "First appearance of Red Hood (Jason Todd returns).", era: "INDEPENDENT_AGE", source_attribution: "Overstreet" },
  { series: "Batman", issue_number: "655", publisher: "DC", cover_year: 2006, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Damian Wayne", creator_name: "Grant Morrison, Andy Kubert", description: "First appearance of Damian Wayne.", era: "INDEPENDENT_AGE", source_attribution: "Overstreet" },
  { series: "The Killing Joke", issue_number: "1", publisher: "DC", cover_year: 1988, event_type: "STORY_ARC_KEY", significance: "MEGA_KEY", character_name: "Joker", creator_name: "Alan Moore, Brian Bolland", description: "The Killing Joke. Definitive Joker story. Barbara Gordon paralyzed.", era: "COPPER_AGE", source_attribution: "Overstreet" },
  { series: "Preacher", issue_number: "1", publisher: "DC/Vertigo", cover_year: 1995, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Jesse Custer", creator_name: "Garth Ennis, Steve Dillon", description: "First appearance of Jesse Custer. Start of Preacher.", era: "MODERN_AGE", source_attribution: "Overstreet" },
  { series: "Fables", issue_number: "1", publisher: "DC/Vertigo", cover_year: 2002, event_type: "VOLUME_START", significance: "MINOR_KEY", creator_name: "Bill Willingham", description: "First issue of Fables.", era: "INDEPENDENT_AGE", source_attribution: "Overstreet" },

  // ═══════════════════════════════════════════
  // DARK HORSE
  // ═══════════════════════════════════════════
  { series: "Hellboy: Seed of Destruction", issue_number: "1", publisher: "Dark Horse", cover_year: 1994, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Hellboy", creator_name: "Mike Mignola", description: "First appearance of Hellboy in solo series.", era: "MODERN_AGE", source_attribution: "Overstreet" },
  { series: "Sin City", issue_number: "1", publisher: "Dark Horse", cover_year: 1991, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Marv", creator_name: "Frank Miller", description: "First issue of Sin City.", era: "MODERN_AGE", source_attribution: "Overstreet" },
  { series: "The Mask", issue_number: "1", publisher: "Dark Horse", cover_year: 1991, event_type: "FIRST_APPEARANCE", significance: "MINOR_KEY", character_name: "The Mask", description: "First appearance of The Mask in color series.", era: "MODERN_AGE", source_attribution: "Overstreet" },

  // ═══════════════════════════════════════════
  // IDW
  // ═══════════════════════════════════════════
  { series: "Locke & Key", issue_number: "1", publisher: "IDW", cover_year: 2008, event_type: "VOLUME_START", significance: "MINOR_KEY", creator_name: "Joe Hill, Gabriel Rodriguez", description: "First issue of Locke & Key.", era: "INDEPENDENT_AGE", source_attribution: "Overstreet" },

  // ═══════════════════════════════════════════
  // VALIANT
  // ═══════════════════════════════════════════
  { series: "Harbinger", issue_number: "1", publisher: "Valiant", cover_year: 1992, event_type: "FIRST_APPEARANCE", significance: "MINOR_KEY", character_name: "Harbinger", description: "First issue of Harbinger. Valiant Comics launch.", era: "MODERN_AGE", source_attribution: "Overstreet" },

  // ═══════════════════════════════════════════
  // MANGA (Japanese)
  // ═══════════════════════════════════════════
  { series: "Astro Boy", issue_number: "1", publisher: "Kobunsha", cover_year: 1952, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Astro Boy (Tetsuwan Atom)", creator_name: "Osamu Tezuka", description: "First Astro Boy manga. Birth of modern manga.", era: "ATOMIC_AGE", source_attribution: "Historical" },
  { series: "Dragon Ball", issue_number: "1", publisher: "Shueisha", cover_year: 1984, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Goku", creator_name: "Akira Toriyama", description: "First chapter of Dragon Ball. Most influential manga.", era: "BRONZE_AGE", source_attribution: "Historical" },
  { series: "Akira", issue_number: "1", publisher: "Kodansha", cover_year: 1982, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Kaneda", creator_name: "Katsuhiro Otomo", description: "First chapter of Akira. Revolutionized manga and anime.", era: "BRONZE_AGE", source_attribution: "Historical" },
  { series: "Naruto", issue_number: "1", publisher: "Shueisha", cover_year: 1999, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Naruto Uzumaki", creator_name: "Masashi Kishimoto", description: "First chapter of Naruto.", era: "INDEPENDENT_AGE", source_attribution: "Historical" },
  { series: "One Piece", issue_number: "1", publisher: "Shueisha", cover_year: 1997, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Monkey D. Luffy", creator_name: "Eiichiro Oda", description: "First chapter of One Piece. Best-selling manga of all time.", era: "MODERN_AGE", source_attribution: "Historical" },
  { series: "My Hero Academia", issue_number: "1", publisher: "Shueisha", cover_year: 2014, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Izuku Midoriya", creator_name: "Kohei Horikoshi", description: "First chapter of My Hero Academia.", era: "POST_MODERN_AGE", source_attribution: "Historical" },
  { series: "Attack on Titan", issue_number: "1", publisher: "Kodansha", cover_year: 2009, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Eren Yeager", creator_name: "Hajime Isayama", description: "First chapter of Attack on Titan.", era: "INDEPENDENT_AGE", source_attribution: "Historical" },
  { series: "Demon Slayer: Kimetsu no Yaiba", issue_number: "1", publisher: "Shueisha", cover_year: 2016, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Tanjiro Kamado", creator_name: "Koyoharu Gotouge", description: "First chapter of Demon Slayer.", era: "POST_MODERN_AGE", source_attribution: "Historical" },
  { series: "Jujutsu Kaisen", issue_number: "1", publisher: "Shueisha", cover_year: 2018, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Yuji Itadori", creator_name: "Gege Akutami", description: "First chapter of Jujutsu Kaisen.", era: "POST_MODERN_AGE", source_attribution: "Historical" },
  { series: "Chainsaw Man", issue_number: "1", publisher: "Shueisha", cover_year: 2018, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Denji", creator_name: "Tatsuki Fujimoto", description: "First chapter of Chainsaw Man.", era: "POST_MODERN_AGE", source_attribution: "Historical" },

  // ═══════════════════════════════════════════
  // EUROPEAN COMICS (Franco-Belgian BD)
  // ═══════════════════════════════════════════
  { series: "The Adventures of Tintin", issue_number: "1", publisher: "Casterman", cover_year: 1929, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Tintin", creator_name: "Hergé", description: "First appearance of Tintin. Most famous European comic.", era: "GOLDEN_AGE", source_attribution: "Historical" },
  { series: "Asterix", issue_number: "1", publisher: "Dargaud", cover_year: 1961, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Asterix", creator_name: "René Goscinny, Albert Uderzo", description: "First appearance of Asterix and Obelix.", era: "SILVER_AGE", source_attribution: "Historical" },
  { series: "The Smurfs", issue_number: "1", publisher: "Dupuis", cover_year: 1958, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Smurfs", creator_name: "Peyo", description: "First appearance of the Smurfs.", era: "SILVER_AGE", source_attribution: "Historical" },
  { series: "Lucky Luke", issue_number: "1", publisher: "Dupuis", cover_year: 1946, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Lucky Luke", creator_name: "Morris", description: "First appearance of Lucky Luke.", era: "ATOMIC_AGE", source_attribution: "Historical" },
  { series: "Valerian and Laureline", issue_number: "1", publisher: "Dargaud", cover_year: 1967, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Valerian", creator_name: "Pierre Christin, Jean-Claude Mézières", description: "First Valerian and Laureline. Influenced Star Wars.", era: "SILVER_AGE", source_attribution: "Historical" },
  { series: "The Incal", issue_number: "1", publisher: "Les Humanoïdes Associés", cover_year: 1981, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "John Difool", creator_name: "Alejandro Jodorowsky, Moebius", description: "First chapter of The Incal. Landmark sci-fi graphic novel.", era: "BRONZE_AGE", source_attribution: "Historical" },
  { series: "Blacksad", issue_number: "1", publisher: "Dargaud", cover_year: 2000, event_type: "FIRST_APPEARANCE", significance: "MINOR_KEY", character_name: "John Blacksad", creator_name: "Juan Díaz Canales, Juanjo Guarnido", description: "First album of Blacksad. Acclaimed noir series.", era: "INDEPENDENT_AGE", source_attribution: "Historical" },

  // ═══════════════════════════════════════════
  // ITALIAN FUMETTI
  // ═══════════════════════════════════════════
  { series: "Diabolik", issue_number: "1", publisher: "Astorina", cover_year: 1962, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Diabolik", creator_name: "Angela and Luciana Giussani", description: "First appearance of Diabolik. Iconic Italian anti-hero.", era: "SILVER_AGE", source_attribution: "Historical" },
  { series: "Corto Maltese", issue_number: "1", publisher: "Rizzoli", cover_year: 1967, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Corto Maltese", creator_name: "Hugo Pratt", description: "First appearance of Corto Maltese. Greatest Italian comic.", era: "SILVER_AGE", source_attribution: "Historical" },
  { series: "Dylan Dog", issue_number: "1", publisher: "Sergio Bonelli Editore", cover_year: 1986, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Dylan Dog", creator_name: "Tiziano Sclavi", description: "First appearance of Dylan Dog. Best-selling Italian comic.", era: "COPPER_AGE", source_attribution: "Historical" },
  { series: "Tex Willer", issue_number: "1", publisher: "Sergio Bonelli Editore", cover_year: 1948, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Tex Willer", creator_name: "Gianluigi Bonelli, Aurelio Galleppini", description: "First appearance of Tex Willer. Legendary Italian western.", era: "ATOMIC_AGE", source_attribution: "Historical" },

  // ═══════════════════════════════════════════
  // BRITISH COMICS
  // ═══════════════════════════════════════════
  { series: "2000 AD", issue_number: "2", publisher: "IPC/Rebellion", cover_year: 1977, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Judge Dredd", creator_name: "John Wagner, Carlos Ezquerra", description: "First appearance of Judge Dredd.", era: "BRONZE_AGE", source_attribution: "Historical" },
  { series: "V for Vendetta", issue_number: "1", publisher: "Quality/DC", cover_year: 1982, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "V", creator_name: "Alan Moore, David Lloyd", description: "First appearance of V. V for Vendetta begins.", era: "BRONZE_AGE", source_attribution: "Historical" },
  { series: "Miracleman", issue_number: "1", publisher: "Eclipse", cover_year: 1985, event_type: "VOLUME_START", significance: "MAJOR_KEY", character_name: "Miracleman", creator_name: "Alan Moore", description: "First Eclipse Miracleman issue. Alan Moore deconstruction.", era: "COPPER_AGE", source_attribution: "Overstreet" },

  // ═══════════════════════════════════════════
  // BRAZILIAN COMICS
  // ═══════════════════════════════════════════
  { series: "Turma da Mônica", issue_number: "1", publisher: "Editora Abril", cover_year: 1970, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Mônica", creator_name: "Mauricio de Sousa", description: "First issue of Monica's Gang. Most popular Brazilian comic.", era: "BRONZE_AGE", source_attribution: "Historical" },

  // ═══════════════════════════════════════════
  // KOREAN MANHWA
  // ═══════════════════════════════════════════
  { series: "Solo Leveling", issue_number: "1", publisher: "D&C Media", cover_year: 2018, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Sung Jinwoo", creator_name: "Chugong, DUBU", description: "First chapter of Solo Leveling. Global manhwa phenomenon.", era: "POST_MODERN_AGE", source_attribution: "Historical" },
  { series: "Tower of God", issue_number: "1", publisher: "Naver Webtoon", cover_year: 2010, event_type: "FIRST_APPEARANCE", significance: "MINOR_KEY", character_name: "Twenty-Fifth Bam", creator_name: "SIU", description: "First chapter of Tower of God.", era: "INDEPENDENT_AGE", source_attribution: "Historical" },

  // ═══════════════════════════════════════════
  // MEXICAN COMICS (Historietas)
  // ═══════════════════════════════════════════
  { series: "El Santo", issue_number: "1", publisher: "José G. Cruz", cover_year: 1952, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "El Santo", description: "First El Santo comic. Legendary Mexican wrestling hero.", era: "ATOMIC_AGE", source_attribution: "Historical" },
  { series: "Kalimán", issue_number: "1", publisher: "Promotora K", cover_year: 1965, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Kalimán", description: "First issue of Kalimán. Most popular Mexican comic.", era: "SILVER_AGE", source_attribution: "Historical" },
  { series: "Memín Pinguín", issue_number: "1", publisher: "Grupo Editorial Vid", cover_year: 1945, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Memín Pinguín", creator_name: "Yolanda Vargas Dulché", description: "First appearance of Memín Pinguín.", era: "GOLDEN_AGE", source_attribution: "Historical" },

  // ═══════════════════════════════════════════
  // ARGENTINE COMICS
  // ═══════════════════════════════════════════
  { series: "Mafalda", issue_number: "1", publisher: "Ediciones de la Flor", cover_year: 1964, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Mafalda", creator_name: "Quino", description: "First appearance of Mafalda. Most important Argentine comic.", era: "SILVER_AGE", source_attribution: "Historical" },
  { series: "El Eternauta", issue_number: "1", publisher: "Hora Cero", cover_year: 1957, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Juan Salvo", creator_name: "Héctor Germán Oesterheld, Francisco Solano López", description: "First El Eternauta. Greatest Argentine graphic novel.", era: "SILVER_AGE", source_attribution: "Historical" },

  // ═══════════════════════════════════════════
  // SPANISH COMICS
  // ═══════════════════════════════════════════
  { series: "Mortadelo y Filemón", issue_number: "1", publisher: "Bruguera", cover_year: 1958, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Mortadelo", creator_name: "Francisco Ibáñez", description: "First appearance of Mortadelo y Filemón. Spain's most popular comic.", era: "SILVER_AGE", source_attribution: "Historical" },

  // ═══════════════════════════════════════════
  // INDIAN COMICS
  // ═══════════════════════════════════════════
  { series: "Amar Chitra Katha", issue_number: "1", publisher: "India Book House", cover_year: 1967, event_type: "VOLUME_START", significance: "MAJOR_KEY", creator_name: "Anant Pai", description: "First Amar Chitra Katha. Most influential Indian comic series.", era: "SILVER_AGE", source_attribution: "Historical" },
  { series: "Nagraj", issue_number: "1", publisher: "Raj Comics", cover_year: 1986, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Nagraj", description: "First appearance of Nagraj. India's most popular superhero.", era: "COPPER_AGE", source_attribution: "Historical" },

  // ═══════════════════════════════════════════
  // CHINESE COMICS (Manhua)
  // ═══════════════════════════════════════════
  { series: "Chinese Hero: Tales of the Blood Sword", issue_number: "1", publisher: "Jade Dynasty", cover_year: 1980, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Chinese Hero", creator_name: "Ma Wing-shing", description: "First Chinese Hero. Influential Hong Kong manhua.", era: "BRONZE_AGE", source_attribution: "Historical" },
  { series: "The Ravages of Time", issue_number: "1", publisher: "Tong Li Comics", cover_year: 2001, event_type: "VOLUME_START", significance: "MINOR_KEY", creator_name: "Chan Mou", description: "First issue of Ravages of Time. Premier Chinese manhua.", era: "INDEPENDENT_AGE", source_attribution: "Historical" },

  // ═══════════════════════════════════════════
  // ADDITIONAL MEGA KEYS & MODERN SPEC BOOKS
  // ═══════════════════════════════════════════
  { series: "Bone", issue_number: "1", publisher: "Cartoon Books", cover_year: 1991, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Fone Bone", creator_name: "Jeff Smith", description: "First appearance of Bone characters. Landmark indie comic.", era: "MODERN_AGE", source_attribution: "Overstreet" },
  { series: "Usagi Yojimbo", issue_number: "1", publisher: "Fantagraphics", cover_year: 1987, event_type: "FIRST_APPEARANCE", significance: "MINOR_KEY", character_name: "Miyamoto Usagi", creator_name: "Stan Sakai", description: "First Usagi Yojimbo solo series.", era: "COPPER_AGE", source_attribution: "Overstreet" },
  { series: "Strangers in Paradise", issue_number: "1", publisher: "Abstract Studio", cover_year: 1993, event_type: "VOLUME_START", significance: "MINOR_KEY", creator_name: "Terry Moore", description: "First issue of Strangers in Paradise.", era: "MODERN_AGE", source_attribution: "Overstreet" },
  { series: "Maus", issue_number: "1", publisher: "Raw", cover_year: 1980, event_type: "VOLUME_START", significance: "MEGA_KEY", creator_name: "Art Spiegelman", description: "First serialized chapter of Maus. Pulitzer Prize winning graphic novel.", era: "BRONZE_AGE", source_attribution: "Historical" },
  { series: "Persepolis", issue_number: "1", publisher: "L'Association", cover_year: 2000, event_type: "VOLUME_START", significance: "MAJOR_KEY", creator_name: "Marjane Satrapi", description: "First volume of Persepolis. Landmark autobiographical graphic novel.", era: "INDEPENDENT_AGE", source_attribution: "Historical" },

  // Horror keys
  { series: "Tales from the Crypt", issue_number: "20", publisher: "EC Comics", cover_year: 1950, event_type: "VOLUME_START", significance: "MEGA_KEY", description: "First horror issue of Tales from the Crypt. EC Horror begins.", era: "ATOMIC_AGE", source_attribution: "Overstreet" },
  { series: "Vault of Horror", issue_number: "12", publisher: "EC Comics", cover_year: 1950, event_type: "VOLUME_START", significance: "MAJOR_KEY", description: "First issue of Vault of Horror under that title.", era: "ATOMIC_AGE", source_attribution: "Overstreet" },
  { series: "Tomb of Dracula", issue_number: "10", publisher: "Marvel", cover_year: 1973, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Blade", description: "First appearance of Blade the Vampire Slayer.", era: "BRONZE_AGE", source_attribution: "Overstreet" },

  // MCU-connected modern keys
  { series: "Avengers", issue_number: "196", publisher: "Marvel", cover_year: 1980, event_type: "FIRST_FULL", significance: "MAJOR_KEY", character_name: "Taskmaster", villain_name: "Taskmaster", description: "First full appearance of Taskmaster.", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "Marvel Spotlight", issue_number: "32", publisher: "Marvel", cover_year: 1977, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Spider-Woman", description: "First appearance of Spider-Woman (Jessica Drew).", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "Iron Man", issue_number: "55", publisher: "Marvel", cover_year: 1973, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Thanos", villain_name: "Thanos", creator_name: "Jim Starlin", description: "First appearance of Thanos and Drax.", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "Infinity Gauntlet", issue_number: "1", publisher: "Marvel", cover_year: 1991, event_type: "STORY_ARC_START", significance: "MAJOR_KEY", villain_name: "Thanos", story_arc_name: "Infinity Gauntlet", creator_name: "Jim Starlin, George Perez", description: "Start of Infinity Gauntlet. Basis for MCU Avengers films.", era: "MODERN_AGE", source_attribution: "Overstreet" },
  { series: "Marvel Preview", issue_number: "4", publisher: "Marvel", cover_year: 1976, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Star-Lord", description: "First appearance of Star-Lord.", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "Iron Man", issue_number: "128", publisher: "Marvel", cover_year: 1979, event_type: "STORY_ARC_KEY", significance: "MAJOR_KEY", character_name: "Iron Man", story_arc_name: "Demon in a Bottle", description: "Demon in a Bottle conclusion. Classic Tony Stark alcoholism story.", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "Daredevil", issue_number: "168", publisher: "Marvel", cover_year: 1981, event_type: "FIRST_APPEARANCE", significance: "MEGA_KEY", character_name: "Elektra", creator_name: "Frank Miller", description: "First appearance of Elektra.", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "Daredevil", issue_number: "181", publisher: "Marvel", cover_year: 1982, event_type: "DEATH", significance: "MAJOR_KEY", character_name: "Elektra", creator_name: "Frank Miller", description: "Death of Elektra.", era: "BRONZE_AGE", source_attribution: "Overstreet" },
  { series: "Daredevil", issue_number: "158", publisher: "Marvel", cover_year: 1979, event_type: "CREATOR_RUN_START", significance: "MAJOR_KEY", creator_name: "Frank Miller", description: "Frank Miller begins Daredevil. Transformative run.", era: "BRONZE_AGE", source_attribution: "Overstreet" },

  // Guardians of the Galaxy keys
  { series: "Marvel Super-Heroes", issue_number: "18", publisher: "Marvel", cover_year: 1969, event_type: "FIRST_TEAM", significance: "MAJOR_KEY", team_name: "Guardians of the Galaxy", description: "First appearance of Guardians of the Galaxy (original team).", era: "SILVER_AGE", source_attribution: "Overstreet" },
  { series: "Annihilation: Conquest Prologue", issue_number: "1", publisher: "Marvel", cover_year: 2007, event_type: "FIRST_TEAM", significance: "MINOR_KEY", team_name: "Guardians of the Galaxy (Modern)", description: "Foundation for modern Guardians team.", era: "INDEPENDENT_AGE", source_attribution: "Overstreet" },

  // Eternals
  { series: "Eternals", issue_number: "1", publisher: "Marvel", cover_year: 1976, event_type: "FIRST_TEAM", significance: "MAJOR_KEY", team_name: "Eternals", creator_name: "Jack Kirby", description: "First appearance of the Eternals.", era: "BRONZE_AGE", source_attribution: "Overstreet" },

  // Shang-Chi
  { series: "Special Marvel Edition", issue_number: "15", publisher: "Marvel", cover_year: 1973, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "Shang-Chi", description: "First appearance of Shang-Chi.", era: "BRONZE_AGE", source_attribution: "Overstreet" },

  // She-Hulk
  { series: "Savage She-Hulk", issue_number: "1", publisher: "Marvel", cover_year: 1980, event_type: "FIRST_APPEARANCE", significance: "MAJOR_KEY", character_name: "She-Hulk", creator_name: "Stan Lee, John Buscema", description: "First appearance of She-Hulk.", era: "BRONZE_AGE", source_attribution: "Overstreet" },

  // Captain Marvel (Monica Rambeau)
  { series: "Amazing Spider-Man Annual", issue_number: "16", publisher: "Marvel", cover_year: 1982, event_type: "FIRST_APPEARANCE", significance: "MINOR_KEY", character_name: "Captain Marvel (Monica Rambeau)", description: "First appearance of Monica Rambeau as Captain Marvel.", era: "BRONZE_AGE", source_attribution: "Overstreet" },

  // America Chavez
  { series: "Vengeance", issue_number: "1", publisher: "Marvel", cover_year: 2011, event_type: "FIRST_APPEARANCE", significance: "MINOR_KEY", character_name: "America Chavez", description: "First appearance of America Chavez.", era: "POST_MODERN_AGE", source_attribution: "Overstreet" },

  // Moon Girl
  { series: "Moon Girl and Devil Dinosaur", issue_number: "1", publisher: "Marvel", cover_year: 2016, event_type: "FIRST_APPEARANCE", significance: "MINOR_KEY", character_name: "Moon Girl (Lunella Lafayette)", description: "First appearance of Moon Girl.", era: "POST_MODERN_AGE", source_attribution: "Overstreet" },

  // Cloak & Dagger
  { series: "Peter Parker, The Spectacular Spider-Man", issue_number: "64", publisher: "Marvel", cover_year: 1982, event_type: "FIRST_APPEARANCE", significance: "MINOR_KEY", character_name: "Cloak", team_name: "Cloak & Dagger", description: "First appearance of Cloak & Dagger.", era: "BRONZE_AGE", source_attribution: "Overstreet" },

  // DC New 52 / Rebirth keys
  { series: "Justice League", issue_number: "1", publisher: "DC", cover_year: 2011, event_type: "VOLUME_START", significance: "MINOR_KEY", team_name: "Justice League", story_arc_name: "New 52", description: "First New 52 Justice League. DC relaunch.", era: "POST_MODERN_AGE", source_attribution: "Overstreet" },
  { series: "DC Universe Rebirth", issue_number: "1", publisher: "DC", cover_year: 2016, event_type: "STORY_ARC_START", significance: "MINOR_KEY", story_arc_name: "Rebirth", creator_name: "Geoff Johns", description: "DC Rebirth begins. Watchmen integrated into DC Universe.", era: "POST_MODERN_AGE", source_attribution: "Overstreet" },
];
