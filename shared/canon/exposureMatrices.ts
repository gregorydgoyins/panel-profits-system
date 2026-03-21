import { CompositeType } from './types';

export interface ExposureEligibilityRule {
  compositeType: CompositeType;
  name: string;
  publisher: string;
  description: string;
  include: ExposureIncludeRule[];
  exclude: ExposureExcludeRule[];
}

export interface ExposureIncludeRule {
  category: string;
  description: string;
  examples: string[];
}

export interface ExposureExcludeRule {
  category: string;
  description: string;
  examples: string[];
}

export const PROOF_SET_EXPOSURES: ExposureEligibilityRule[] = [
  {
    compositeType: 'CHARACTER',
    name: 'Superman Exposure',
    publisher: 'DC',
    description: 'All economically inseparable Superman IP',
    include: [
      {
        category: 'Core Titles',
        description: 'All Superman-titled primary equities',
        examples: ['Action Comics', 'Superman Vol. 1', 'Superman Vol. 2', 'Adventures of Superman', 'Superman: Man of Steel'],
      },
      {
        category: 'Dependent Characters',
        description: 'Characters whose economic relevance is inseparable from Superman',
        examples: ['Lois Lane', 'Jimmy Olsen', "Superman's Pal Jimmy Olsen", "Superman's Girl Friend Lois Lane"],
      },
      {
        category: 'Exclusive Locations',
        description: 'Locations that cannot exist independently of Superman IP',
        examples: ['Metropolis', 'Daily Planet', 'Fortress of Solitude', 'Kandor', 'Smallville'],
      },
      {
        category: 'Key Issues',
        description: 'Major key issues featuring Superman firsts',
        examples: ['Action Comics #1', 'Superman #1', 'Action Comics #252 (Supergirl)', 'Superman #75 (Death)'],
      },
    ],
    exclude: [
      {
        category: 'Villain-Only Assets',
        description: 'Villain titles/appearances where Superman is not present',
        examples: ['Lex Luthor solo stories without Superman', 'Brainiac non-Superman appearances'],
      },
      {
        category: 'Non-Exclusive Crossovers',
        description: 'Crossover events where Superman is a guest, not the focus',
        examples: ['Generic Justice League team-ups', 'Multi-title crossover tie-ins'],
      },
      {
        category: 'Generic DC Assets',
        description: 'DC IP not specifically tied to Superman',
        examples: ['Batman titles', 'Wonder Woman titles', 'Generic DC anthologies'],
      },
    ],
  },
  {
    compositeType: 'CHARACTER',
    name: 'Batman Exposure',
    publisher: 'DC',
    description: 'All economically inseparable Batman IP',
    include: [
      {
        category: 'Core Titles',
        description: 'All Batman-titled primary equities',
        examples: ['Detective Comics', 'Batman Vol. 1', 'Batman Vol. 2', 'Batman: Shadow of the Bat', 'Batman: Legends of the Dark Knight'],
      },
      {
        category: 'Dependent Characters',
        description: 'Characters whose economic relevance is inseparable from Batman',
        examples: ['Robin (all versions)', 'Batgirl', 'Alfred Pennyworth', 'Nightwing', 'Catwoman'],
      },
      {
        category: 'Exclusive Locations',
        description: 'Locations that cannot exist independently of Batman IP',
        examples: ['Gotham City', 'Batcave', 'Wayne Manor', 'Arkham Asylum'],
      },
      {
        category: 'Key Issues',
        description: 'Major key issues featuring Batman firsts',
        examples: ['Detective Comics #27', 'Batman #1', 'Detective Comics #359 (Batgirl)', 'Batman #497 (Bane breaks back)'],
      },
    ],
    exclude: [
      {
        category: 'Villain-Only Assets',
        description: 'Villain solo titles without Batman',
        examples: ['Joker solo series without Batman', 'Poison Ivy solo without Batman context'],
      },
      {
        category: 'Non-Exclusive Crossovers',
        description: 'Events where Batman is a guest, not the focus',
        examples: ['Generic Justice League crossovers', 'Superman-focused stories with Batman cameo'],
      },
      {
        category: 'Generic DC Assets',
        description: 'DC IP not specifically tied to Batman',
        examples: ['Superman titles', 'Green Lantern titles', 'Flash titles'],
      },
    ],
  },
  {
    compositeType: 'CHARACTER',
    name: 'Spider-Man Exposure',
    publisher: 'Marvel',
    description: 'All economically inseparable Spider-Man IP',
    include: [
      {
        category: 'Core Titles',
        description: 'All Spider-Man-titled primary equities',
        examples: ['Amazing Spider-Man', 'Spectacular Spider-Man', 'Web of Spider-Man', 'Peter Parker: Spider-Man', 'Ultimate Spider-Man'],
      },
      {
        category: 'Dependent Characters',
        description: 'Characters whose economic relevance is inseparable from Spider-Man',
        examples: ['Mary Jane Watson', 'Aunt May', 'Gwen Stacy', 'J. Jonah Jameson', 'Miles Morales'],
      },
      {
        category: 'Exclusive Locations',
        description: 'Spider-Man-specific locations',
        examples: ['Daily Bugle', 'Forest Hills (Queens)'],
      },
      {
        category: 'Key Issues',
        description: 'Major key issues featuring Spider-Man firsts',
        examples: ['Amazing Fantasy #15', 'Amazing Spider-Man #1', 'Amazing Spider-Man #129 (Punisher)', 'Amazing Spider-Man #300 (Venom)'],
      },
    ],
    exclude: [
      {
        category: 'Villain-Only Assets',
        description: 'Villain titles where Spider-Man is not the focus',
        examples: ['Venom solo series (later runs)', 'Carnage solo series'],
      },
      {
        category: 'Non-Exclusive Crossovers',
        description: 'Events where Spider-Man is a participant, not the center',
        examples: ['Generic Avengers team-ups', 'X-Men crossovers featuring Spider-Man as guest'],
      },
      {
        category: 'Generic Marvel Assets',
        description: 'Marvel IP not specifically tied to Spider-Man',
        examples: ['X-Men titles', 'Avengers titles', 'Fantastic Four titles'],
      },
    ],
  },
  {
    compositeType: 'TEAM',
    name: 'X-Men Exposure',
    publisher: 'Marvel',
    description: 'All economically inseparable X-Men team IP',
    include: [
      {
        category: 'Core Titles',
        description: 'All X-Men team-titled equities',
        examples: ['X-Men Vol. 1', 'Uncanny X-Men', 'New Mutants', 'X-Factor', 'X-Force', 'Giant-Size X-Men'],
      },
      {
        category: 'Core Members',
        description: 'Characters primarily defined by X-Men membership',
        examples: ['Wolverine', 'Cyclops', 'Jean Grey', 'Storm', 'Rogue', 'Nightcrawler', 'Colossus', 'Beast'],
      },
      {
        category: 'Team Villains',
        description: 'Villains primarily defined by X-Men opposition',
        examples: ['Magneto (early issues)', 'Sentinels', 'Apocalypse', 'Mr. Sinister', 'Dark Phoenix'],
      },
      {
        category: 'Key Issues',
        description: 'Major X-Men keys',
        examples: ['X-Men #1 (1963)', 'Giant-Size X-Men #1', 'X-Men #94', 'Uncanny X-Men #129 (Kitty Pryde)', 'X-Men #266 (Gambit)'],
      },
    ],
    exclude: [
      {
        category: 'Solo Character Divergence',
        description: 'Solo titles that have diverged economically from X-Men',
        examples: ['Wolverine solo (later independent runs)', 'Deadpool solo (economically independent)'],
      },
      {
        category: 'Non-Exclusive Crossovers',
        description: 'Crossovers where X-Men are guests',
        examples: ['Avengers vs X-Men (Avengers side)', 'Generic Marvel Universe crossovers'],
      },
    ],
  },
  {
    compositeType: 'LOCATION',
    name: 'Metropolis Exposure',
    publisher: 'DC',
    description: 'All IP tied to Metropolis as a narrative location',
    include: [
      {
        category: 'Superman Exposure (partial)',
        description: 'Superman IP set primarily in Metropolis',
        examples: ['Action Comics Metropolis arcs', 'Superman Metropolis stories'],
      },
      {
        category: 'Lex Luthor Exposure (partial)',
        description: 'Lex Luthor IP set in Metropolis',
        examples: ['LexCorp storylines', 'Lex Luthor: Man of Steel'],
      },
      {
        category: 'City-Specific Entities',
        description: 'Organizations and places unique to Metropolis',
        examples: ['Daily Planet', 'STAR Labs Metropolis', 'Metropolis Police'],
      },
      {
        category: 'City-Specific Story Arcs',
        description: 'Arcs centered on Metropolis as a setting',
        examples: ['Battle of Metropolis', 'Fall of Metropolis'],
      },
    ],
    exclude: [
      {
        category: 'Non-Metropolis Superman Stories',
        description: 'Superman stories not set in Metropolis',
        examples: ['Smallville flashbacks', 'Krypton stories', 'Space-based adventures'],
      },
      {
        category: 'Generic DC Universe',
        description: 'DC content not specific to Metropolis',
        examples: ['Gotham-based stories', 'Coast City stories', 'Themyscira stories'],
      },
    ],
  },
  {
    compositeType: 'LOCATION',
    name: 'Gotham City Exposure',
    publisher: 'DC',
    description: 'All IP tied to Gotham City as a narrative location',
    include: [
      {
        category: 'Batman Exposure (partial)',
        description: 'Batman IP set in Gotham',
        examples: ['Most Detective Comics', 'Most Batman Vol. 1', 'Gotham Knights'],
      },
      {
        category: 'City Institutions',
        description: 'Gotham-specific organizations',
        examples: ['Arkham Asylum', 'GCPD', 'Wayne Enterprises', 'Gotham Gazette'],
      },
      {
        category: 'Gotham-Based Characters',
        description: 'Characters defined by Gotham residence',
        examples: ['Commissioner Gordon', 'Harvey Bullock', 'Renee Montoya'],
      },
      {
        category: 'City-Specific Story Arcs',
        description: 'Arcs centered on Gotham as a setting',
        examples: ['No Mans Land', 'Cataclysm', 'War Games', 'Batman: Gotham by Gaslight'],
      },
    ],
    exclude: [
      {
        category: 'Non-Gotham Batman Stories',
        description: 'Batman stories not set in Gotham',
        examples: ['Batman International', 'Justice League Watchtower', 'Ra\'s al Ghul desert stories'],
      },
      {
        category: 'Generic DC Universe',
        description: 'DC content not specific to Gotham',
        examples: ['Metropolis-based stories', 'Coast City stories', 'Star City stories'],
      },
    ],
  },
  {
    compositeType: 'LOCATION',
    name: 'New York City Exposure',
    publisher: 'Marvel',
    description: 'All Marvel IP tied to New York City',
    include: [
      {
        category: 'Spider-Man NYC (partial)',
        description: 'Spider-Man IP set in NYC',
        examples: ['Amazing Spider-Man NYC arcs', 'Queens/Manhattan-based stories'],
      },
      {
        category: 'NYC Institutions',
        description: 'Marvel NYC-specific organizations',
        examples: ['Daily Bugle', 'Avengers Mansion', 'Baxter Building', 'Stark Tower', 'X-Mansion (Westchester)'],
      },
      {
        category: 'NYC-Based Teams',
        description: 'Teams headquartered in NYC',
        examples: ['Avengers (Manhattan)', 'Fantastic Four (Manhattan)', 'Defenders (NYC)'],
      },
      {
        category: 'City-Specific Story Arcs',
        description: 'NYC-centered Marvel events',
        examples: ['Siege of Avengers Mansion', 'Civil War NYC battles', 'Spider-Island'],
      },
    ],
    exclude: [
      {
        category: 'Non-NYC Marvel',
        description: 'Marvel content not set in NYC',
        examples: ['Wakanda stories', 'Asgard stories', 'San Francisco X-Men era', 'Savage Land'],
      },
    ],
  },
];

export function getExposureByName(name: string): ExposureEligibilityRule | undefined {
  return PROOF_SET_EXPOSURES.find(e => e.name === name);
}

export function getExposuresByPublisher(publisher: string): ExposureEligibilityRule[] {
  return PROOF_SET_EXPOSURES.filter(e => e.publisher === publisher);
}

export function getExposuresByType(type: CompositeType): ExposureEligibilityRule[] {
  return PROOF_SET_EXPOSURES.filter(e => e.compositeType === type);
}

export function validateExposureCompleteness(): string[] {
  const errors: string[] = [];

  for (const exposure of PROOF_SET_EXPOSURES) {
    if (exposure.include.length === 0) {
      errors.push(`${exposure.name}: Must have at least one include rule`);
    }
    if (exposure.exclude.length === 0) {
      errors.push(`${exposure.name}: Must have at least one exclude rule`);
    }
    for (const rule of exposure.include) {
      if (rule.examples.length === 0) {
        errors.push(`${exposure.name} include [${rule.category}]: Must have at least one example`);
      }
    }
  }

  return errors;
}
