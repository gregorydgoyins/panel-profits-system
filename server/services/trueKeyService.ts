// DISABLED: // NEON DISABLED
// DISABLED: import OpenAI from 'openai';
// DISABLED: 
// DISABLED: const dbUrl = process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL || '';
// DISABLED: 
// DISABLED: const sql_db = dbUrl ? dbPool : null;
// DISABLED: 
// DISABLED: const openrouter = new OpenAI({
// DISABLED:   baseURL: process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1',
// DISABLED:   apiKey: process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY || '',
// DISABLED: });
// DISABLED: 
// DISABLED: const MODELS = {
// DISABLED:   fast: 'meta-llama/llama-3.3-70b-instruct',
// DISABLED:   reasoning: 'deepseek/deepseek-r1',
// DISABLED:   creative: 'google/gemini-2.0-flash-001',
// DISABLED: };
// DISABLED: 
// DISABLED: const SCORING_WEIGHTS = {
// DISABLED:   w1_firstMajorEntity: 0.30,
// DISABLED:   w2_originImpact: 0.20,
// DISABLED:   w3_developmentShift: 0.15,
// DISABLED:   w4_crossPublisher: 0.05,
// DISABLED:   w5_marketMomentum: 0.15,
// DISABLED:   w6_collectorDemand: 0.15,
// DISABLED: };
// DISABLED: 
// DISABLED: const THRESHOLDS = {
// DISABLED:   trueKey: 0.72,
// DISABLED:   firstMajorEntityMin: 0.60,
// DISABLED:   doubleMilestoneMin: 0.80,
// DISABLED:   grailScore: 0.90,
// DISABLED:   majorKeyScore: 0.80,
// DISABLED:   minorKeyScore: 0.50,
// DISABLED: };
// DISABLED: 
// DISABLED: const KNOWN_FRANCHISE_HEROES: Record<string, string[]> = {
// DISABLED:   Marvel: [
// DISABLED:     'Spider-Man', 'Peter Parker', 'Iron Man', 'Tony Stark', 'Captain America', 'Steve Rogers',
// DISABLED:     'Thor', 'Hulk', 'Bruce Banner', 'Wolverine', 'Logan', 'Black Widow', 'Natasha Romanoff',
// DISABLED:     'Black Panther', 'T\'Challa', 'Doctor Strange', 'Scarlet Witch', 'Wanda Maximoff',
// DISABLED:     'Vision', 'Ant-Man', 'Scott Lang', 'Hank Pym', 'Wasp', 'Janet Van Dyne', 'Hope Van Dyne',
// DISABLED:     'Hawkeye', 'Clint Barton', 'Captain Marvel', 'Carol Danvers', 'Guardians of the Galaxy',
// DISABLED:     'Star-Lord', 'Peter Quill', 'Gamora', 'Drax', 'Rocket Raccoon', 'Groot', 'Deadpool',
// DISABLED:     'Wade Wilson', 'Venom', 'Eddie Brock', 'Miles Morales', 'Gwen Stacy', 'Spider-Gwen',
// DISABLED:     'Daredevil', 'Matt Murdock', 'Punisher', 'Frank Castle', 'Moon Knight', 'Marc Spector',
// DISABLED:     'She-Hulk', 'Jennifer Walters', 'Ms. Marvel', 'Kamala Khan', 'Shang-Chi',
// DISABLED:     'Blade', 'Ghost Rider', 'Johnny Blaze', 'Fantastic Four', 'Reed Richards', 'Sue Storm',
// DISABLED:     'Ben Grimm', 'Johnny Storm', 'Human Torch', 'Thing', 'Silver Surfer', 'X-Men'
// DISABLED:   ],
// DISABLED:   'DC Comics': [
// DISABLED:     'Batman', 'Bruce Wayne', 'Superman', 'Clark Kent', 'Kal-El', 'Wonder Woman', 'Diana Prince',
// DISABLED:     'Flash', 'Barry Allen', 'Wally West', 'Aquaman', 'Arthur Curry', 'Green Lantern', 'Hal Jordan',
// DISABLED:     'John Stewart', 'Cyborg', 'Victor Stone', 'Martian Manhunter', 'Hawkgirl', 'Shazam',
// DISABLED:     'Billy Batson', 'Green Arrow', 'Oliver Queen', 'Black Canary', 'Dinah Lance',
// DISABLED:     'Nightwing', 'Dick Grayson', 'Robin', 'Tim Drake', 'Damian Wayne', 'Jason Todd',
// DISABLED:     'Red Hood', 'Batgirl', 'Barbara Gordon', 'Supergirl', 'Kara Zor-El', 'Power Girl',
// DISABLED:     'Catwoman', 'Selina Kyle', 'Harley Quinn', 'Zatanna', 'Constantine', 'John Constantine',
// DISABLED:     'Swamp Thing', 'Teen Titans', 'Justice League', 'Doom Patrol', 'Blue Beetle', 'Booster Gold',
// DISABLED:     'Static', 'Virgil Hawkins', 'Black Adam', 'Peacemaker'
// DISABLED:   ],
// DISABLED:   Image: [
// DISABLED:     'Spawn', 'Al Simmons', 'Invincible', 'Mark Grayson', 'Savage Dragon', 'Omni-Man',
// DISABLED:     'Nolan Grayson', 'The Walking Dead', 'Saga'
// DISABLED:   ]
// DISABLED: };
// DISABLED: 
// DISABLED: const KNOWN_FRANCHISE_VILLAINS: Record<string, string[]> = {
// DISABLED:   Marvel: [
// DISABLED:     'Thanos', 'Loki', 'Magneto', 'Doctor Doom', 'Victor Von Doom', 'Green Goblin', 'Norman Osborn',
// DISABLED:     'Venom', 'Carnage', 'Cletus Kasady', 'Ultron', 'Red Skull', 'Kingpin', 'Wilson Fisk',
// DISABLED:     'Galactus', 'Doctor Octopus', 'Otto Octavius', 'Mysterio', 'Electro', 'Vulture',
// DISABLED:     'Sandman', 'Rhino', 'Kraven', 'Lizard', 'Scorpion', 'Apocalypse', 'Dark Phoenix',
// DISABLED:     'Sentinel', 'Juggernaut', 'Sabretooth', 'Mystique', 'Mephisto', 'Dormammu', 'Mandarin',
// DISABLED:     'Kang', 'MODOK', 'Taskmaster', 'Baron Zemo', 'Hydra', 'A.I.M.', 'Abomination',
// DISABLED:     'Hela', 'Malekith', 'Gorr', 'High Evolutionary'
// DISABLED:   ],
// DISABLED:   'DC Comics': [
// DISABLED:     'Joker', 'Lex Luthor', 'Darkseid', 'Brainiac', 'General Zod', 'Doomsday', 'Bane',
// DISABLED:     'Riddler', 'Edward Nygma', 'Two-Face', 'Harvey Dent', 'Penguin', 'Oswald Cobblepot',
// DISABLED:     'Scarecrow', 'Jonathan Crane', 'Poison Ivy', 'Pamela Isley', 'Mr. Freeze', 'Victor Fries',
// DISABLED:     'Ra\'s al Ghul', 'Talia al Ghul', 'Deathstroke', 'Slade Wilson', 'Black Manta',
// DISABLED:     'Ocean Master', 'Sinestro', 'Parallax', 'Reverse-Flash', 'Eobard Thawne', 'Captain Cold',
// DISABLED:     'Gorilla Grodd', 'Cheetah', 'Ares', 'Steppenwolf', 'Black Adam', 'Trigon',
// DISABLED:     'Anti-Monitor', 'Nekron', 'Mongul', 'Bizarro', 'Metallo', 'Parasite'
// DISABLED:   ]
// DISABLED: };
// DISABLED: 
// DISABLED: export interface TrueKeyAnalysis {
// DISABLED:   comicId: string;
// DISABLED:   comicTitle: string;
// DISABLED:   trueKeyScore: number;
// DISABLED:   isTrueKey: boolean;
// DISABLED:   keyClassification: 'GRAIL' | 'MAJOR_KEY' | 'MINOR_KEY' | 'STANDARD';
// DISABLED:   confidence: number;
// DISABLED:   scoreBreakdown: {
// DISABLED:     firstMajorEntity: number;
// DISABLED:     originImpact: number;
// DISABLED:     developmentShift: number;
// DISABLED:     crossPublisher: number;
// DISABLED:     marketMomentum: number;
// DISABLED:     collectorDemand: number;
// DISABLED:   };
// DISABLED:   franchiseEntities: Array<{
// DISABLED:     name: string;
// DISABLED:     type: string;
// DISABLED:     tier: 'FRANCHISE' | 'COMMON';
// DISABLED:     tierScore: number;
// DISABLED:   }>;
// DISABLED:   aiRationale: string;
// DISABLED:   keyFactors: string[];
// DISABLED: }
// DISABLED: 
// DISABLED: export interface EntityTierResult {
// DISABLED:   entityName: string;
// DISABLED:   entityType: string;
// DISABLED:   tier: 'FRANCHISE' | 'COMMON';
// DISABLED:   tierScore: number;
// DISABLED:   reason: string;
// DISABLED:   mediaReach: number;
// DISABLED:   publisher: string | null;
// DISABLED: }
// DISABLED: 
// DISABLED: class TrueKeyService {
// DISABLED:   private async chat(
// DISABLED:     messages: { role: 'system' | 'user' | 'assistant'; content: string }[],
// DISABLED:     model: string = MODELS.fast
// DISABLED:   ): Promise<string> {
// DISABLED:     try {
// DISABLED:       const response = await openrouter.chat.completions.create({
// DISABLED:         model,
// DISABLED:         messages,
// DISABLED:         temperature: 0.7,
// DISABLED:         max_tokens: 1500,
// DISABLED:       });
// DISABLED:       return response.choices[0]?.message?.content || '';
// DISABLED:     } catch (error) {
// DISABLED:       console.error('OpenRouter API error:', error);
// DISABLED:       throw error;
// DISABLED:     }
// DISABLED:   }
// DISABLED: 
// DISABLED:   async classifyEntityTier(
// DISABLED:     entityName: string,
// DISABLED:     entityType: string,
// DISABLED:     publisher: string | null = null,
// DISABLED:     additionalContext: Record<string, any> = {}
// DISABLED:   ): Promise<EntityTierResult> {
// DISABLED:     const knownFranchiseHeroes = Object.values(KNOWN_FRANCHISE_HEROES).flat();
// DISABLED:     const knownFranchiseVillains = Object.values(KNOWN_FRANCHISE_VILLAINS).flat();
// DISABLED:     
// DISABLED:     const isKnownFranchiseHero = knownFranchiseHeroes.some(h => 
// DISABLED:       entityName.toLowerCase().includes(h.toLowerCase()) ||
// DISABLED:       h.toLowerCase().includes(entityName.toLowerCase())
// DISABLED:     );
// DISABLED:     
// DISABLED:     const isKnownFranchiseVillain = knownFranchiseVillains.some(v => 
// DISABLED:       entityName.toLowerCase().includes(v.toLowerCase()) ||
// DISABLED:       v.toLowerCase().includes(entityName.toLowerCase())
// DISABLED:     );
// DISABLED: 
// DISABLED:     if (isKnownFranchiseHero || isKnownFranchiseVillain) {
// DISABLED:       const determinedPublisher = publisher || this.inferPublisher(entityName);
// DISABLED:       return {
// DISABLED:         entityName,
// DISABLED:         entityType,
// DISABLED:         tier: 'FRANCHISE',
// DISABLED:         tierScore: 85.0 + (isKnownFranchiseHero ? 10 : 5),
// DISABLED:         reason: `${entityName} is a well-known ${isKnownFranchiseHero ? 'hero' : 'villain'} with significant media presence and cultural impact`,
// DISABLED:         mediaReach: isKnownFranchiseHero ? 90 : 75,
// DISABLED:         publisher: determinedPublisher
// DISABLED:       };
// DISABLED:     }
// DISABLED: 
// DISABLED:     const prompt = `Classify this comic book entity for franchise-level importance:
// DISABLED: 
// DISABLED: Entity Name: ${entityName}
// DISABLED: Entity Type: ${entityType}
// DISABLED: Publisher: ${publisher || 'Unknown'}
// DISABLED: Additional Context: ${JSON.stringify(additionalContext)}
// DISABLED: 
// DISABLED: Consider these factors:
// DISABLED: 1. Media adaptations (MCU/DCEU films, TV shows, animated series)
// DISABLED: 2. Video game appearances
// DISABLED: 3. Merchandise presence
// DISABLED: 4. Cultural recognition outside comics
// DISABLED: 5. Ongoing solo series history
// DISABLED: 6. Major crossover event participation
// DISABLED: 
// DISABLED: Respond with JSON only:
// DISABLED: {
// DISABLED:   "tier": "FRANCHISE" or "COMMON",
// DISABLED:   "tierScore": 0-100 number,
// DISABLED:   "reason": "brief explanation",
// DISABLED:   "mediaReach": 0-100 estimated media presence score,
// DISABLED:   "movieCount": estimated movie appearances,
// DISABLED:   "tvCount": estimated TV show appearances
// DISABLED: }`;
// DISABLED: 
// DISABLED:     try {
// DISABLED:       const response = await this.chat([
// DISABLED:         { role: 'system', content: 'You are a comic book and entertainment industry expert. Classify entities based on their franchise potential and media presence. Be accurate - only major characters with significant media presence should be FRANCHISE tier.' },
// DISABLED:         { role: 'user', content: prompt }
// DISABLED:       ], MODELS.fast);
// DISABLED: 
// DISABLED:       const cleaned = response.replace(/```json\n?|\n?```/g, '').trim();
// DISABLED:       const parsed = JSON.parse(cleaned);
// DISABLED:       
// DISABLED:       return {
// DISABLED:         entityName,
// DISABLED:         entityType,
// DISABLED:         tier: parsed.tier || 'COMMON',
// DISABLED:         tierScore: parsed.tierScore || 30,
// DISABLED:         reason: parsed.reason || 'Standard comic entity',
// DISABLED:         mediaReach: parsed.mediaReach || 20,
// DISABLED:         publisher
// DISABLED:       };
// DISABLED:     } catch (error) {
// DISABLED:       return {
// DISABLED:         entityName,
// DISABLED:         entityType,
// DISABLED:         tier: 'COMMON',
// DISABLED:         tierScore: 30,
// DISABLED:         reason: 'Unable to determine franchise status',
// DISABLED:         mediaReach: 20,
// DISABLED:         publisher
// DISABLED:       };
// DISABLED:     }
// DISABLED:   }
// DISABLED: 
// DISABLED:   private inferPublisher(entityName: string): string | null {
// DISABLED:     const lowerName = entityName.toLowerCase();
// DISABLED:     
// DISABLED:     for (const [publisher, heroes] of Object.entries(KNOWN_FRANCHISE_HEROES)) {
// DISABLED:       if (heroes.some(h => lowerName.includes(h.toLowerCase()))) {
// DISABLED:         return publisher;
// DISABLED:       }
// DISABLED:     }
// DISABLED:     
// DISABLED:     for (const [publisher, villains] of Object.entries(KNOWN_FRANCHISE_VILLAINS)) {
// DISABLED:       if (villains.some(v => lowerName.includes(v.toLowerCase()))) {
// DISABLED:         return publisher;
// DISABLED:       }
// DISABLED:     }
// DISABLED:     
// DISABLED:     return null;
// DISABLED:   }
// DISABLED: 
// DISABLED:   async calculateTrueKeyScore(
// DISABLED:     comicId: string,
// DISABLED:     comicTitle: string,
// DISABLED:     issueNumber: string | null,
// DISABLED:     publisher: string | null,
// DISABLED:     firstAppearanceEntities: string[] = [],
// DISABLED:     isOriginStory: boolean = false,
// DISABLED:     isMilestoneIssue: boolean = false,
// DISABLED:     marketData: { price?: number; volume?: number; watchlistCount?: number } = {}
// DISABLED:   ): Promise<TrueKeyAnalysis> {
// DISABLED:     const entityTiers: EntityTierResult[] = [];
// DISABLED:     let franchiseEntityCount = 0;
// DISABLED:     let highestTierScore = 0;
// DISABLED:     
// DISABLED:     for (const entityName of firstAppearanceEntities) {
// DISABLED:       const tierResult = await this.classifyEntityTier(entityName, 'character', publisher);
// DISABLED:       entityTiers.push(tierResult);
// DISABLED:       
// DISABLED:       if (tierResult.tier === 'FRANCHISE') {
// DISABLED:         franchiseEntityCount++;
// DISABLED:         highestTierScore = Math.max(highestTierScore, tierResult.tierScore);
// DISABLED:       }
// DISABLED:     }
// DISABLED: 
// DISABLED:     const s1_firstMajorEntity = this.calculateFirstMajorEntityScore(entityTiers);
// DISABLED:     const s2_originImpact = isOriginStory ? 80 : 20;
// DISABLED:     const s3_developmentShift = this.calculateDevelopmentScore(firstAppearanceEntities.length, entityTiers);
// DISABLED:     const s4_crossPublisher = 0;
// DISABLED:     const s5_marketMomentum = this.calculateMarketScore(marketData);
// DISABLED:     const s6_collectorDemand = this.calculateDemandScore(marketData, isMilestoneIssue);
// DISABLED: 
// DISABLED:     const rawScore = 
// DISABLED:       (SCORING_WEIGHTS.w1_firstMajorEntity * s1_firstMajorEntity) +
// DISABLED:       (SCORING_WEIGHTS.w2_originImpact * s2_originImpact) +
// DISABLED:       (SCORING_WEIGHTS.w3_developmentShift * s3_developmentShift) +
// DISABLED:       (SCORING_WEIGHTS.w4_crossPublisher * s4_crossPublisher) +
// DISABLED:       (SCORING_WEIGHTS.w5_marketMomentum * s5_marketMomentum) +
// DISABLED:       (SCORING_WEIGHTS.w6_collectorDemand * s6_collectorDemand);
// DISABLED: 
// DISABLED:     const normalizedScore = Math.min(rawScore / 100, 1.0);
// DISABLED: 
// DISABLED:     const meetsFirstMajorThreshold = s1_firstMajorEntity >= (THRESHOLDS.firstMajorEntityMin * 100);
// DISABLED:     const meetsDoubleMilestone = isMilestoneIssue && (s2_originImpact >= 60 || s3_developmentShift >= 60);
// DISABLED:     const mandatoryThresholdsMet = meetsFirstMajorThreshold || meetsDoubleMilestone;
// DISABLED: 
// DISABLED:     const isTrueKey = normalizedScore >= THRESHOLDS.trueKey && mandatoryThresholdsMet;
// DISABLED:     
// DISABLED:     let keyClassification: 'GRAIL' | 'MAJOR_KEY' | 'MINOR_KEY' | 'STANDARD';
// DISABLED:     if (normalizedScore >= THRESHOLDS.grailScore && mandatoryThresholdsMet) {
// DISABLED:       keyClassification = 'GRAIL';
// DISABLED:     } else if (normalizedScore >= THRESHOLDS.majorKeyScore && mandatoryThresholdsMet) {
// DISABLED:       keyClassification = 'MAJOR_KEY';
// DISABLED:     } else if (normalizedScore >= THRESHOLDS.minorKeyScore) {
// DISABLED:       keyClassification = 'MINOR_KEY';
// DISABLED:     } else {
// DISABLED:       keyClassification = 'STANDARD';
// DISABLED:     }
// DISABLED: 
// DISABLED:     const dataCoverage = this.calculateDataCoverage(entityTiers, marketData);
// DISABLED:     const confidence = Math.min(dataCoverage, 0.95);
// DISABLED: 
// DISABLED:     const aiRationale = await this.generateAIRationale(
// DISABLED:       comicTitle,
// DISABLED:       issueNumber,
// DISABLED:       publisher,
// DISABLED:       normalizedScore,
// DISABLED:       keyClassification,
// DISABLED:       entityTiers,
// DISABLED:       { s1_firstMajorEntity, s2_originImpact, s3_developmentShift, s5_marketMomentum, s6_collectorDemand }
// DISABLED:     );
// DISABLED: 
// DISABLED:     const keyFactors = this.extractKeyFactors(entityTiers, isTrueKey, keyClassification);
// DISABLED: 
// DISABLED:     return {
// DISABLED:       comicId,
// DISABLED:       comicTitle,
// DISABLED:       trueKeyScore: normalizedScore,
// DISABLED:       isTrueKey,
// DISABLED:       keyClassification,
// DISABLED:       confidence,
// DISABLED:       scoreBreakdown: {
// DISABLED:         firstMajorEntity: s1_firstMajorEntity,
// DISABLED:         originImpact: s2_originImpact,
// DISABLED:         developmentShift: s3_developmentShift,
// DISABLED:         crossPublisher: s4_crossPublisher,
// DISABLED:         marketMomentum: s5_marketMomentum,
// DISABLED:         collectorDemand: s6_collectorDemand
// DISABLED:       },
// DISABLED:       franchiseEntities: entityTiers.map(e => ({
// DISABLED:         name: e.entityName,
// DISABLED:         type: e.entityType,
// DISABLED:         tier: e.tier,
// DISABLED:         tierScore: e.tierScore
// DISABLED:       })),
// DISABLED:       aiRationale,
// DISABLED:       keyFactors
// DISABLED:     };
// DISABLED:   }
// DISABLED: 
// DISABLED:   private calculateFirstMajorEntityScore(entityTiers: EntityTierResult[]): number {
// DISABLED:     const franchiseEntities = entityTiers.filter(e => e.tier === 'FRANCHISE');
// DISABLED:     
// DISABLED:     if (franchiseEntities.length === 0) return 15;
// DISABLED:     
// DISABLED:     const topScore = Math.max(...franchiseEntities.map(e => e.tierScore));
// DISABLED:     const countBonus = Math.min(franchiseEntities.length * 5, 20);
// DISABLED:     
// DISABLED:     return Math.min(topScore + countBonus, 100);
// DISABLED:   }
// DISABLED: 
// DISABLED:   private calculateDevelopmentScore(entityCount: number, entityTiers: EntityTierResult[]): number {
// DISABLED:     let baseScore = Math.min(entityCount * 10, 40);
// DISABLED:     
// DISABLED:     const hasSignificantVillain = entityTiers.some(e => 
// DISABLED:       e.tier === 'FRANCHISE' && 
// DISABLED:       (e.entityType === 'villain' || Object.values(KNOWN_FRANCHISE_VILLAINS).flat().some(v => 
// DISABLED:         e.entityName.toLowerCase().includes(v.toLowerCase())
// DISABLED:       ))
// DISABLED:     );
// DISABLED:     
// DISABLED:     if (hasSignificantVillain) baseScore += 25;
// DISABLED:     
// DISABLED:     return Math.min(baseScore, 100);
// DISABLED:   }
// DISABLED: 
// DISABLED:   private calculateMarketScore(marketData: { price?: number; volume?: number }): number {
// DISABLED:     let score = 30;
// DISABLED:     
// DISABLED:     if (marketData.price) {
// DISABLED:       if (marketData.price > 10000) score += 40;
// DISABLED:       else if (marketData.price > 1000) score += 30;
// DISABLED:       else if (marketData.price > 500) score += 20;
// DISABLED:       else if (marketData.price > 100) score += 10;
// DISABLED:     }
// DISABLED:     
// DISABLED:     if (marketData.volume) {
// DISABLED:       if (marketData.volume > 100) score += 20;
// DISABLED:       else if (marketData.volume > 50) score += 10;
// DISABLED:     }
// DISABLED:     
// DISABLED:     return Math.min(score, 100);
// DISABLED:   }
// DISABLED: 
// DISABLED:   private calculateDemandScore(marketData: { watchlistCount?: number }, isMilestone: boolean): number {
// DISABLED:     let score = 25;
// DISABLED:     
// DISABLED:     if (isMilestone) score += 20;
// DISABLED:     
// DISABLED:     if (marketData.watchlistCount) {
// DISABLED:       if (marketData.watchlistCount > 1000) score += 40;
// DISABLED:       else if (marketData.watchlistCount > 500) score += 30;
// DISABLED:       else if (marketData.watchlistCount > 100) score += 20;
// DISABLED:     }
// DISABLED:     
// DISABLED:     return Math.min(score, 100);
// DISABLED:   }
// DISABLED: 
// DISABLED:   private calculateDataCoverage(entityTiers: EntityTierResult[], marketData: any): number {
// DISABLED:     let coverage = 0.5;
// DISABLED:     
// DISABLED:     if (entityTiers.length > 0) coverage += 0.2;
// DISABLED:     if (marketData.price) coverage += 0.15;
// DISABLED:     if (marketData.volume) coverage += 0.1;
// DISABLED:     if (marketData.watchlistCount) coverage += 0.05;
// DISABLED:     
// DISABLED:     return Math.min(coverage, 1.0);
// DISABLED:   }
// DISABLED: 
// DISABLED:   private async generateAIRationale(
// DISABLED:     comicTitle: string,
// DISABLED:     issueNumber: string | null,
// DISABLED:     publisher: string | null,
// DISABLED:     score: number,
// DISABLED:     classification: string,
// DISABLED:     entityTiers: EntityTierResult[],
// DISABLED:     scoreComponents: Record<string, number>
// DISABLED:   ): Promise<string> {
// DISABLED:     const franchiseEntities = entityTiers.filter(e => e.tier === 'FRANCHISE');
// DISABLED:     const entityNames = franchiseEntities.map(e => e.entityName).join(', ') || 'none identified';
// DISABLED: 
// DISABLED:     const prompt = `Generate a brief collector-focused rationale for this True Key classification:
// DISABLED: 
// DISABLED: Comic: ${comicTitle}${issueNumber ? ` #${issueNumber}` : ''}
// DISABLED: Publisher: ${publisher || 'Unknown'}
// DISABLED: True Key Score: ${(score * 100).toFixed(1)}%
// DISABLED: Classification: ${classification}
// DISABLED: Franchise Entities: ${entityNames}
// DISABLED: 
// DISABLED: Score Components:
// DISABLED: - First Major Entity: ${scoreComponents.s1_firstMajorEntity.toFixed(0)}/100
// DISABLED: - Origin Impact: ${scoreComponents.s2_originImpact.toFixed(0)}/100
// DISABLED: - Development Shift: ${scoreComponents.s3_developmentShift.toFixed(0)}/100
// DISABLED: - Market Momentum: ${scoreComponents.s5_marketMomentum.toFixed(0)}/100
// DISABLED: - Collector Demand: ${scoreComponents.s6_collectorDemand.toFixed(0)}/100
// DISABLED: 
// DISABLED: Write 2-3 sentences explaining why this comic ${classification === 'GRAIL' || classification === 'MAJOR_KEY' ? 'qualifies as a True Key issue' : 'may or may not qualify as a True Key issue'}. Focus on collectibility factors.`;
// DISABLED: 
// DISABLED:     try {
// DISABLED:       const response = await this.chat([
// DISABLED:         { role: 'system', content: 'You are an expert comic appraiser. Provide concise, accurate rationales for True Key classifications. Be specific about what makes an issue valuable to collectors.' },
// DISABLED:         { role: 'user', content: prompt }
// DISABLED:       ], MODELS.fast);
// DISABLED: 
// DISABLED:       return response.trim();
// DISABLED:     } catch (error) {
// DISABLED:       if (classification === 'GRAIL') {
// DISABLED:         return `${comicTitle}${issueNumber ? ` #${issueNumber}` : ''} represents a pinnacle collectible with ${entityNames !== 'none identified' ? `first appearances of ${entityNames}` : 'significant narrative impact'}. This issue commands top-tier market value and consistent collector demand.`;
// DISABLED:       } else if (classification === 'MAJOR_KEY') {
// DISABLED:         return `This issue features notable first appearances and narrative significance that place it among sought-after collectibles. Market performance and collector interest support its Major Key status.`;
// DISABLED:       } else {
// DISABLED:         return `While this issue has collector appeal, it lacks the franchise-level first appearances or major narrative moments that define True Key issues.`;
// DISABLED:       }
// DISABLED:     }
// DISABLED:   }
// DISABLED: 
// DISABLED:   private extractKeyFactors(entityTiers: EntityTierResult[], isTrueKey: boolean, classification: string): string[] {
// DISABLED:     const factors: string[] = [];
// DISABLED:     
// DISABLED:     const franchiseEntities = entityTiers.filter(e => e.tier === 'FRANCHISE');
// DISABLED:     
// DISABLED:     if (franchiseEntities.length > 0) {
// DISABLED:       factors.push(`First appearance of ${franchiseEntities.length} franchise-level character${franchiseEntities.length > 1 ? 's' : ''}`);
// DISABLED:       
// DISABLED:       const topEntity = franchiseEntities.sort((a, b) => b.tierScore - a.tierScore)[0];
// DISABLED:       factors.push(`${topEntity.entityName} - Tier Score: ${topEntity.tierScore.toFixed(0)}`);
// DISABLED:     }
// DISABLED:     
// DISABLED:     if (classification === 'GRAIL') {
// DISABLED:       factors.push('Grail-level collectibility');
// DISABLED:     } else if (classification === 'MAJOR_KEY') {
// DISABLED:       factors.push('Strong collector demand');
// DISABLED:     }
// DISABLED:     
// DISABLED:     if (!isTrueKey && franchiseEntities.length === 0) {
// DISABLED:       factors.push('No franchise-level first appearances detected');
// DISABLED:     }
// DISABLED:     
// DISABLED:     return factors.slice(0, 5);
// DISABLED:   }
// DISABLED: 
// DISABLED:   async saveFranchiseProfile(entityResult: EntityTierResult): Promise<void> {
// DISABLED:     try {
// DISABLED:           .from('franchise_profiles')
// DISABLED:           .upsert({
// DISABLED:             entity_id: entityResult.entityName.toLowerCase().replace(/\s+/g, '-'),
// DISABLED:             entity_name: entityResult.entityName,
// DISABLED:             entity_type: entityResult.entityType,
// DISABLED:             publisher: entityResult.publisher,
// DISABLED:             tier: entityResult.tier,
// DISABLED:             tier_score: entityResult.tierScore,
// DISABLED:             tier_reason: entityResult.reason,
// DISABLED:             media_reach_score: entityResult.mediaReach,
// DISABLED:             primary_data_source: 'ai_classification',
// DISABLED:             updated_at: new Date().toISOString(),
// DISABLED:           }, { onConflict: 'entity_id' });
// DISABLED:         
// DISABLED:         if (error) console.error('Error saving franchise profile:', error);
// DISABLED:       }
// DISABLED:     } catch (error) {
// DISABLED:       console.error('Error saving franchise profile:', error);
// DISABLED:     }
// DISABLED:   }
// DISABLED: 
// DISABLED:   async saveTrueKeyScore(analysis: TrueKeyAnalysis): Promise<void> {
// DISABLED:     try {
// DISABLED:           .from('true_key_scores')
// DISABLED:           .upsert({
// DISABLED:             comic_id: analysis.comicId,
// DISABLED:             comic_title: analysis.comicTitle,
// DISABLED:             true_key_score: analysis.trueKeyScore.toFixed(4),
// DISABLED:             is_true_key: analysis.isTrueKey,
// DISABLED:             key_classification: analysis.keyClassification,
// DISABLED:             overall_confidence: analysis.confidence.toFixed(2),
// DISABLED:             first_major_entity_score: analysis.scoreBreakdown.firstMajorEntity,
// DISABLED:             origin_impact_score: analysis.scoreBreakdown.originImpact,
// DISABLED:             development_shift_score: analysis.scoreBreakdown.developmentShift,
// DISABLED:             cross_publisher_score: analysis.scoreBreakdown.crossPublisher,
// DISABLED:             market_momentum_score: analysis.scoreBreakdown.marketMomentum,
// DISABLED:             collector_demand_score: analysis.scoreBreakdown.collectorDemand,
// DISABLED:             weights_used: SCORING_WEIGHTS,
// DISABLED:             ai_rationale: analysis.aiRationale,
// DISABLED:             ai_rationale_model: MODELS.fast,
// DISABLED:             ai_key_factors: analysis.keyFactors,
// DISABLED:             computed_by: 'true_key_service',
// DISABLED:             computed_at: new Date().toISOString(),
// DISABLED:             updated_at: new Date().toISOString(),
// DISABLED:           }, { onConflict: 'comic_id' });
// DISABLED:         
// DISABLED:         if (error) console.error('Error saving True Key score:', error);
// DISABLED:       }
// DISABLED:     } catch (error) {
// DISABLED:       console.error('Error saving True Key score:', error);
// DISABLED:     }
// DISABLED:   }
// DISABLED: 
// DISABLED:   async getTrueKeyScores(limit: number = 20, classification?: string): Promise<any[]> {
// DISABLED:     try {
// DISABLED:           .from('true_key_scores')
// DISABLED:           .select('*')
// DISABLED:           .order('true_key_score', { ascending: false })
// DISABLED:           .limit(limit);
// DISABLED:         
// DISABLED:         if (classification) {
// DISABLED:           query = query.eq('key_classification', classification);
// DISABLED:         }
// DISABLED:         
// DISABLED:         const { data, error } = await query;
// DISABLED:         if (error) throw error;
// DISABLED:         return data || [];
// DISABLED:       }
// DISABLED:       return [];
// DISABLED:     } catch (error) {
// DISABLED:       console.error('Error fetching True Key scores:', error);
// DISABLED:       return [];
// DISABLED:     }
// DISABLED:   }
// DISABLED: 
// DISABLED:   async getFranchiseProfiles(tier?: string, limit: number = 50): Promise<any[]> {
// DISABLED:     try {
// DISABLED:           .from('franchise_profiles')
// DISABLED:           .select('*')
// DISABLED:           .order('tier_score', { ascending: false })
// DISABLED:           .limit(limit);
// DISABLED:         
// DISABLED:         if (tier) {
// DISABLED:           query = query.eq('tier', tier);
// DISABLED:         }
// DISABLED:         
// DISABLED:         const { data, error } = await query;
// DISABLED:         if (error) throw error;
// DISABLED:         return data || [];
// DISABLED:       }
// DISABLED:       return [];
// DISABLED:     } catch (error) {
// DISABLED:       console.error('Error fetching franchise profiles:', error);
// DISABLED:       return [];
// DISABLED:     }
// DISABLED:   }
// DISABLED:   
// DISABLED:   async analyzeComicForTrueKey(comicId: string): Promise<TrueKeyAnalysis | null> {
// DISABLED:     try {
// DISABLED:       if (!sql_db) return null;
// DISABLED:       
// DISABLED:       const result = await sql_db`
// DISABLED:         SELECT 
// DISABLED:           id, title, series, issue_number, publisher, cover_year,
// DISABLED:           is_key, key_reason, key_category, characters, current_price
// DISABLED:         FROM comic_issues 
// DISABLED:         WHERE id = ${comicId}
// DISABLED:         LIMIT 1
// DISABLED:       `;
// DISABLED:       
// DISABLED:       if (!result || result.length === 0) return null;
// DISABLED:       
// DISABLED:       const comic = result[0];
// DISABLED:       const characters = Array.isArray(comic.characters) ? comic.characters : 
// DISABLED:         (typeof comic.characters === 'string' ? JSON.parse(comic.characters || '[]') : []);
// DISABLED:       
// DISABLED:       return await this.calculateTrueKeyScore(
// DISABLED:         comic.id,
// DISABLED:         comic.title || 'Unknown',
// DISABLED:         comic.issue_number,
// DISABLED:         comic.publisher,
// DISABLED:         characters,
// DISABLED:         false,
// DISABLED:         comic.is_key === true,
// DISABLED:         { price: parseFloat(comic.current_price) || 0 }
// DISABLED:       );
// DISABLED:     } catch (error) {
// DISABLED:       console.error('Error analyzing comic for True Key:', error);
// DISABLED:       return null;
// DISABLED:     }
// DISABLED:   }
// DISABLED: }
// DISABLED: 
// DISABLED: export const trueKeyService = new TrueKeyService();
