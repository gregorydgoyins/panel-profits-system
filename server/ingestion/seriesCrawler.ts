import pg from 'pg';
import * as cheerio from 'cheerio';
const { Pool } = pg;

const API_TOKEN = process.env.PRICECHARTING_API_TOKEN || '';
const SUPABASE_URL = process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL || '';
const pool = new Pool({ connectionString: SUPABASE_URL, max: 8 });

const API_DELAY_MS = 1200;
const WORKERS = 3;

interface SeriesDef {
  name: string;
  publisher: string;
  maxIssue: number;
  startYear: number;
  aliases?: string[];
}

const SERIES_LIST: SeriesDef[] = [
  // MARVEL — Major Ongoing
  { name: 'Amazing Spider-Man', publisher: 'Marvel', maxIssue: 950, startYear: 1963 },
  { name: 'Uncanny X-Men', publisher: 'Marvel', maxIssue: 600, startYear: 1963 },
  { name: 'X-Men', publisher: 'Marvel', maxIssue: 300, startYear: 1991 },
  { name: 'Avengers', publisher: 'Marvel', maxIssue: 700, startYear: 1963 },
  { name: 'Fantastic Four', publisher: 'Marvel', maxIssue: 650, startYear: 1961 },
  { name: 'Incredible Hulk', publisher: 'Marvel', maxIssue: 475, startYear: 1962 },
  { name: 'Thor', publisher: 'Marvel', maxIssue: 500, startYear: 1966 },
  { name: 'Iron Man', publisher: 'Marvel', maxIssue: 350, startYear: 1968 },
  { name: 'Captain America', publisher: 'Marvel', maxIssue: 450, startYear: 1968 },
  { name: 'Daredevil', publisher: 'Marvel', maxIssue: 400, startYear: 1964 },
  { name: 'Wolverine', publisher: 'Marvel', maxIssue: 200, startYear: 1988 },
  { name: 'Spider-Man', publisher: 'Marvel', maxIssue: 100, startYear: 1990 },
  { name: 'Web of Spider-Man', publisher: 'Marvel', maxIssue: 130, startYear: 1985 },
  { name: 'Spectacular Spider-Man', publisher: 'Marvel', maxIssue: 265, startYear: 1976 },
  { name: 'New Mutants', publisher: 'Marvel', maxIssue: 100, startYear: 1983 },
  { name: 'Punisher', publisher: 'Marvel', maxIssue: 104, startYear: 1987 },
  { name: 'Silver Surfer', publisher: 'Marvel', maxIssue: 150, startYear: 1987 },
  { name: 'Venom', publisher: 'Marvel', maxIssue: 60, startYear: 2018 },
  { name: 'Deadpool', publisher: 'Marvel', maxIssue: 75, startYear: 1997 },
  { name: 'Moon Knight', publisher: 'Marvel', maxIssue: 40, startYear: 1980 },
  { name: 'Ghost Rider', publisher: 'Marvel', maxIssue: 95, startYear: 1973 },
  { name: 'Doctor Strange', publisher: 'Marvel', maxIssue: 85, startYear: 1968 },
  { name: 'Black Panther', publisher: 'Marvel', maxIssue: 65, startYear: 1977 },
  { name: 'Ms. Marvel', publisher: 'Marvel', maxIssue: 55, startYear: 1977 },
  { name: 'Power Man and Iron Fist', publisher: 'Marvel', maxIssue: 125, startYear: 1972 },
  { name: 'Nova', publisher: 'Marvel', maxIssue: 36, startYear: 1976 },
  { name: 'Guardians of the Galaxy', publisher: 'Marvel', maxIssue: 62, startYear: 1990 },
  { name: 'Eternals', publisher: 'Marvel', maxIssue: 20, startYear: 1976 },
  { name: 'Inhumans', publisher: 'Marvel', maxIssue: 12, startYear: 1975 },
  { name: 'She-Hulk', publisher: 'Marvel', maxIssue: 60, startYear: 1980 },
  { name: 'Conan the Barbarian', publisher: 'Marvel', maxIssue: 275, startYear: 1970 },
  { name: 'Star Wars', publisher: 'Marvel', maxIssue: 107, startYear: 1977 },
  { name: 'G.I. Joe', publisher: 'Marvel', maxIssue: 155, startYear: 1982 },
  { name: 'Micronauts', publisher: 'Marvel', maxIssue: 59, startYear: 1979 },
  { name: 'Alpha Flight', publisher: 'Marvel', maxIssue: 130, startYear: 1983 },
  { name: 'West Coast Avengers', publisher: 'Marvel', maxIssue: 102, startYear: 1984 },
  { name: 'X-Factor', publisher: 'Marvel', maxIssue: 150, startYear: 1986 },
  { name: 'X-Force', publisher: 'Marvel', maxIssue: 130, startYear: 1991 },
  { name: 'Excalibur', publisher: 'Marvel', maxIssue: 125, startYear: 1988 },
  { name: 'Cable', publisher: 'Marvel', maxIssue: 107, startYear: 1993 },
  { name: 'Thunderbolts', publisher: 'Marvel', maxIssue: 81, startYear: 1997 },
  { name: 'New Warriors', publisher: 'Marvel', maxIssue: 75, startYear: 1990 },
  { name: 'Namor', publisher: 'Marvel', maxIssue: 62, startYear: 1990 },
  { name: 'Blade', publisher: 'Marvel', maxIssue: 12, startYear: 1998 },
  { name: 'Morbius', publisher: 'Marvel', maxIssue: 32, startYear: 1992 },
  { name: 'Hawkeye', publisher: 'Marvel', maxIssue: 22, startYear: 2012 },
  { name: 'Runaways', publisher: 'Marvel', maxIssue: 38, startYear: 2003 },
  { name: 'Young Avengers', publisher: 'Marvel', maxIssue: 15, startYear: 2005 },
  { name: 'Ultimate Spider-Man', publisher: 'Marvel', maxIssue: 160, startYear: 2000 },
  { name: 'Ultimate X-Men', publisher: 'Marvel', maxIssue: 100, startYear: 2001 },
  { name: 'Ultimate Fantastic Four', publisher: 'Marvel', maxIssue: 60, startYear: 2004 },
  { name: 'Miles Morales Spider-Man', publisher: 'Marvel', maxIssue: 42, startYear: 2018 },
  { name: 'Amazing Fantasy', publisher: 'Marvel', maxIssue: 15, startYear: 1962 },
  { name: 'Tales of Suspense', publisher: 'Marvel', maxIssue: 99, startYear: 1959 },
  { name: 'Tales to Astonish', publisher: 'Marvel', maxIssue: 101, startYear: 1959 },
  { name: 'Journey Into Mystery', publisher: 'Marvel', maxIssue: 125, startYear: 1952 },
  { name: 'Strange Tales', publisher: 'Marvel', maxIssue: 168, startYear: 1951 },
  { name: 'Marvel Comics', publisher: 'Marvel', maxIssue: 92, startYear: 1939 },
  { name: 'Marvel Mystery Comics', publisher: 'Marvel', maxIssue: 92, startYear: 1939 },
  { name: 'Human Torch', publisher: 'Marvel', maxIssue: 38, startYear: 1940 },
  { name: 'Sub-Mariner Comics', publisher: 'Marvel', maxIssue: 42, startYear: 1941 },
  { name: 'Captain America Comics', publisher: 'Marvel', maxIssue: 78, startYear: 1941 },
  { name: 'Marvel Super Heroes Secret Wars', publisher: 'Marvel', maxIssue: 12, startYear: 1984 },
  { name: 'Infinity Gauntlet', publisher: 'Marvel', maxIssue: 6, startYear: 1991 },
  { name: 'Marvel Team-Up', publisher: 'Marvel', maxIssue: 150, startYear: 1972 },
  { name: 'Marvel Two-In-One', publisher: 'Marvel', maxIssue: 100, startYear: 1974 },
  { name: 'What If', publisher: 'Marvel', maxIssue: 114, startYear: 1977 },
  { name: 'Marvel Premiere', publisher: 'Marvel', maxIssue: 61, startYear: 1972 },
  { name: 'Marvel Spotlight', publisher: 'Marvel', maxIssue: 44, startYear: 1971 },
  { name: 'Tomb of Dracula', publisher: 'Marvel', maxIssue: 70, startYear: 1972 },
  { name: 'Werewolf by Night', publisher: 'Marvel', maxIssue: 43, startYear: 1972 },
  { name: 'Man-Thing', publisher: 'Marvel', maxIssue: 22, startYear: 1974 },
  { name: 'Master of Kung Fu', publisher: 'Marvel', maxIssue: 125, startYear: 1974 },

  // DC COMICS — Major Ongoing
  { name: 'Batman', publisher: 'DC Comics', maxIssue: 900, startYear: 1940 },
  { name: 'Detective Comics', publisher: 'DC Comics', maxIssue: 1090, startYear: 1937 },
  { name: 'Superman', publisher: 'DC Comics', maxIssue: 700, startYear: 1939 },
  { name: 'Action Comics', publisher: 'DC Comics', maxIssue: 1070, startYear: 1938 },
  { name: 'Wonder Woman', publisher: 'DC Comics', maxIssue: 350, startYear: 1942 },
  { name: 'Flash', publisher: 'DC Comics', maxIssue: 350, startYear: 1959 },
  { name: 'Green Lantern', publisher: 'DC Comics', maxIssue: 250, startYear: 1960 },
  { name: 'Justice League of America', publisher: 'DC Comics', maxIssue: 261, startYear: 1960 },
  { name: 'Justice League', publisher: 'DC Comics', maxIssue: 75, startYear: 2011 },
  { name: 'Aquaman', publisher: 'DC Comics', maxIssue: 75, startYear: 1962 },
  { name: 'Teen Titans', publisher: 'DC Comics', maxIssue: 53, startYear: 1966 },
  { name: 'New Teen Titans', publisher: 'DC Comics', maxIssue: 91, startYear: 1980 },
  { name: 'Nightwing', publisher: 'DC Comics', maxIssue: 153, startYear: 1996 },
  { name: 'Batgirl', publisher: 'DC Comics', maxIssue: 73, startYear: 2000 },
  { name: 'Robin', publisher: 'DC Comics', maxIssue: 183, startYear: 1993 },
  { name: 'Catwoman', publisher: 'DC Comics', maxIssue: 82, startYear: 1993 },
  { name: 'Harley Quinn', publisher: 'DC Comics', maxIssue: 75, startYear: 2000 },
  { name: 'Birds of Prey', publisher: 'DC Comics', maxIssue: 127, startYear: 1999 },
  { name: 'Suicide Squad', publisher: 'DC Comics', maxIssue: 67, startYear: 1987 },
  { name: 'Swamp Thing', publisher: 'DC Comics', maxIssue: 171, startYear: 1972 },
  { name: 'Sandman', publisher: 'DC Comics', maxIssue: 75, startYear: 1989 },
  { name: 'Hellblazer', publisher: 'DC Comics', maxIssue: 300, startYear: 1988 },
  { name: 'Doom Patrol', publisher: 'DC Comics', maxIssue: 87, startYear: 1987 },
  { name: 'Animal Man', publisher: 'DC Comics', maxIssue: 89, startYear: 1988 },
  { name: 'Preacher', publisher: 'DC Comics', maxIssue: 66, startYear: 1995 },
  { name: 'Transmetropolitan', publisher: 'DC Comics', maxIssue: 60, startYear: 1997 },
  { name: 'Y The Last Man', publisher: 'DC Comics', maxIssue: 60, startYear: 2002 },
  { name: 'Fables', publisher: 'DC Comics', maxIssue: 150, startYear: 2002 },
  { name: 'Lucifer', publisher: 'DC Comics', maxIssue: 75, startYear: 2000 },
  { name: 'Watchmen', publisher: 'DC Comics', maxIssue: 12, startYear: 1986 },
  { name: 'Crisis on Infinite Earths', publisher: 'DC Comics', maxIssue: 12, startYear: 1985 },
  { name: 'Dark Knight Returns', publisher: 'DC Comics', maxIssue: 4, startYear: 1986 },
  { name: 'Batman The Killing Joke', publisher: 'DC Comics', maxIssue: 1, startYear: 1988 },
  { name: 'Green Arrow', publisher: 'DC Comics', maxIssue: 137, startYear: 1988 },
  { name: 'Hawkman', publisher: 'DC Comics', maxIssue: 66, startYear: 1964 },
  { name: 'Shazam', publisher: 'DC Comics', maxIssue: 35, startYear: 1973 },
  { name: 'Firestorm', publisher: 'DC Comics', maxIssue: 100, startYear: 1978 },
  { name: 'Blue Beetle', publisher: 'DC Comics', maxIssue: 36, startYear: 2006 },
  { name: 'Booster Gold', publisher: 'DC Comics', maxIssue: 47, startYear: 2007 },
  { name: 'Jonah Hex', publisher: 'DC Comics', maxIssue: 92, startYear: 1977 },
  { name: 'Warlord', publisher: 'DC Comics', maxIssue: 133, startYear: 1976 },
  { name: 'Sgt. Rock', publisher: 'DC Comics', maxIssue: 422, startYear: 1977 },
  { name: 'G.I. Combat', publisher: 'DC Comics', maxIssue: 288, startYear: 1952 },
  { name: 'House of Mystery', publisher: 'DC Comics', maxIssue: 321, startYear: 1951 },
  { name: 'House of Secrets', publisher: 'DC Comics', maxIssue: 154, startYear: 1956 },
  { name: 'Brave and the Bold', publisher: 'DC Comics', maxIssue: 200, startYear: 1955 },
  { name: 'Showcase', publisher: 'DC Comics', maxIssue: 104, startYear: 1956 },
  { name: 'Adventure Comics', publisher: 'DC Comics', maxIssue: 503, startYear: 1938 },
  { name: 'All Star Comics', publisher: 'DC Comics', maxIssue: 74, startYear: 1940 },
  { name: 'Sensation Comics', publisher: 'DC Comics', maxIssue: 116, startYear: 1942 },
  { name: 'More Fun Comics', publisher: 'DC Comics', maxIssue: 127, startYear: 1936 },
  { name: 'World Finest Comics', publisher: 'DC Comics', maxIssue: 323, startYear: 1941 },
  { name: 'Superboy', publisher: 'DC Comics', maxIssue: 258, startYear: 1949 },
  { name: 'Supergirl', publisher: 'DC Comics', maxIssue: 80, startYear: 1972 },
  { name: 'Legion of Super-Heroes', publisher: 'DC Comics', maxIssue: 63, startYear: 1980 },
  { name: 'Batman Adventures', publisher: 'DC Comics', maxIssue: 36, startYear: 1992 },
  { name: 'Superman Adventures', publisher: 'DC Comics', maxIssue: 66, startYear: 1996 },

  // IMAGE COMICS
  { name: 'Spawn', publisher: 'Image Comics', maxIssue: 360, startYear: 1992 },
  { name: 'Walking Dead', publisher: 'Image Comics', maxIssue: 193, startYear: 2003 },
  { name: 'Invincible', publisher: 'Image Comics', maxIssue: 144, startYear: 2003 },
  { name: 'Saga', publisher: 'Image Comics', maxIssue: 66, startYear: 2012 },
  { name: 'Savage Dragon', publisher: 'Image Comics', maxIssue: 270, startYear: 1993 },
  { name: 'Witchblade', publisher: 'Image Comics', maxIssue: 185, startYear: 1995 },
  { name: 'Darkness', publisher: 'Image Comics', maxIssue: 115, startYear: 1996 },
  { name: 'Youngblood', publisher: 'Image Comics', maxIssue: 80, startYear: 1992 },
  { name: 'WildC.A.T.s', publisher: 'Image Comics', maxIssue: 50, startYear: 1992 },
  { name: 'Cyberforce', publisher: 'Image Comics', maxIssue: 35, startYear: 1992 },
  { name: 'Stormwatch', publisher: 'Image Comics', maxIssue: 50, startYear: 1993 },
  { name: 'Gen 13', publisher: 'Image Comics', maxIssue: 77, startYear: 1995 },
  { name: 'Chew', publisher: 'Image Comics', maxIssue: 60, startYear: 2009 },
  { name: 'East of West', publisher: 'Image Comics', maxIssue: 45, startYear: 2013 },
  { name: 'Deadly Class', publisher: 'Image Comics', maxIssue: 56, startYear: 2014 },
  { name: 'Paper Girls', publisher: 'Image Comics', maxIssue: 30, startYear: 2015 },
  { name: 'Descender', publisher: 'Image Comics', maxIssue: 32, startYear: 2015 },
  { name: 'Monstress', publisher: 'Image Comics', maxIssue: 50, startYear: 2015 },
  { name: 'Ice Cream Man', publisher: 'Image Comics', maxIssue: 40, startYear: 2018 },
  { name: 'Something is Killing the Children', publisher: 'Image Comics', maxIssue: 40, startYear: 2019 },

  // DARK HORSE
  { name: 'Hellboy', publisher: 'Dark Horse', maxIssue: 55, startYear: 1994 },
  { name: 'Sin City', publisher: 'Dark Horse', maxIssue: 13, startYear: 1991 },
  { name: 'The Mask', publisher: 'Dark Horse', maxIssue: 20, startYear: 1991 },
  { name: 'Aliens', publisher: 'Dark Horse', maxIssue: 30, startYear: 1988 },
  { name: 'Predator', publisher: 'Dark Horse', maxIssue: 20, startYear: 1989 },
  { name: 'Buffy the Vampire Slayer', publisher: 'Dark Horse', maxIssue: 75, startYear: 1998 },
  { name: 'Usagi Yojimbo', publisher: 'Dark Horse', maxIssue: 200, startYear: 1987 },
  { name: 'Concrete', publisher: 'Dark Horse', maxIssue: 10, startYear: 1987 },
  { name: 'Groo the Wanderer', publisher: 'Dark Horse', maxIssue: 120, startYear: 1982 },

  // IDW
  { name: 'Transformers', publisher: 'IDW', maxIssue: 100, startYear: 2005 },
  { name: 'Teenage Mutant Ninja Turtles', publisher: 'IDW', maxIssue: 150, startYear: 2011 },
  { name: 'Sonic the Hedgehog', publisher: 'IDW', maxIssue: 70, startYear: 2018 },
  { name: 'Star Trek', publisher: 'IDW', maxIssue: 60, startYear: 2007 },
  { name: 'Locke and Key', publisher: 'IDW', maxIssue: 37, startYear: 2008 },
  { name: '30 Days of Night', publisher: 'IDW', maxIssue: 6, startYear: 2002 },

  // VALIANT
  { name: 'X-O Manowar', publisher: 'Valiant', maxIssue: 68, startYear: 1992 },
  { name: 'Harbinger', publisher: 'Valiant', maxIssue: 41, startYear: 1992 },
  { name: 'Bloodshot', publisher: 'Valiant', maxIssue: 51, startYear: 1993 },
  { name: 'Shadowman', publisher: 'Valiant', maxIssue: 43, startYear: 1992 },
  { name: 'Archer and Armstrong', publisher: 'Valiant', maxIssue: 26, startYear: 1992 },
  { name: 'Rai', publisher: 'Valiant', maxIssue: 33, startYear: 1992 },
  { name: 'Ninjak', publisher: 'Valiant', maxIssue: 26, startYear: 1994 },

  // ARCHIE
  { name: 'Archie', publisher: 'Archie', maxIssue: 666, startYear: 1942 },
  { name: 'Betty and Veronica', publisher: 'Archie', maxIssue: 278, startYear: 1950 },
  { name: 'Jughead', publisher: 'Archie', maxIssue: 352, startYear: 1949 },
  { name: 'Pep Comics', publisher: 'Archie', maxIssue: 411, startYear: 1940 },
  { name: 'Sabrina the Teenage Witch', publisher: 'Archie', maxIssue: 77, startYear: 1971 },
  { name: 'Josie and the Pussycats', publisher: 'Archie', maxIssue: 106, startYear: 1963 },

  // EC COMICS
  { name: 'Tales from the Crypt', publisher: 'EC Comics', maxIssue: 46, startYear: 1950 },
  { name: 'Vault of Horror', publisher: 'EC Comics', maxIssue: 40, startYear: 1950 },
  { name: 'Haunt of Fear', publisher: 'EC Comics', maxIssue: 28, startYear: 1950 },
  { name: 'Weird Science', publisher: 'EC Comics', maxIssue: 22, startYear: 1950 },
  { name: 'Weird Fantasy', publisher: 'EC Comics', maxIssue: 22, startYear: 1950 },
  { name: 'Crime SuspenStories', publisher: 'EC Comics', maxIssue: 27, startYear: 1950 },
  { name: 'Shock SuspenStories', publisher: 'EC Comics', maxIssue: 18, startYear: 1952 },
  { name: 'Frontline Combat', publisher: 'EC Comics', maxIssue: 15, startYear: 1951 },
  { name: 'Two-Fisted Tales', publisher: 'EC Comics', maxIssue: 41, startYear: 1950 },
  { name: 'MAD', publisher: 'EC Comics', maxIssue: 550, startYear: 1952 },

  // GOLD/SILVER AGE PUBLISHERS
  { name: 'Whiz Comics', publisher: 'Fawcett', maxIssue: 155, startYear: 1940 },
  { name: 'Captain Marvel Adventures', publisher: 'Fawcett', maxIssue: 150, startYear: 1941 },
  { name: 'Wow Comics', publisher: 'Fawcett', maxIssue: 69, startYear: 1940 },
  { name: 'Master Comics', publisher: 'Fawcett', maxIssue: 133, startYear: 1940 },
  { name: 'Planet Comics', publisher: 'Fiction House', maxIssue: 73, startYear: 1940 },
  { name: 'Jungle Comics', publisher: 'Fiction House', maxIssue: 163, startYear: 1940 },
  { name: 'Wings Comics', publisher: 'Fiction House', maxIssue: 124, startYear: 1940 },
  { name: 'Classics Illustrated', publisher: 'Gilberton', maxIssue: 169, startYear: 1941 },

  // DELL/GOLD KEY
  { name: 'Four Color', publisher: 'Dell', maxIssue: 1354, startYear: 1939 },
  { name: 'Walt Disney Comics and Stories', publisher: 'Dell', maxIssue: 510, startYear: 1940 },
  { name: 'Uncle Scrooge', publisher: 'Dell', maxIssue: 210, startYear: 1952 },
  { name: 'Donald Duck', publisher: 'Dell', maxIssue: 180, startYear: 1952 },
  { name: 'Lone Ranger', publisher: 'Dell', maxIssue: 145, startYear: 1948 },
  { name: 'Tarzan', publisher: 'Dell', maxIssue: 206, startYear: 1948 },

  // HARVEY
  { name: 'Richie Rich', publisher: 'Harvey', maxIssue: 254, startYear: 1960 },
  { name: 'Casper the Friendly Ghost', publisher: 'Harvey', maxIssue: 260, startYear: 1949 },
  { name: 'Hot Stuff', publisher: 'Harvey', maxIssue: 164, startYear: 1957 },
  { name: 'Little Lulu', publisher: 'Harvey', maxIssue: 268, startYear: 1948 },
  { name: 'Wendy the Good Little Witch', publisher: 'Harvey', maxIssue: 97, startYear: 1960 },

  // CHARLTON
  { name: 'Charlton Premiere', publisher: 'Charlton', maxIssue: 19, startYear: 1967 },
  { name: 'Blue Beetle', publisher: 'Charlton', maxIssue: 54, startYear: 1964 },
  { name: 'Captain Atom', publisher: 'Charlton', maxIssue: 89, startYear: 1965 },
  { name: 'The Question', publisher: 'Charlton', maxIssue: 36, startYear: 1967 },
  { name: 'E-Man', publisher: 'Charlton', maxIssue: 10, startYear: 1973 },

  // BOOM! STUDIOS
  { name: 'Power Rangers', publisher: 'BOOM! Studios', maxIssue: 55, startYear: 2016 },
  { name: 'Lumberjanes', publisher: 'BOOM! Studios', maxIssue: 75, startYear: 2014 },
  { name: 'Once and Future', publisher: 'BOOM! Studios', maxIssue: 30, startYear: 2019 },

  // DYNAMITE
  { name: 'Vampirella', publisher: 'Dynamite', maxIssue: 50, startYear: 2010 },
  { name: 'Red Sonja', publisher: 'Dynamite', maxIssue: 80, startYear: 2005 },
  { name: 'The Boys', publisher: 'Dynamite', maxIssue: 72, startYear: 2006 },

  // MIRAGE
  { name: 'Teenage Mutant Ninja Turtles', publisher: 'Mirage', maxIssue: 62, startYear: 1984 },

  // INDEPENDENT / OTHER
  { name: 'Bone', publisher: 'Cartoon Books', maxIssue: 55, startYear: 1991 },
  { name: 'Cerebus', publisher: 'Aardvark-Vanaheim', maxIssue: 300, startYear: 1977 },
  { name: 'Elfquest', publisher: 'WaRP Graphics', maxIssue: 32, startYear: 1978 },
  { name: 'Love and Rockets', publisher: 'Fantagraphics', maxIssue: 50, startYear: 1982 },
  { name: 'Strangers in Paradise', publisher: 'Abstract Studio', maxIssue: 90, startYear: 1993 },
  { name: 'Shi', publisher: 'Crusade', maxIssue: 14, startYear: 1994 },
  { name: 'Lady Death', publisher: 'Chaos! Comics', maxIssue: 16, startYear: 1994 },
  { name: 'Evil Ernie', publisher: 'Chaos! Comics', maxIssue: 18, startYear: 1991 },
  { name: 'Purgatori', publisher: 'Chaos! Comics', maxIssue: 7, startYear: 1998 },
  { name: 'Vampirella', publisher: 'Warren', maxIssue: 112, startYear: 1969 },
  { name: 'Creepy', publisher: 'Warren', maxIssue: 146, startYear: 1964 },
  { name: 'Eerie', publisher: 'Warren', maxIssue: 139, startYear: 1965 },

  // MANGA — JAPANESE (English editions with PriceCharting data)
  { name: 'Dragon Ball', publisher: 'Viz Media', maxIssue: 42, startYear: 1984 },
  { name: 'Dragon Ball Z', publisher: 'Viz Media', maxIssue: 26, startYear: 1989 },
  { name: 'Naruto', publisher: 'Viz Media', maxIssue: 72, startYear: 1999 },
  { name: 'One Piece', publisher: 'Viz Media', maxIssue: 105, startYear: 1997 },
  { name: 'Bleach', publisher: 'Viz Media', maxIssue: 74, startYear: 2001 },
  { name: 'My Hero Academia', publisher: 'Viz Media', maxIssue: 38, startYear: 2014 },
  { name: 'Demon Slayer', publisher: 'Viz Media', maxIssue: 23, startYear: 2016 },
  { name: 'Jujutsu Kaisen', publisher: 'Viz Media', maxIssue: 25, startYear: 2018 },
  { name: 'Death Note', publisher: 'Viz Media', maxIssue: 12, startYear: 2003 },
  { name: 'Attack on Titan', publisher: 'Kodansha', maxIssue: 34, startYear: 2009 },
  { name: 'Sailor Moon', publisher: 'Kodansha', maxIssue: 12, startYear: 1991 },
  { name: 'Fullmetal Alchemist', publisher: 'Viz Media', maxIssue: 27, startYear: 2001 },
  { name: 'Berserk', publisher: 'Dark Horse', maxIssue: 41, startYear: 1989 },
  { name: 'Akira', publisher: 'Dark Horse', maxIssue: 38, startYear: 1988 },
  { name: 'Ghost in the Shell', publisher: 'Dark Horse', maxIssue: 8, startYear: 1989 },
  { name: 'Lone Wolf and Cub', publisher: 'Dark Horse', maxIssue: 28, startYear: 1970 },
  { name: 'Vagabond', publisher: 'Viz Media', maxIssue: 37, startYear: 1998 },
  { name: 'Neon Genesis Evangelion', publisher: 'Viz Media', maxIssue: 14, startYear: 1994 },
  { name: 'Cowboy Bebop', publisher: 'Tokyopop', maxIssue: 3, startYear: 1998 },
  { name: 'InuYasha', publisher: 'Viz Media', maxIssue: 56, startYear: 1996 },
  { name: 'Yu-Gi-Oh', publisher: 'Viz Media', maxIssue: 38, startYear: 1996 },
  { name: 'Pokemon Adventures', publisher: 'Viz Media', maxIssue: 55, startYear: 1997 },
  { name: 'Ranma 1/2', publisher: 'Viz Media', maxIssue: 38, startYear: 1987 },
  { name: 'Fist of the North Star', publisher: 'Viz Media', maxIssue: 27, startYear: 1983 },
  { name: 'JoJo Bizarre Adventure', publisher: 'Viz Media', maxIssue: 130, startYear: 1987 },
  { name: 'Chainsaw Man', publisher: 'Viz Media', maxIssue: 16, startYear: 2018 },
  { name: 'Spy x Family', publisher: 'Viz Media', maxIssue: 12, startYear: 2019 },
  { name: 'One Punch Man', publisher: 'Viz Media', maxIssue: 28, startYear: 2012 },
  { name: 'Tokyo Ghoul', publisher: 'Viz Media', maxIssue: 14, startYear: 2011 },
  { name: 'Hunter x Hunter', publisher: 'Viz Media', maxIssue: 37, startYear: 1998 },
  { name: 'Vinland Saga', publisher: 'Kodansha', maxIssue: 27, startYear: 2005 },
  { name: 'Slam Dunk', publisher: 'Viz Media', maxIssue: 31, startYear: 1990 },
  { name: 'Claymore', publisher: 'Viz Media', maxIssue: 27, startYear: 2001 },
  { name: 'Battle Angel Alita', publisher: 'Viz Media', maxIssue: 9, startYear: 1990 },
  { name: 'Nausicaa', publisher: 'Viz Media', maxIssue: 7, startYear: 1982 },

  // FRENCH BANDE DESSINÉE (BD)
  { name: 'Tintin', publisher: 'Casterman', maxIssue: 24, startYear: 1929 },
  { name: 'Asterix', publisher: 'Dargaud', maxIssue: 40, startYear: 1959 },
  { name: 'Lucky Luke', publisher: 'Dargaud', maxIssue: 80, startYear: 1946 },
  { name: 'Spirou et Fantasio', publisher: 'Dupuis', maxIssue: 56, startYear: 1938 },
  { name: 'Gaston Lagaffe', publisher: 'Dupuis', maxIssue: 22, startYear: 1957 },
  { name: 'Blake et Mortimer', publisher: 'Dargaud', maxIssue: 28, startYear: 1946 },
  { name: 'Valerian and Laureline', publisher: 'Dargaud', maxIssue: 23, startYear: 1967 },
  { name: 'Thorgal', publisher: 'Le Lombard', maxIssue: 40, startYear: 1977 },
  { name: 'XIII', publisher: 'Dargaud', maxIssue: 27, startYear: 1984 },
  { name: 'Largo Winch', publisher: 'Dupuis', maxIssue: 22, startYear: 1990 },
  { name: 'Blacksad', publisher: 'Dargaud', maxIssue: 7, startYear: 2000 },
  { name: 'The Incal', publisher: 'Humanoids', maxIssue: 6, startYear: 1980 },
  { name: 'Metabarons', publisher: 'Humanoids', maxIssue: 17, startYear: 1992 },
  { name: 'Blueberry', publisher: 'Dargaud', maxIssue: 28, startYear: 1963 },
  { name: 'Corto Maltese', publisher: 'Casterman', maxIssue: 15, startYear: 1967 },
  { name: 'Smurfs', publisher: 'Dupuis', maxIssue: 38, startYear: 1958 },
  { name: 'Iznogoud', publisher: 'Dargaud', maxIssue: 30, startYear: 1962 },
  { name: 'Lanfeust of Troy', publisher: 'Soleil', maxIssue: 8, startYear: 1994 },

  // ITALIAN FUMETTI
  { name: 'Dylan Dog', publisher: 'Sergio Bonelli', maxIssue: 450, startYear: 1986 },
  { name: 'Tex Willer', publisher: 'Sergio Bonelli', maxIssue: 750, startYear: 1948 },
  { name: 'Zagor', publisher: 'Sergio Bonelli', maxIssue: 680, startYear: 1961 },
  { name: 'Nathan Never', publisher: 'Sergio Bonelli', maxIssue: 380, startYear: 1991 },
  { name: 'Martin Mystere', publisher: 'Sergio Bonelli', maxIssue: 380, startYear: 1982 },
  { name: 'Diabolik', publisher: 'Astorina', maxIssue: 900, startYear: 1962 },
  { name: 'Corto Maltese', publisher: 'Lizard Edizioni', maxIssue: 15, startYear: 1967 },
  { name: 'Dampyr', publisher: 'Sergio Bonelli', maxIssue: 270, startYear: 2000 },
  { name: 'Julia', publisher: 'Sergio Bonelli', maxIssue: 280, startYear: 1998 },

  // BRAZILIAN COMICS
  { name: 'Turma da Monica', publisher: 'Panini Brasil', maxIssue: 500, startYear: 1970 },
  { name: 'Monica Teen', publisher: 'Panini Brasil', maxIssue: 60, startYear: 2008 },
  { name: 'Holy Avenger', publisher: 'JBC', maxIssue: 42, startYear: 1999 },
  { name: 'Luluzinha', publisher: 'Editora Abril', maxIssue: 200, startYear: 1973 },
  { name: 'O Pato Donald', publisher: 'Editora Abril', maxIssue: 2500, startYear: 1950 },

  // BRITISH COMICS
  { name: '2000 AD', publisher: '2000 AD', maxIssue: 2400, startYear: 1977 },
  { name: 'Judge Dredd', publisher: '2000 AD', maxIssue: 400, startYear: 1977 },
  { name: 'Judge Dredd Megazine', publisher: 'Rebellion', maxIssue: 450, startYear: 1990 },
  { name: 'Eagle', publisher: 'Hulton Press', maxIssue: 500, startYear: 1950 },
  { name: 'Dan Dare', publisher: 'Hulton Press', maxIssue: 100, startYear: 1950 },
  { name: 'Beano', publisher: 'DC Thomson', maxIssue: 4200, startYear: 1938 },
  { name: 'Dandy', publisher: 'DC Thomson', maxIssue: 3610, startYear: 1937 },
  { name: 'Warrior', publisher: 'Quality Communications', maxIssue: 26, startYear: 1982 },
  { name: 'Commando', publisher: 'DC Thomson', maxIssue: 5700, startYear: 1961 },
  { name: 'Viz', publisher: 'Dennis Publishing', maxIssue: 310, startYear: 1979 },
  { name: 'V for Vendetta', publisher: 'Quality Communications', maxIssue: 10, startYear: 1982 },
  { name: 'Charley War', publisher: 'Titan Comics', maxIssue: 10, startYear: 1979 },
  { name: 'Dredd vs Death', publisher: 'Rebellion', maxIssue: 10, startYear: 2003 },
  { name: 'Slaine', publisher: '2000 AD', maxIssue: 30, startYear: 1983 },
  { name: 'Strontium Dog', publisher: '2000 AD', maxIssue: 50, startYear: 1978 },
  { name: 'Rogue Trooper', publisher: '2000 AD', maxIssue: 50, startYear: 1981 },
  { name: 'Nemesis the Warlock', publisher: '2000 AD', maxIssue: 20, startYear: 1980 },
  { name: 'ABC Warriors', publisher: '2000 AD', maxIssue: 20, startYear: 1979 },

  // ARGENTINE COMICS
  { name: 'Mafalda', publisher: 'Ediciones de la Flor', maxIssue: 10, startYear: 1964 },
  { name: 'El Eternauta', publisher: 'Editorial Frontera', maxIssue: 5, startYear: 1957 },
  { name: 'Nippur de Lagash', publisher: 'Editorial Columba', maxIssue: 300, startYear: 1967 },
  { name: 'Mort Cinder', publisher: 'Editorial Columba', maxIssue: 8, startYear: 1962 },

  // MEXICAN COMICS
  { name: 'Kaliman', publisher: 'Editora Cinco', maxIssue: 1350, startYear: 1965 },
  { name: 'Memin Pinguin', publisher: 'Editorial Argumentos', maxIssue: 450, startYear: 1943 },
  { name: 'El Libro Vaquero', publisher: 'Novedades Editores', maxIssue: 2000, startYear: 1978 },
  { name: 'Chanoc', publisher: 'Publicaciones Herrerias', maxIssue: 1100, startYear: 1959 },

  // CANADIAN COMICS (WWII ERA + MODERN)
  { name: 'Nelvana of the Northern Lights', publisher: 'Hillborough Studio', maxIssue: 30, startYear: 1941 },
  { name: 'Johnny Canuck', publisher: 'Dingle', maxIssue: 20, startYear: 1941 },
  { name: 'Captain Canuck', publisher: 'Comely Comix', maxIssue: 15, startYear: 1975 },
  { name: 'Flaming Carrot', publisher: 'Aardvark-Vanaheim', maxIssue: 31, startYear: 1984 },
  { name: 'Scott Pilgrim', publisher: 'Oni Press', maxIssue: 6, startYear: 2004 },

  // SPANISH COMICS
  { name: 'Mortadelo y Filemon', publisher: 'Editorial Bruguera', maxIssue: 200, startYear: 1958 },
  { name: 'Capitan Trueno', publisher: 'Editorial Bruguera', maxIssue: 618, startYear: 1956 },
  { name: 'Zipi y Zape', publisher: 'Editorial Bruguera', maxIssue: 200, startYear: 1948 },
  { name: 'Superlópez', publisher: 'Editorial Bruguera', maxIssue: 50, startYear: 1973 },

  // PHILIPPINE COMICS
  { name: 'Darna', publisher: 'Pilipino Komiks', maxIssue: 50, startYear: 1950 },
  { name: 'Captain Barbell', publisher: 'Pilipino Komiks', maxIssue: 40, startYear: 1963 },

  // SOUTH KOREAN MANHWA
  { name: 'Solo Leveling', publisher: 'Yen Press', maxIssue: 8, startYear: 2018 },
  { name: 'Tower of God', publisher: 'Webtoon', maxIssue: 10, startYear: 2010 },
  { name: 'Noblesse', publisher: 'Webtoon', maxIssue: 10, startYear: 2007 },
  { name: 'The Breaker', publisher: 'Yen Press', maxIssue: 10, startYear: 2007 },

  // CHINESE MANHUA
  { name: 'Journey to the West', publisher: 'Various', maxIssue: 20, startYear: 1960 },
  { name: 'Chinese Hero', publisher: 'Various', maxIssue: 15, startYear: 1980 },
  { name: 'Feng Shen Ji', publisher: 'Various', maxIssue: 38, startYear: 2009 },

  // INDIAN COMICS
  { name: 'Amar Chitra Katha', publisher: 'India Book House', maxIssue: 440, startYear: 1967 },
  { name: 'Chacha Chaudhary', publisher: 'Diamond Comics', maxIssue: 200, startYear: 1969 },
  { name: 'Nagraj', publisher: 'Raj Comics', maxIssue: 400, startYear: 1986 },
  { name: 'Super Commando Dhruv', publisher: 'Raj Comics', maxIssue: 300, startYear: 1987 },
  { name: 'Parmanu', publisher: 'Raj Comics', maxIssue: 200, startYear: 1990 },

  // ADDITIONAL US PUBLISHERS — CROSSGEN, MALIBU, ACCLAIM, FIRST COMICS, COMICO, PACIFIC, ECLIPSE
  { name: 'Meridian', publisher: 'CrossGen', maxIssue: 44, startYear: 2000 },
  { name: 'Sigil', publisher: 'CrossGen', maxIssue: 42, startYear: 2000 },
  { name: 'Scion', publisher: 'CrossGen', maxIssue: 43, startYear: 2000 },
  { name: 'Sojourn', publisher: 'CrossGen', maxIssue: 35, startYear: 2001 },
  { name: 'Ultraforce', publisher: 'Malibu', maxIssue: 16, startYear: 1994 },
  { name: 'Prime', publisher: 'Malibu', maxIssue: 26, startYear: 1993 },
  { name: 'Ultraverse Mantra', publisher: 'Malibu', maxIssue: 24, startYear: 1993 },
  { name: 'Turok Dinosaur Hunter', publisher: 'Acclaim', maxIssue: 47, startYear: 1993 },
  { name: 'Magnus Robot Fighter', publisher: 'Valiant', maxIssue: 64, startYear: 1991 },
  { name: 'Solar Man of the Atom', publisher: 'Valiant', maxIssue: 60, startYear: 1991 },
  { name: 'Grimjack', publisher: 'First Comics', maxIssue: 81, startYear: 1984 },
  { name: 'Nexus', publisher: 'First Comics', maxIssue: 80, startYear: 1981 },
  { name: 'Badger', publisher: 'First Comics', maxIssue: 70, startYear: 1983 },
  { name: 'American Flagg', publisher: 'First Comics', maxIssue: 50, startYear: 1983 },
  { name: 'Grendel', publisher: 'Comico', maxIssue: 40, startYear: 1983 },
  { name: 'Elementals', publisher: 'Comico', maxIssue: 30, startYear: 1984 },
  { name: 'Robotech', publisher: 'Comico', maxIssue: 36, startYear: 1985 },
  { name: 'DNAgents', publisher: 'Eclipse', maxIssue: 24, startYear: 1983 },
  { name: 'Scout', publisher: 'Eclipse', maxIssue: 24, startYear: 1985 },
  { name: 'Airboy', publisher: 'Eclipse', maxIssue: 50, startYear: 1986 },
  { name: 'Miracleman', publisher: 'Eclipse', maxIssue: 24, startYear: 1985 },
  { name: 'Grendel', publisher: 'Dark Horse', maxIssue: 50, startYear: 1993 },

  // AFTERSHOCK, AHOY, AWA, BLACK MASK, ABLAZE
  { name: 'Animosity', publisher: 'AfterShock', maxIssue: 28, startYear: 2016 },
  { name: 'Babyteeth', publisher: 'AfterShock', maxIssue: 20, startYear: 2017 },
  { name: 'Second Coming', publisher: 'AHOY Comics', maxIssue: 12, startYear: 2019 },
  { name: 'Wrong Earth', publisher: 'AHOY Comics', maxIssue: 12, startYear: 2018 },
  { name: 'Resistance', publisher: 'AWA', maxIssue: 6, startYear: 2020 },
  { name: 'We Live', publisher: 'AfterShock', maxIssue: 12, startYear: 2020 },
  { name: 'Clankillers', publisher: 'AfterShock', maxIssue: 6, startYear: 2018 },

  // TITAN COMICS
  { name: 'Doctor Who', publisher: 'Titan Comics', maxIssue: 100, startYear: 2014 },
  { name: 'Blade Runner 2019', publisher: 'Titan Comics', maxIssue: 12, startYear: 2019 },
  { name: 'Rivers of London', publisher: 'Titan Comics', maxIssue: 20, startYear: 2015 },
  { name: 'Tank Girl', publisher: 'Titan Comics', maxIssue: 50, startYear: 1988 },

  // ZENESCOPE
  { name: 'Grimm Fairy Tales', publisher: 'Zenescope', maxIssue: 150, startYear: 2005 },
  { name: 'Wonderland', publisher: 'Zenescope', maxIssue: 50, startYear: 2012 },
  { name: 'Van Helsing', publisher: 'Zenescope', maxIssue: 50, startYear: 2014 },

  // ONI PRESS
  { name: 'Invader Zim', publisher: 'Oni Press', maxIssue: 50, startYear: 2015 },
  { name: 'Rick and Morty', publisher: 'Oni Press', maxIssue: 60, startYear: 2015 },
  { name: 'Courtney Crumrin', publisher: 'Oni Press', maxIssue: 10, startYear: 2002 },

  // DARK HORSE — ADDITIONAL
  { name: 'Conan', publisher: 'Dark Horse', maxIssue: 50, startYear: 2004 },
  { name: 'Star Wars Dark Horse', publisher: 'Dark Horse', maxIssue: 120, startYear: 1991 },
  { name: 'Mass Effect', publisher: 'Dark Horse', maxIssue: 18, startYear: 2010 },
  { name: 'Umbrella Academy', publisher: 'Dark Horse', maxIssue: 18, startYear: 2007 },
  { name: 'Black Hammer', publisher: 'Dark Horse', maxIssue: 13, startYear: 2016 },
  { name: 'Abe Sapien', publisher: 'Dark Horse', maxIssue: 37, startYear: 2008 },
  { name: 'BPRD', publisher: 'Dark Horse', maxIssue: 150, startYear: 2002 },
  { name: 'Empowered', publisher: 'Dark Horse', maxIssue: 12, startYear: 2007 },

  // ADDITIONAL MARVEL — TIMELY/ATLAS ERA
  { name: 'Young Allies', publisher: 'Marvel', maxIssue: 20, startYear: 1941 },
  { name: 'All Winners Comics', publisher: 'Marvel', maxIssue: 21, startYear: 1941 },
  { name: 'USA Comics', publisher: 'Marvel', maxIssue: 17, startYear: 1941 },
  { name: 'Mystic Comics', publisher: 'Marvel', maxIssue: 10, startYear: 1940 },
  { name: 'Daring Comics', publisher: 'Marvel', maxIssue: 12, startYear: 1940 },
  { name: 'Venus', publisher: 'Marvel', maxIssue: 19, startYear: 1948 },
  { name: 'Marvel Boy', publisher: 'Marvel', maxIssue: 2, startYear: 1950 },
  { name: 'Black Knight', publisher: 'Marvel', maxIssue: 5, startYear: 1955 },
  { name: 'Yellow Claw', publisher: 'Marvel', maxIssue: 4, startYear: 1956 },

  // ADDITIONAL DC — GOLDEN/SILVER AGE
  { name: 'Star Spangled Comics', publisher: 'DC Comics', maxIssue: 130, startYear: 1941 },
  { name: 'All-American Comics', publisher: 'DC Comics', maxIssue: 102, startYear: 1939 },
  { name: 'Green Lantern', publisher: 'DC Comics', maxIssue: 38, startYear: 1941, aliases: ['Green Lantern Golden Age'] },
  { name: 'Flash Comics', publisher: 'DC Comics', maxIssue: 104, startYear: 1940 },
  { name: 'Comic Cavalcade', publisher: 'DC Comics', maxIssue: 63, startYear: 1942 },
  { name: 'Leading Comics', publisher: 'DC Comics', maxIssue: 41, startYear: 1941 },
  { name: 'Star Spangled War Stories', publisher: 'DC Comics', maxIssue: 204, startYear: 1952 },
  { name: 'Our Army at War', publisher: 'DC Comics', maxIssue: 301, startYear: 1952 },
  { name: 'Mystery in Space', publisher: 'DC Comics', maxIssue: 117, startYear: 1951 },
  { name: 'Strange Adventures', publisher: 'DC Comics', maxIssue: 244, startYear: 1950 },
  { name: 'Blackhawk', publisher: 'DC Comics', maxIssue: 273, startYear: 1944 },
  { name: 'Tomahawk', publisher: 'DC Comics', maxIssue: 140, startYear: 1950 },
  { name: 'Sea Devils', publisher: 'DC Comics', maxIssue: 35, startYear: 1961 },
  { name: 'Metal Men', publisher: 'DC Comics', maxIssue: 56, startYear: 1963 },
  { name: 'Doom Patrol', publisher: 'DC Comics', maxIssue: 124, startYear: 1963, aliases: ['Doom Patrol Silver Age'] },
  { name: 'Atom', publisher: 'DC Comics', maxIssue: 38, startYear: 1962 },
  { name: 'Hawkman', publisher: 'DC Comics', maxIssue: 27, startYear: 1964, aliases: ['Hawkman Silver Age'] },

  // QUALITY COMICS (Golden Age)
  { name: 'Police Comics', publisher: 'Quality Comics', maxIssue: 127, startYear: 1941 },
  { name: 'Military Comics', publisher: 'Quality Comics', maxIssue: 43, startYear: 1941 },
  { name: 'Crack Comics', publisher: 'Quality Comics', maxIssue: 62, startYear: 1940 },
  { name: 'Blackhawk', publisher: 'Quality Comics', maxIssue: 107, startYear: 1944 },
  { name: 'Plastic Man', publisher: 'Quality Comics', maxIssue: 64, startYear: 1943 },
  { name: 'Hit Comics', publisher: 'Quality Comics', maxIssue: 65, startYear: 1940 },

  // FOX FEATURES
  { name: 'Blue Beetle', publisher: 'Fox Features', maxIssue: 60, startYear: 1939 },
  { name: 'Mystery Men Comics', publisher: 'Fox Features', maxIssue: 31, startYear: 1939 },
  { name: 'Fantastic Comics', publisher: 'Fox Features', maxIssue: 23, startYear: 1939 },
  { name: 'Wonderworld Comics', publisher: 'Fox Features', maxIssue: 33, startYear: 1939 },

  // LEVI GLEASON / CRIME
  { name: 'Crime Does Not Pay', publisher: 'Lev Gleason', maxIssue: 147, startYear: 1942 },
  { name: 'Daredevil Comics', publisher: 'Lev Gleason', maxIssue: 134, startYear: 1941 },
  { name: 'Silver Streak Comics', publisher: 'Lev Gleason', maxIssue: 24, startYear: 1939 },

  // MLJ / ARCHIE GOLDEN AGE
  { name: 'Zip Comics', publisher: 'MLJ', maxIssue: 47, startYear: 1940 },
  { name: 'Shield-Wizard Comics', publisher: 'MLJ', maxIssue: 13, startYear: 1940 },
  { name: 'Top-Notch Comics', publisher: 'MLJ', maxIssue: 45, startYear: 1939 },

  // ACG (American Comics Group)
  { name: 'Adventures into the Unknown', publisher: 'ACG', maxIssue: 174, startYear: 1948 },
  { name: 'Forbidden Worlds', publisher: 'ACG', maxIssue: 145, startYear: 1951 },
  { name: 'Unknown Worlds', publisher: 'ACG', maxIssue: 57, startYear: 1960 },

  // ATLAS/SEABOARD
  { name: 'Destructor', publisher: 'Atlas/Seaboard', maxIssue: 4, startYear: 1975 },
  { name: 'Ironjaw', publisher: 'Atlas/Seaboard', maxIssue: 4, startYear: 1975 },
  { name: 'Phoenix', publisher: 'Atlas/Seaboard', maxIssue: 4, startYear: 1975 },

  // TOWER COMICS
  { name: 'T.H.U.N.D.E.R. Agents', publisher: 'Tower Comics', maxIssue: 20, startYear: 1965 },

  // MODERN INDIE HITS
  { name: 'Department of Truth', publisher: 'Image Comics', maxIssue: 25, startYear: 2020 },
  { name: 'Nocterra', publisher: 'Image Comics', maxIssue: 15, startYear: 2021 },
  { name: 'Die', publisher: 'Image Comics', maxIssue: 20, startYear: 2018 },
  { name: 'Bitter Root', publisher: 'Image Comics', maxIssue: 15, startYear: 2018 },
  { name: 'Undiscovered Country', publisher: 'Image Comics', maxIssue: 25, startYear: 2019 },
  { name: 'Geiger', publisher: 'Image Comics', maxIssue: 6, startYear: 2021 },
  { name: 'Fire Power', publisher: 'Image Comics', maxIssue: 30, startYear: 2020 },
  { name: 'King Spawn', publisher: 'Image Comics', maxIssue: 35, startYear: 2021 },
  { name: 'Gunslinger Spawn', publisher: 'Image Comics', maxIssue: 30, startYear: 2021 },
  { name: 'Radiant Black', publisher: 'Image Comics', maxIssue: 30, startYear: 2021 },
  { name: 'Local Man', publisher: 'Image Comics', maxIssue: 12, startYear: 2023 },
];

const GRADE_MAP: [string, string][] = [
  ['loose-price', 'RAW'],
  ['cib-price', '9.2'],
  ['new-price', '9.4'],
  ['graded-price', '9.6'],
  ['manual-only-price', '9.8'],
  ['bgs-10-price', '10.0'],
];

const PRICE_FLOORS: Record<string, number> = {
  'RAW': 0.25, '9.2': 1.50, '9.4': 2.00, '9.6': 3.00, '9.8': 5.00, '10.0': 10.00,
};

let totalIssuesFound = 0;
let totalPricesAdded = 0;
let totalSearches = 0;
let totalMisses = 0;
let startTime = Date.now();
let currentSeries = '';
let currentIssue = 0;

async function ensureTables(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS series_crawl_progress (
      series_name TEXT PRIMARY KEY,
      publisher TEXT,
      last_issue_crawled INT DEFAULT 0,
      total_issues_found INT DEFAULT 0,
      total_prices_found INT DEFAULT 0,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
}

async function getProgress(seriesName: string): Promise<number> {
  const result = await pool.query(
    'SELECT last_issue_crawled FROM series_crawl_progress WHERE series_name = $1',
    [seriesName]
  );
  return result.rows.length > 0 ? result.rows[0].last_issue_crawled : 0;
}

async function saveProgress(seriesName: string, publisher: string, lastIssue: number, issuesFound: number, pricesFound: number): Promise<void> {
  await pool.query(`
    INSERT INTO series_crawl_progress (series_name, publisher, last_issue_crawled, total_issues_found, total_prices_found, updated_at)
    VALUES ($1, $2, $3, $4, $5, NOW())
    ON CONFLICT (series_name) DO UPDATE SET
      last_issue_crawled = GREATEST(series_crawl_progress.last_issue_crawled, $3),
      total_issues_found = series_crawl_progress.total_issues_found + $4,
      total_prices_found = series_crawl_progress.total_prices_found + $5,
      updated_at = NOW()
  `, [seriesName, publisher, lastIssue, issuesFound, pricesFound]);
}

async function searchPriceCharting(query: string): Promise<any[]> {
  const url = `https://www.pricecharting.com/api/products?t=${API_TOKEN}&q=${encodeURIComponent(query)}&type=comic-books`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(url, {
      headers: { 'User-Agent': 'PanelProfits-SeriesCrawl/1.0', Accept: 'application/json' },
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!response.ok) return [];
    const data = await response.json();
    return data.products || [];
  } catch {
    clearTimeout(timeout);
    return [];
  }
}

function extractPricing(product: any): { grade: string; price: number; salesVolume?: number }[] {
  const entries: { grade: string; price: number; salesVolume?: number }[] = [];
  for (const [key, grade] of GRADE_MAP) {
    const val = product[key];
    if (val && val > 0) {
      const price = val / 100;
      const floor = PRICE_FLOORS[grade] || 0.10;
      if (price >= floor) {
        entries.push({
          grade,
          price: Math.round(price * 100) / 100,
          salesVolume: product['sales-volume'] ? parseInt(product['sales-volume']) : undefined,
        });
      }
    }
  }
  return entries;
}

function matchesIssue(product: any, seriesName: string, issueNum: number): boolean {
  const productName = (product['product-name'] || '').toLowerCase();
  const consoleName = (product['console-name'] || '').toLowerCase();
  const combined = `${productName} ${consoleName}`;
  const seriesLower = seriesName.toLowerCase();

  const seriesWords = seriesLower.split(/\s+/).filter(w => w.length > 2);
  const matchedWords = seriesWords.filter(w => combined.includes(w));
  if (matchedWords.length < Math.ceil(seriesWords.length * 0.6)) return false;

  const issuePatterns = [
    new RegExp(`#${issueNum}\\b`),
    new RegExp(`\\b${issueNum}\\b`),
  ];

  for (const pat of issuePatterns) {
    if (pat.test(productName)) return true;
  }

  return false;
}

async function findOrCreateCover(
  title: string, issueNumber: string, publisher: string, year: number, product: any
): Promise<string | null> {
  const existing = await pool.query(
    `SELECT id FROM comic_cover_registry WHERE LOWER(title) = LOWER($1) AND issue_number = $2 LIMIT 1`,
    [title, issueNumber]
  );

  if (existing.rows.length > 0) {
    return existing.rows[0].id;
  }

  const productName = product['product-name'] || '';
  const consoleName = product['console-name'] || '';
  const sourceUrl = `https://www.pricecharting.com/game/${slugify(consoleName)}/${slugify(productName)}`;

  try {
    const result = await pool.query(
      `INSERT INTO comic_cover_registry (title, issue_number, publisher, year, source_id, source_urls, verified, storage_path)
       VALUES ($1, $2, $3, $4, 'pricecharting-crawler', ARRAY[$5], false, 'pending-crawl')
       ON CONFLICT DO NOTHING
       RETURNING id`,
      [title, issueNumber, publisher, year, sourceUrl]
    );

    if (result.rows.length > 0) {
      totalIssuesFound++;
      return result.rows[0].id;
    }
    return null;
  } catch {
    return null;
  }
}

async function persistPrices(coverId: string, prices: { grade: string; price: number; salesVolume?: number }[], variantType?: string | null): Promise<number> {
  if (!prices.length) return 0;

  const values: string[] = [];
  const params: any[] = [];
  let idx = 1;

  for (const p of prices) {
    values.push(`($${idx}, $${idx + 1}, $${idx + 2}, $${idx + 3}, $${idx + 4}, $${idx + 5})`);
    params.push(coverId, p.grade, p.price, 'pricecharting-series-crawl', p.salesVolume || null, variantType || null);
    idx += 6;
  }

  try {
    const result = await pool.query(
      `INSERT INTO cover_pricing (cover_id, grade, price, price_source, sales_volume, variant_type)
       VALUES ${values.join(', ')}
       ON CONFLICT DO NOTHING`,
      params
    );
    return result.rowCount || 0;
  } catch {
    let count = 0;
    for (const p of prices) {
      try {
        await pool.query(
          `INSERT INTO cover_pricing (cover_id, grade, price, price_source, sales_volume, variant_type)
           VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT DO NOTHING`,
          [coverId, p.grade, p.price, 'pricecharting-series-crawl', p.salesVolume || null, variantType || null]
        );
        count++;
      } catch {}
    }
    return count;
  }
}

async function crawlIssue(series: SeriesDef, issueNum: number): Promise<{ found: boolean; prices: number }> {
  const baseQueries = [
    `${series.name} #${issueNum}`,
    `${series.name} ${issueNum}`,
  ];

  const isKeyIssue = issueNum === 1 || issueNum % 100 === 0 || issueNum % 50 === 0 || issueNum <= 5;
  const isModern = series.startYear >= 1990;
  const isBronzeSilver = series.startYear >= 1956 && series.startYear < 1990;

  const variantQueries: string[] = [
    `${series.name} #${issueNum} variant`,
    `${series.name} #${issueNum} newsstand`,
    `${series.name} #${issueNum} exclusive`,
    `${series.name} #${issueNum} incentive`,
    `${series.name} #${issueNum} virgin`,
    `${series.name} #${issueNum} ratio`,
    `${series.name} #${issueNum} foil`,
    `${series.name} #${issueNum} sketch`,
    `${series.name} #${issueNum} convention`,
    `${series.name} #${issueNum} 2nd print`,
    `${series.name} #${issueNum} 3rd print`,
    `${series.name} #${issueNum} cover b`,
    `${series.name} #${issueNum} cover c`,
    `${series.name} #${issueNum} sdcc`,
    `${series.name} #${issueNum} nycc`,
    `${series.name} #${issueNum} 1:25`,
    `${series.name} #${issueNum} 1:50`,
    `${series.name} #${issueNum} 1:100`,
    `${series.name} #${issueNum} walmart`,
    `${series.name} #${issueNum} lenticular`,
    `${series.name} #${issueNum} homage`,
    `${series.name} #${issueNum} blank`,
    `${series.name} #${issueNum} trade dress`,
  ];

  if (isBronzeSilver) {
    variantQueries.push(
      `${series.name} #${issueNum} direct`,
      `${series.name} #${issueNum} canadian`,
      `${series.name} #${issueNum} uk price`,
      `${series.name} #${issueNum} price variant`,
    );
  }

  let totalFound = false;
  let totalInserted = 0;
  const seenProducts = new Set<string>();

  const processProducts = async (products: any[]) => {
    for (const product of products.slice(0, 8)) {
      if (!matchesIssue(product, series.name, issueNum)) continue;

      const productId = product['id'] || product['product-name'] || product['url'] || JSON.stringify(product).slice(0, 200);
      if (!productId || seenProducts.has(productId)) continue;
      seenProducts.add(productId);

      const productName = (product['product-name'] || '').toLowerCase();
      const isVariant = /variant|newsstand|direct|canadian|price variant|2nd print|second print|3rd print|4th print|5th print|6th print|reprint|cgc|cbcs|pgx|foil|hologram|sketch|virgin|ratio|incentive|ashcan|limited|chromium|glow|lenticular|acetate|die.?cut|embossed|metallic|convention|sdcc|nycc|c2e2|eccc|wondercon|exclusive|midtown|unknown comics|jsc|artgerm|campbell|store|walmart|target|gold|silver|platinum|hip hop|action figure|movie photo|photo cover|homage|1:\d+|trade dress|wraparound|gatefold|blank/i.test(productName);
      const variantLabel = isVariant ? extractVariantLabel(productName) : null;

      const estimatedYear = series.startYear + Math.floor(issueNum / 12);
      const coverId = await findOrCreateCover(
        series.name, String(issueNum), series.publisher,
        Math.min(estimatedYear, 2025), product
      );

      if (!coverId) continue;
      totalFound = true;

      const prices = extractPricing(product);
      if (prices.length > 0) {
        const inserted = await persistPrices(coverId, prices, variantLabel);
        totalPricesAdded += inserted;
        totalInserted += inserted;
      }
    }
  };

  for (const query of baseQueries) {
    totalSearches++;
    const products = await searchPriceCharting(query);
    await sleep(API_DELAY_MS);
    if (products.length > 0) await processProducts(products);
    if (totalFound) break;
  }

  if (totalFound) {
    for (const vq of variantQueries) {
      totalSearches++;
      const products = await searchPriceCharting(vq);
      await sleep(API_DELAY_MS);
      if (products.length > 0) await processProducts(products);
    }
  }

  if (!totalFound) totalMisses++;
  return { found: totalFound, prices: totalInserted };
}

function extractVariantLabel(name: string): string {
  const patterns: [RegExp, string][] = [
    [/sdcc/i, 'SDCC Exclusive'],
    [/nycc/i, 'NYCC Exclusive'],
    [/c2e2/i, 'C2E2 Exclusive'],
    [/eccc|emerald city/i, 'ECCC Exclusive'],
    [/wondercon/i, 'WonderCon Exclusive'],
    [/convention/i, 'Convention Exclusive'],
    [/1:(\d+)/i, 'Ratio Variant'],
    [/ratio/i, 'Ratio Variant'],
    [/incentive/i, 'Incentive Variant'],
    [/newsstand/i, 'Newsstand'],
    [/direct edition/i, 'Direct Edition'],
    [/canadian price/i, 'Canadian Price Variant'],
    [/uk price/i, 'UK Price Variant'],
    [/price variant/i, 'Price Variant'],
    [/virgin/i, 'Virgin Cover'],
    [/trade dress/i, 'Trade Dress'],
    [/foil/i, 'Foil Cover'],
    [/hologram/i, 'Hologram'],
    [/chromium/i, 'Chromium'],
    [/lenticular/i, 'Lenticular Cover'],
    [/acetate/i, 'Acetate Cover'],
    [/die.?cut/i, 'Die-Cut Cover'],
    [/embossed/i, 'Embossed Cover'],
    [/metallic/i, 'Metallic Cover'],
    [/glow/i, 'Glow in Dark'],
    [/gold\s*(cover|edition|foil)?/i, 'Gold Edition'],
    [/silver\s*(cover|edition|foil)?/i, 'Silver Edition'],
    [/platinum/i, 'Platinum Edition'],
    [/sketch/i, 'Sketch Cover'],
    [/blank/i, 'Blank Cover'],
    [/wraparound/i, 'Wraparound Cover'],
    [/gatefold/i, 'Gatefold Cover'],
    [/hip hop/i, 'Hip Hop Variant'],
    [/action figure/i, 'Action Figure Variant'],
    [/movie photo|photo cover/i, 'Photo Cover'],
    [/homage/i, 'Homage Cover'],
    [/midtown/i, 'Midtown Exclusive'],
    [/unknown comics/i, 'Unknown Comics Exclusive'],
    [/jsc|j\.?\s?scott\s?campbell/i, 'JSC Exclusive'],
    [/artgerm/i, 'Artgerm Variant'],
    [/walmart/i, 'Walmart Exclusive'],
    [/target/i, 'Target Exclusive'],
    [/store exclusive/i, 'Store Exclusive'],
    [/exclusive/i, 'Exclusive'],
    [/6th print/i, '6th Print'],
    [/5th print|fifth print/i, '5th Print'],
    [/4th print|fourth print/i, '4th Print'],
    [/3rd print|third print/i, '3rd Print'],
    [/2nd print|second print/i, '2nd Print'],
    [/reprint/i, 'Reprint'],
    [/variant cover/i, 'Variant Cover'],
    [/cgc/i, 'CGC Graded'],
    [/cbcs/i, 'CBCS Graded'],
    [/pgx/i, 'PGX Graded'],
    [/ashcan/i, 'Ashcan'],
    [/limited/i, 'Limited Edition'],
    [/variant/i, 'Variant'],
  ];
  for (const [pat, label] of patterns) {
    if (pat.test(name)) return label;
  }
  return 'Variant';
}

interface SeriesState {
  def: SeriesDef;
  nextIssue: number;
  consecutiveMisses: number;
  issuesFound: number;
  pricesFound: number;
  completed: boolean;
}

function getSeriesList(): SeriesDef[] {
  console.log(`[CRAWL] Using curated SERIES_LIST (${SERIES_LIST.length} series from ${new Set(SERIES_LIST.map(s => s.publisher)).size} publishers)`);
  return SERIES_LIST;
}

async function initAllSeriesState(): Promise<SeriesState[]> {
  const seriesDefs = getSeriesList();
  
  const progressResult = await pool.query('SELECT series_name, last_issue_crawled FROM series_crawl_progress');
  const progressMap = new Map<string, number>();
  for (const row of progressResult.rows) {
    progressMap.set(row.series_name, row.last_issue_crawled);
  }
  console.log(`[CRAWL] Loaded progress for ${progressMap.size} series from crawl_progress table`);
  
  const states: SeriesState[] = seriesDefs.map(def => {
    const lastCrawled = progressMap.get(def.name) || 0;
    const nextIssue = lastCrawled + 1;
    return {
      def,
      nextIssue,
      consecutiveMisses: 0,
      issuesFound: 0,
      pricesFound: 0,
      completed: nextIssue > def.maxIssue,
    };
  });
  return states;
}

async function crawlOneIssueFromSeries(state: SeriesState): Promise<void> {
  if (state.completed) return;

  const result = await crawlIssue(state.def, state.nextIssue);

  if (result.found) {
    state.issuesFound++;
    state.pricesFound += result.prices;
    state.consecutiveMisses = 0;
  } else {
    state.consecutiveMisses++;
  }

  if (state.nextIssue % 25 === 0 || state.issuesFound > 0) {
    await saveProgress(state.def.name, state.def.publisher, state.nextIssue, state.issuesFound, state.pricesFound);
    state.issuesFound = 0;
    state.pricesFound = 0;
  }

  if (state.consecutiveMisses >= 30) {
    state.nextIssue = Math.min(state.nextIssue + 15, state.def.maxIssue);
    state.consecutiveMisses = 0;
  }

  state.nextIssue++;
  if (state.nextIssue > state.def.maxIssue) {
    state.completed = true;
    console.log(`[CRAWL] COMPLETED: ${state.def.name} (${state.def.publisher}) — fully crawled`);
  }
}

function printStatus(states: SeriesState[], currentBatch: string[], touchedCount: number, rounds: number): void {
  const elapsed = Math.round((Date.now() - startTime) / 1000);
  const mins = Math.floor(elapsed / 60);
  const secs = elapsed % 60;
  const active = states.filter(s => !s.completed).length;
  const completed = states.filter(s => s.completed).length;

  console.log(`\n${'='.repeat(60)}`);
  console.log(`  SERIES DEEP CRAWLER — ROUND ROBIN MODE`);
  console.log(`${'='.repeat(60)}`);
  console.log(`  Runtime:             ${mins}m ${secs}s`);
  console.log(`  Rounds:              ${rounds.toLocaleString()}`);
  console.log(`  Series Active:       ${active} / ${states.length}`);
  console.log(`  Series Touched:      ${touchedCount} / ${states.length}`);
  console.log(`  Series Completed:    ${completed}`);
  console.log(`  API Searches:        ${totalSearches.toLocaleString()}`);
  console.log(`  Issues Found:        ${totalIssuesFound.toLocaleString()}`);
  console.log(`  Prices Added:        ${totalPricesAdded.toLocaleString()}`);
  console.log(`  Misses:              ${totalMisses.toLocaleString()}`);
  console.log(`  Hit Rate:            ${totalSearches > 0 ? ((totalIssuesFound / totalSearches) * 100).toFixed(1) : '0'}%`);
  console.log(`  Prices/Min:          ${elapsed > 0 ? (totalPricesAdded / (elapsed / 60)).toFixed(1) : '0'}`);
  const totalMaxIssues = states.reduce((s, st) => s + st.def.maxIssue, 0);
  console.log(`  Total Issues Pool:   ${totalMaxIssues.toLocaleString()}`);
  console.log(`  Current Batch:       ${currentBatch.join(' | ')}`);
  console.log(`${'='.repeat(60)}\n`);
}

async function run(): Promise<void> {
  console.log('[CRAWL] Series Deep Crawler starting — ROUND ROBIN MODE');
  console.log('[CRAWL] Using curated series list (PriceCharting-known titles only)');
  console.log('[CRAWL] Each search hits a DIFFERENT series — broad coverage across all titles simultaneously');

  if (!API_TOKEN) {
    console.error('[CRAWL] No PRICECHARTING_API_TOKEN set, exiting');
    process.exit(1);
  }

  await ensureTables();
  const states = await initAllSeriesState();
  const totalIssuePool = states.reduce((s, st) => s + st.def.maxIssue, 0);
  const active = states.filter(s => !s.completed).length;
  console.log(`[CRAWL] ${states.length} series loaded, ${totalIssuePool.toLocaleString()} total issues in pool`);
  console.log(`[CRAWL] ${active} series need crawling, ${states.length - active} already completed`);

  let rotationIndex = 0;
  let lastBatchNames: string[] = [];
  const seriesTouched = new Set<string>();
  let roundCount = 0;

  try {
    await pool.query(`CREATE TABLE IF NOT EXISTS crawler_state (key TEXT PRIMARY KEY, value JSONB NOT NULL DEFAULT '{}'::jsonb, updated_at TIMESTAMPTZ DEFAULT NOW())`);
    const stateRow = await pool.query(`SELECT value FROM crawler_state WHERE key = 'rotation'`);
    if (stateRow.rows.length > 0) {
      const saved = stateRow.rows[0].value;
      if (typeof saved.rotationIndex === 'number') rotationIndex = Math.min(saved.rotationIndex, states.length - 1);
      if (typeof saved.roundCount === 'number') roundCount = saved.roundCount;
      if (Array.isArray(saved.touched)) saved.touched.forEach((t: string) => seriesTouched.add(t));
      console.log(`[CRAWL] Restored state: rotationIndex=${rotationIndex}, rounds=${roundCount}, touched=${seriesTouched.size}`);
    }
  } catch {}

  const statusInterval = setInterval(() => printStatus(states, lastBatchNames, seriesTouched.size, roundCount), 60_000);

  try {
    while (true) {
      const activeSeries = states.filter(s => !s.completed);

      if (activeSeries.length === 0) {
        console.log('[CRAWL] All series fully crawled! Sleeping 30 min then restarting...');
        await sleep(1800_000);
        for (const s of states) {
          s.completed = false;
          s.nextIssue = 1;
          s.consecutiveMisses = 0;
        }
        rotationIndex = 0;
        seriesTouched.clear();
        roundCount = 0;
        continue;
      }

      rotationIndex = rotationIndex % activeSeries.length;
      const batch: SeriesState[] = [];
      for (let i = 0; i < WORKERS && i < activeSeries.length; i++) {
        batch.push(activeSeries[(rotationIndex + i) % activeSeries.length]);
      }
      rotationIndex = (rotationIndex + WORKERS) % activeSeries.length;
      roundCount++;

      for (const s of batch) seriesTouched.add(s.def.name);

      if (roundCount % 5 === 0) {
        pool.query(
          `INSERT INTO crawler_state (key, value, updated_at) VALUES ('rotation', $1::jsonb, NOW()) ON CONFLICT (key) DO UPDATE SET value = $1::jsonb, updated_at = NOW()`,
          [JSON.stringify({ rotationIndex, roundCount, touched: [...seriesTouched] })]
        ).catch(() => {});
      }
      lastBatchNames = batch.map(s => `${s.def.name} #${s.nextIssue}`);

      await Promise.allSettled(
        batch.map(async (state, idx) => {
          if (idx > 0) await sleep(API_DELAY_MS * idx * 0.4);
          await crawlOneIssueFromSeries(state);
        })
      );

      if (roundCount % 20 === 0) {
        const log = batch.map(s => `${s.def.name} #${s.nextIssue - 1}`).join(' | ');
        console.log(`[CRAWL] R${roundCount} (${seriesTouched.size} series touched): ${log}`);
      }

      await sleep(API_DELAY_MS * 0.5);
    }
  } finally {
    clearInterval(statusInterval);
    await pool.end();
  }
}

function slugify(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

run().catch(err => {
  console.error('[CRAWL] Fatal error:', err);
  process.exit(1);
});
