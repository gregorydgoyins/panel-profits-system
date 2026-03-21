// DISABLED: import OpenAI from 'openai';
// DISABLED: import { TrueKeyAnalysis, EntityTierResult } from './trueKeyService';
// DISABLED: import { trueKeyService } from './trueKeyService';
// DISABLED: 
// DISABLED: 
// DISABLED: 
// DISABLED: const openrouter = new OpenAI({
// DISABLED:   baseURL: process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1',
// DISABLED:   apiKey: process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY || '',
// DISABLED: });
// DISABLED: 
// DISABLED: const MODELS = {
// DISABLED:   fast: 'meta-llama/llama-3.3-70b-instruct',
// DISABLED:   search: 'google/gemini-2.0-flash-001',
// DISABLED: };
// DISABLED: 
// DISABLED: const RATE_LIMIT = {
// DISABLED:   callsPerMinute: 10,
// DISABLED:   minDelayMs: 6000,
// DISABLED: };
// DISABLED: 
// DISABLED: const MILESTONE_ISSUES = [1, 25, 50, 75, 100, 150, 200, 250, 300, 400, 500, 600, 700, 800, 900, 1000];
// DISABLED: 
// DISABLED: const KEY_SIGNAL_PATTERNS = {
// DISABLED:   firstAppearance: /first\s*appearance\s*(of\s*)?([^,.\n]+)/i,
// DISABLED:   origin: /origin\s*(of\s*|story\s*(of\s*)?)?([^,.\n]+)/i,
// DISABLED:   death: /death\s*(of\s*)?([^,.\n]+)/i,
// DISABLED:   intro: /intro(ducing|duction)?\s*(of\s*)?([^,.\n]+)/i,
// DISABLED:   debut: /debut\s*(of\s*)?([^,.\n]+)/i,
// DISABLED:   firstFull: /first\s*full\s*appearance\s*(of\s*)?([^,.\n]+)/i,
// DISABLED:   firstCameo: /first\s*cameo\s*(of\s*)?([^,.\n]+)/i,
// DISABLED: };
// DISABLED: 
// DISABLED: export interface BatchJobStatus {
// DISABLED:   id: string;
// DISABLED:   status: 'pending' | 'running' | 'paused' | 'completed' | 'failed';
// DISABLED:   batchSize: number;
// DISABLED:   totalComics: number;
// DISABLED:   processedCount: number;
// DISABLED:   verifiedCount: number;
// DISABLED:   singleSourceCount: number;
// DISABLED:   grailCount: number;
// DISABLED:   majorKeyCount: number;
// DISABLED:   minorKeyCount: number;
// DISABLED:   lastComicId: string | null;
// DISABLED:   lastProcessedId: number | null;
// DISABLED:   errorLog: Array<{ comicId: string; error: string; timestamp: string }>;
// DISABLED:   processingStats: {
// DISABLED:     aiCallCount?: number;
// DISABLED:     averageProcessingTime?: number;
// DISABLED:     startedAt?: string;
// DISABLED:     estimatedCompletion?: string;
// DISABLED:   };
// DISABLED:   startedAt: string | null;
// DISABLED:   pausedAt: string | null;
// DISABLED:   resumedAt: string | null;
// DISABLED:   completedAt: string | null;
// DISABLED:   createdAt: string;
// DISABLED: }
// DISABLED: 
// DISABLED: export interface VerificationResult {
// DISABLED:   sources: string[];
// DISABLED:   confidence: number;
// DISABLED:   isVerified: boolean;
// DISABLED:   needsManualReview: boolean;
// DISABLED:   firstAppearances: string[];
// DISABLED:   isOriginStory: boolean;
// DISABLED:   isMilestoneIssue: boolean;
// DISABLED:   keySignals: string[];
// DISABLED: }
// DISABLED: 
// DISABLED: export interface EnrichedComicData {
// DISABLED:   id: string;
// DISABLED:   title: string;
// DISABLED:   series: string | null;
// DISABLED:   issueNumber: string | null;
// DISABLED:   publisher: string | null;
// DISABLED:   characters: string[] | null;
// DISABLED:   keyReason: string | null;
// DISABLED:   isKey: boolean;
// DISABLED:   coverYear: number | null;
// DISABLED:   currentPrice: number | null;
// DISABLED: }
// DISABLED: 
// DISABLED: class KeyIssueBatchProcessor {
// DISABLED:   private activeJobs: Map<string, { isRunning: boolean; shouldPause: boolean }> = new Map();
// DISABLED:   private aiCallTimestamps: number[] = [];
// DISABLED: 
// DISABLED:   private async enforceRateLimit(): Promise<void> {
// DISABLED:     const now = Date.now();
// DISABLED:     this.aiCallTimestamps = this.aiCallTimestamps.filter(t => now - t < 60000);
// DISABLED:     
// DISABLED:     if (this.aiCallTimestamps.length >= RATE_LIMIT.callsPerMinute) {
// DISABLED:       const oldestCall = this.aiCallTimestamps[0];
// DISABLED:       const waitTime = 60000 - (now - oldestCall) + 100;
// DISABLED:       if (waitTime > 0) {
// DISABLED:         console.log(`⏳ Rate limiting: waiting ${Math.ceil(waitTime / 1000)}s before next AI call`);
// DISABLED:         await new Promise(resolve => setTimeout(resolve, waitTime));
// DISABLED:       }
// DISABLED:       this.aiCallTimestamps.push(Date.now());
// DISABLED:       return;
// DISABLED:     }
// DISABLED:     
// DISABLED:     if (this.aiCallTimestamps.length > 0) {
// DISABLED:       const lastCall = this.aiCallTimestamps[this.aiCallTimestamps.length - 1];
// DISABLED:       const timeSinceLastCall = now - lastCall;
// DISABLED:       if (timeSinceLastCall < RATE_LIMIT.minDelayMs) {
// DISABLED:         await new Promise(resolve => setTimeout(resolve, RATE_LIMIT.minDelayMs - timeSinceLastCall));
// DISABLED:       }
// DISABLED:     }
// DISABLED:     
// DISABLED:     this.aiCallTimestamps.push(Date.now());
// DISABLED:   }
// DISABLED:   
// DISABLED:   private shouldPauseJob(jobId: string): boolean {
// DISABLED:     const jobState = this.activeJobs.get(jobId);
// DISABLED:     return jobState?.shouldPause === true;
// DISABLED:   }
// DISABLED: 
// DISABLED:   private async retryWithBackoff<T>(
// DISABLED:     fn: () => Promise<T>,
// DISABLED:     maxRetries: number = 3,
// DISABLED:     baseDelayMs: number = 1000
// DISABLED:   ): Promise<T> {
// DISABLED:     let lastError: Error | null = null;
// DISABLED:     
// DISABLED:     for (let attempt = 0; attempt <= maxRetries; attempt++) {
// DISABLED:       try {
// DISABLED:         return await fn();
// DISABLED:       } catch (error: any) {
// DISABLED:         lastError = error;
// DISABLED:         if (attempt < maxRetries) {
// DISABLED:           const delay = baseDelayMs * Math.pow(2, attempt);
// DISABLED:           console.log(`⚠️ Retry ${attempt + 1}/${maxRetries} after ${delay}ms: ${error.message}`);
// DISABLED:           await new Promise(resolve => setTimeout(resolve, delay));
// DISABLED:         }
// DISABLED:       }
// DISABLED:     }
// DISABLED:     
// DISABLED:     throw lastError;
// DISABLED:   }
// DISABLED: 
// DISABLED:   private parseKeySignalsFromTitle(title: string | null, keyReason: string | null): {
// DISABLED:     firstAppearances: string[];
// DISABLED:     isOriginStory: boolean;
// DISABLED:     signals: string[];
// DISABLED:   } {
// DISABLED:     const result = {
// DISABLED:       firstAppearances: [] as string[],
// DISABLED:       isOriginStory: false,
// DISABLED:       signals: [] as string[],
// DISABLED:     };
// DISABLED:     
// DISABLED:     const textToSearch = [title, keyReason].filter(Boolean).join(' ');
// DISABLED:     if (!textToSearch) return result;
// DISABLED:     
// DISABLED:     for (const [signalType, pattern] of Object.entries(KEY_SIGNAL_PATTERNS)) {
// DISABLED:       const match = textToSearch.match(pattern);
// DISABLED:       if (match) {
// DISABLED:         const entityName = (match[2] || match[3] || '').trim();
// DISABLED:         if (entityName && entityName.length > 2) {
// DISABLED:           if (signalType === 'origin') {
// DISABLED:             result.isOriginStory = true;
// DISABLED:             result.signals.push(`Origin story: ${entityName}`);
// DISABLED:           } else if (signalType === 'death') {
// DISABLED:             result.signals.push(`Death of: ${entityName}`);
// DISABLED:           } else {
// DISABLED:             result.firstAppearances.push(entityName);
// DISABLED:             result.signals.push(`First appearance: ${entityName}`);
// DISABLED:           }
// DISABLED:         }
// DISABLED:       }
// DISABLED:     }
// DISABLED:     
// DISABLED:     return result;
// DISABLED:   }
// DISABLED: 
// DISABLED:   private isMilestoneIssue(issueNumber: string | null): boolean {
// DISABLED:     if (!issueNumber) return false;
// DISABLED:     const num = parseInt(issueNumber.replace(/\D/g, ''));
// DISABLED:     if (isNaN(num)) return false;
// DISABLED:     return MILESTONE_ISSUES.includes(num) || num === 1;
// DISABLED:   }
// DISABLED: 
// DISABLED:   private async searchForFirstAppearances(
// DISABLED:     title: string,
// DISABLED:     series: string | null,
// DISABLED:     issueNumber: string | null,
// DISABLED:     publisher: string | null
// DISABLED:   ): Promise<{ characters: string[]; source: string }> {
// DISABLED:     try {
// DISABLED:       await this.enforceRateLimit();
// DISABLED:       
// DISABLED:       const searchQuery = `${series || title} #${issueNumber || ''} ${publisher || ''} comic first appearance characters`;
// DISABLED:       
// DISABLED:       const response = await openrouter.chat.completions.create({
// DISABLED:         model: MODELS.search,
// DISABLED:         messages: [
// DISABLED:           {
// DISABLED:             role: 'system',
// DISABLED:             content: `You are a comic book historian. Given a comic issue, identify any notable first appearances of characters, teams, or significant items. Only include confirmed first appearances, not cameos or minor appearances. Respond with JSON only.`
// DISABLED:           },
// DISABLED:           {
// DISABLED:             role: 'user',
// DISABLED:             content: `Identify first appearances in: ${searchQuery}
// DISABLED: 
// DISABLED: Respond with JSON:
// DISABLED: {
// DISABLED:   "firstAppearances": ["Character Name 1", "Character Name 2"],
// DISABLED:   "isConfirmed": true/false,
// DISABLED:   "source": "common knowledge" or "uncertain"
// DISABLED: }`
// DISABLED:           }
// DISABLED:         ],
// DISABLED:         temperature: 0.3,
// DISABLED:         max_tokens: 500,
// DISABLED:       });
// DISABLED:       
// DISABLED:       const content = response.choices[0]?.message?.content || '{}';
// DISABLED:       const cleaned = content.replace(/```json\n?|\n?```/g, '').trim();
// DISABLED:       const parsed = JSON.parse(cleaned);
// DISABLED:       
// DISABLED:       return {
// DISABLED:         characters: parsed.firstAppearances || [],
// DISABLED:         source: parsed.isConfirmed ? 'ai_verified' : 'ai_unconfirmed'
// DISABLED:       };
// DISABLED:     } catch (error) {
// DISABLED:       console.error('Error searching for first appearances:', error);
// DISABLED:       return { characters: [], source: 'error' };
// DISABLED:     }
// DISABLED:   }
// DISABLED: 
// DISABLED:   private async verifyComicData(comic: EnrichedComicData): Promise<VerificationResult> {
// DISABLED:     const sources: string[] = [];
// DISABLED:     const allFirstAppearances: string[] = [];
// DISABLED:     const keySignals: string[] = [];
// DISABLED:     
// DISABLED:     const titleSignals = this.parseKeySignalsFromTitle(comic.title, comic.keyReason);
// DISABLED:     if (titleSignals.firstAppearances.length > 0) {
// DISABLED:       sources.push('title_parsing');
// DISABLED:       allFirstAppearances.push(...titleSignals.firstAppearances);
// DISABLED:       keySignals.push(...titleSignals.signals);
// DISABLED:     }
// DISABLED:     
// DISABLED:     if (titleSignals.isOriginStory) {
// DISABLED:       keySignals.push('Origin story detected');
// DISABLED:     }
// DISABLED:     
// DISABLED:     if (comic.characters && comic.characters.length > 0) {
// DISABLED:       sources.push('database_characters');
// DISABLED:     }
// DISABLED:     
// DISABLED:     if (comic.isKey && comic.keyReason) {
// DISABLED:       sources.push('database_key_flag');
// DISABLED:       keySignals.push(`Database key: ${comic.keyReason}`);
// DISABLED:     }
// DISABLED:     
// DISABLED:     const isMilestone = this.isMilestoneIssue(comic.issueNumber);
// DISABLED:     if (isMilestone) {
// DISABLED:       keySignals.push(`Milestone issue #${comic.issueNumber}`);
// DISABLED:     }
// DISABLED:     
// DISABLED:     if (comic.issueNumber === '1') {
// DISABLED:       sources.push('first_issue');
// DISABLED:       keySignals.push('First issue of series');
// DISABLED:     }
// DISABLED:     
// DISABLED:     if (sources.length < 2 && allFirstAppearances.length > 0) {
// DISABLED:       const searchResult = await this.searchForFirstAppearances(
// DISABLED:         comic.title,
// DISABLED:         comic.series,
// DISABLED:         comic.issueNumber,
// DISABLED:         comic.publisher
// DISABLED:       );
// DISABLED:       
// DISABLED:       if (searchResult.characters.length > 0) {
// DISABLED:         sources.push(searchResult.source);
// DISABLED:         for (const char of searchResult.characters) {
// DISABLED:           if (!allFirstAppearances.includes(char)) {
// DISABLED:             allFirstAppearances.push(char);
// DISABLED:           }
// DISABLED:         }
// DISABLED:       }
// DISABLED:     }
// DISABLED:     
// DISABLED:     const uniqueFirstAppearances = [...new Set(allFirstAppearances)];
// DISABLED:     const sourceCount = sources.length;
// DISABLED:     const isVerified = sourceCount >= 2;
// DISABLED:     const needsManualReview = sourceCount === 1 && (uniqueFirstAppearances.length > 0 || isMilestone);
// DISABLED:     
// DISABLED:     let confidence = 0.3;
// DISABLED:     if (sourceCount >= 3) confidence = 0.95;
// DISABLED:     else if (sourceCount === 2) confidence = 0.80;
// DISABLED:     else if (sourceCount === 1) confidence = 0.55;
// DISABLED:     
// DISABLED:     return {
// DISABLED:       sources,
// DISABLED:       confidence,
// DISABLED:       isVerified,
// DISABLED:       needsManualReview,
// DISABLED:       firstAppearances: uniqueFirstAppearances,
// DISABLED:       isOriginStory: titleSignals.isOriginStory,
// DISABLED:       isMilestoneIssue: isMilestone,
// DISABLED:       keySignals,
// DISABLED:     };
// DISABLED:   }
// DISABLED: 
// DISABLED:   private async updateJobStatus(jobId: string, updates: Partial<BatchJobStatus>): Promise<void> {
// DISABLED:     
// DISABLED:     const dbUpdates: Record<string, any> = { updated_at: new Date().toISOString() };
// DISABLED:     
// DISABLED:     if (updates.status !== undefined) dbUpdates.status = updates.status;
// DISABLED:     if (updates.processedCount !== undefined) dbUpdates.processed_count = updates.processedCount;
// DISABLED:     if (updates.verifiedCount !== undefined) dbUpdates.verified_count = updates.verifiedCount;
// DISABLED:     if (updates.singleSourceCount !== undefined) dbUpdates.single_source_count = updates.singleSourceCount;
// DISABLED:     if (updates.grailCount !== undefined) dbUpdates.grail_count = updates.grailCount;
// DISABLED:     if (updates.majorKeyCount !== undefined) dbUpdates.major_key_count = updates.majorKeyCount;
// DISABLED:     if (updates.minorKeyCount !== undefined) dbUpdates.minor_key_count = updates.minorKeyCount;
// DISABLED:     if (updates.lastComicId !== undefined) dbUpdates.last_comic_id = updates.lastComicId;
// DISABLED:     if (updates.lastProcessedId !== undefined) dbUpdates.last_processed_id = updates.lastProcessedId;
// DISABLED:     if (updates.errorLog !== undefined) dbUpdates.error_log = updates.errorLog;
// DISABLED:     if (updates.processingStats !== undefined) dbUpdates.processing_stats = updates.processingStats;
// DISABLED:     if (updates.startedAt !== undefined) dbUpdates.started_at = updates.startedAt;
// DISABLED:     if (updates.pausedAt !== undefined) dbUpdates.paused_at = updates.pausedAt;
// DISABLED:     if (updates.resumedAt !== undefined) dbUpdates.resumed_at = updates.resumedAt;
// DISABLED:     if (updates.completedAt !== undefined) dbUpdates.completed_at = updates.completedAt;
// DISABLED:     if (updates.totalComics !== undefined) dbUpdates.total_comics = updates.totalComics;
// DISABLED:     
// DISABLED:       .from('key_issue_batch_jobs')
// DISABLED:       .update(dbUpdates)
// DISABLED:       .eq('id', jobId);
// DISABLED:     
// DISABLED:     if (error) {
// DISABLED:       console.error('Error updating job status:', error);
// DISABLED:     }
// DISABLED:   }
// DISABLED: 
// DISABLED:   private async processComic(
// DISABLED:     comic: EnrichedComicData,
// DISABLED:     jobId: string
// DISABLED:   ): Promise<{ analysis: TrueKeyAnalysis | null; verification: VerificationResult }> {
// DISABLED:     const verification = await this.verifyComicData(comic);
// DISABLED:     
// DISABLED:     const combinedFirstAppearances = [
// DISABLED:       ...verification.firstAppearances,
// DISABLED:       ...(comic.characters || []).slice(0, 5),
// DISABLED:     ].filter((v, i, a) => a.indexOf(v) === i);
// DISABLED:     
// DISABLED:     const analysis = await this.retryWithBackoff(async () => {
// DISABLED:       return await trueKeyService.calculateTrueKeyScore(
// DISABLED:         comic.id,
// DISABLED:         comic.title,
// DISABLED:         comic.issueNumber,
// DISABLED:         comic.publisher,
// DISABLED:         combinedFirstAppearances,
// DISABLED:         verification.isOriginStory,
// DISABLED:         verification.isMilestoneIssue,
// DISABLED:         {
// DISABLED:           price: comic.currentPrice || undefined,
// DISABLED:           volume: undefined,
// DISABLED:           watchlistCount: undefined,
// DISABLED:         }
// DISABLED:       );
// DISABLED:     });
// DISABLED:     
// DISABLED:     if (analysis) {
// DISABLED:       await trueKeyService.saveTrueKeyScore(analysis);
// DISABLED:       
// DISABLED:       for (const entity of analysis.franchiseEntities) {
// DISABLED:         if (entity.tier === 'FRANCHISE') {
// DISABLED:           await trueKeyService.saveFranchiseProfile({
// DISABLED:             entityName: entity.name,
// DISABLED:             entityType: entity.type,
// DISABLED:             tier: entity.tier,
// DISABLED:             tierScore: entity.tierScore,
// DISABLED:             reason: `Detected in ${comic.title}`,
// DISABLED:             mediaReach: entity.tierScore,
// DISABLED:             publisher: comic.publisher,
// DISABLED:           });
// DISABLED:         }
// DISABLED:       }
// DISABLED:     }
// DISABLED:     
// DISABLED:     return { analysis, verification };
// DISABLED:   }
// DISABLED: 
// DISABLED:   private async fetchComicsBatch(
// DISABLED:     batchSize: number,
// DISABLED:     afterId: number | null
// DISABLED:   ): Promise<EnrichedComicData[]> {
// DISABLED:     
// DISABLED:       .from('comic_issues')
// DISABLED:       .select('id, title, series, issue_number, publisher, characters, key_reason, is_key, cover_year, current_price')
// DISABLED:       .order('id', { ascending: true })
// DISABLED:       .limit(batchSize);
// DISABLED:     
// DISABLED:     if (afterId !== null) {
// DISABLED:       query = query.gt('id', afterId);
// DISABLED:     }
// DISABLED:     
// DISABLED:     const { data, error } = await query;
// DISABLED:     
// DISABLED:     if (error) {
// DISABLED:       console.error('Error fetching comics batch:', error);
// DISABLED:       return [];
// DISABLED:     }
// DISABLED:     
// DISABLED:     return (data || []).map((comic: any) => ({
// DISABLED:       id: comic.id,
// DISABLED:       title: comic.title || comic.series || 'Unknown',
// DISABLED:       series: comic.series,
// DISABLED:       issueNumber: comic.issue_number,
// DISABLED:       publisher: comic.publisher,
// DISABLED:       characters: comic.characters,
// DISABLED:       keyReason: comic.key_reason,
// DISABLED:       isKey: comic.is_key || false,
// DISABLED:       coverYear: comic.cover_year,
// DISABLED:       currentPrice: comic.current_price ? parseFloat(comic.current_price) : null,
// DISABLED:     }));
// DISABLED:   }
// DISABLED: 
// DISABLED:   private async getTotalComicCount(): Promise<number> {
// DISABLED:     
// DISABLED:       .from('comic_issues')
// DISABLED:       .select('*', { count: 'exact', head: true });
// DISABLED:     
// DISABLED:     if (error) {
// DISABLED:       console.error('Error getting comic count:', error);
// DISABLED:       return 0;
// DISABLED:     }
// DISABLED:     
// DISABLED:     return count || 0;
// DISABLED:   }
// DISABLED: 
// DISABLED:   async startBatchJob(batchSize: number = 50): Promise<string> {
// DISABLED:       throw new Error('Supabase client not initialized');
// DISABLED:     }
// DISABLED:     
// DISABLED:     const clampedBatchSize = Math.max(10, Math.min(100, batchSize));
// DISABLED:     const totalComics = await this.getTotalComicCount();
// DISABLED:     
// DISABLED:       .from('key_issue_batch_jobs')
// DISABLED:       .insert({
// DISABLED:         status: 'running',
// DISABLED:         batch_size: clampedBatchSize,
// DISABLED:         total_comics: totalComics,
// DISABLED:         processed_count: 0,
// DISABLED:         verified_count: 0,
// DISABLED:         single_source_count: 0,
// DISABLED:         grail_count: 0,
// DISABLED:         major_key_count: 0,
// DISABLED:         minor_key_count: 0,
// DISABLED:         error_log: [],
// DISABLED:         processing_stats: { aiCallCount: 0, startedAt: new Date().toISOString() },
// DISABLED:         started_at: new Date().toISOString(),
// DISABLED:       })
// DISABLED:       .select()
// DISABLED:       .single();
// DISABLED:     
// DISABLED:     if (error || !job) {
// DISABLED:       console.error('Error creating batch job:', error);
// DISABLED:       throw new Error('Failed to create batch job');
// DISABLED:     }
// DISABLED:     
// DISABLED:     const jobId = job.id;
// DISABLED:     this.activeJobs.set(jobId, { isRunning: true, shouldPause: false });
// DISABLED:     
// DISABLED:     this.processBatches(jobId, clampedBatchSize).catch(async (err) => {
// DISABLED:       console.error('Batch processing failed:', err);
// DISABLED:       await this.updateJobStatus(jobId, {
// DISABLED:         status: 'failed',
// DISABLED:         errorLog: [{ comicId: 'system', error: err.message, timestamp: new Date().toISOString() }],
// DISABLED:       });
// DISABLED:       this.activeJobs.delete(jobId);
// DISABLED:     });
// DISABLED:     
// DISABLED:     console.log(`🚀 Started batch job ${jobId} with batch size ${clampedBatchSize}, total comics: ${totalComics}`);
// DISABLED:     return jobId;
// DISABLED:   }
// DISABLED: 
// DISABLED:   private async processBatches(jobId: string, batchSize: number): Promise<void> {
// DISABLED:     const jobState = this.activeJobs.get(jobId);
// DISABLED:     if (!jobState) return;
// DISABLED:     
// DISABLED:     let processedCount = 0;
// DISABLED:     let verifiedCount = 0;
// DISABLED:     let singleSourceCount = 0;
// DISABLED:     let grailCount = 0;
// DISABLED:     let majorKeyCount = 0;
// DISABLED:     let minorKeyCount = 0;
// DISABLED:     let lastProcessedId: number | null = null;
// DISABLED:     let lastComicId: string | null = null;
// DISABLED:     const errorLog: Array<{ comicId: string; error: string; timestamp: string }> = [];
// DISABLED:     let aiCallCount = 0;
// DISABLED:     const startTime = Date.now();
// DISABLED:     
// DISABLED:     while (jobState.isRunning && !jobState.shouldPause) {
// DISABLED:       const comics = await this.fetchComicsBatch(batchSize, lastProcessedId);
// DISABLED:       
// DISABLED:       if (comics.length === 0) {
// DISABLED:         console.log(`✅ Batch job ${jobId} completed - no more comics to process`);
// DISABLED:         await this.updateJobStatus(jobId, {
// DISABLED:           status: 'completed',
// DISABLED:           completedAt: new Date().toISOString(),
// DISABLED:           processedCount,
// DISABLED:           verifiedCount,
// DISABLED:           singleSourceCount,
// DISABLED:           grailCount,
// DISABLED:           majorKeyCount,
// DISABLED:           minorKeyCount,
// DISABLED:           lastComicId,
// DISABLED:           lastProcessedId,
// DISABLED:           errorLog,
// DISABLED:           processingStats: {
// DISABLED:             aiCallCount,
// DISABLED:             averageProcessingTime: processedCount > 0 ? (Date.now() - startTime) / processedCount : 0,
// DISABLED:             startedAt: new Date(startTime).toISOString(),
// DISABLED:           },
// DISABLED:         });
// DISABLED:         this.activeJobs.delete(jobId);
// DISABLED:         return;
// DISABLED:       }
// DISABLED:       
// DISABLED:       for (const comic of comics) {
// DISABLED:         if (jobState.shouldPause) {
// DISABLED:           console.log(`⏸️ Batch job ${jobId} pausing at comic ${comic.id}`);
// DISABLED:           await this.updateJobStatus(jobId, {
// DISABLED:             status: 'paused',
// DISABLED:             pausedAt: new Date().toISOString(),
// DISABLED:             processedCount,
// DISABLED:             verifiedCount,
// DISABLED:             singleSourceCount,
// DISABLED:             grailCount,
// DISABLED:             majorKeyCount,
// DISABLED:             minorKeyCount,
// DISABLED:             lastComicId,
// DISABLED:             lastProcessedId,
// DISABLED:             errorLog,
// DISABLED:             processingStats: { aiCallCount, averageProcessingTime: processedCount > 0 ? (Date.now() - startTime) / processedCount : 0 },
// DISABLED:           });
// DISABLED:           return;
// DISABLED:         }
// DISABLED:         
// DISABLED:         try {
// DISABLED:           const { analysis, verification } = await this.processComic(comic, jobId);
// DISABLED:           aiCallCount++;
// DISABLED:           processedCount++;
// DISABLED:           
// DISABLED:           if (verification.isVerified) {
// DISABLED:             verifiedCount++;
// DISABLED:           } else if (verification.needsManualReview) {
// DISABLED:             singleSourceCount++;
// DISABLED:           }
// DISABLED:           
// DISABLED:           if (analysis) {
// DISABLED:             if (analysis.keyClassification === 'GRAIL') grailCount++;
// DISABLED:             else if (analysis.keyClassification === 'MAJOR_KEY') majorKeyCount++;
// DISABLED:             else if (analysis.keyClassification === 'MINOR_KEY') minorKeyCount++;
// DISABLED:           }
// DISABLED:           
// DISABLED:           lastComicId = comic.id;
// DISABLED:           lastProcessedId = parseInt(comic.id) || null;
// DISABLED:           
// DISABLED:           if (processedCount % 10 === 0) {
// DISABLED:             console.log(`📊 Job ${jobId}: ${processedCount} processed, ${verifiedCount} verified, ${grailCount} grails, ${majorKeyCount} major keys`);
// DISABLED:             await this.updateJobStatus(jobId, {
// DISABLED:               processedCount,
// DISABLED:               verifiedCount,
// DISABLED:               singleSourceCount,
// DISABLED:               grailCount,
// DISABLED:               majorKeyCount,
// DISABLED:               minorKeyCount,
// DISABLED:               lastComicId,
// DISABLED:               lastProcessedId,
// DISABLED:               processingStats: {
// DISABLED:                 aiCallCount,
// DISABLED:                 averageProcessingTime: processedCount > 0 ? (Date.now() - startTime) / processedCount : 0,
// DISABLED:               },
// DISABLED:             });
// DISABLED:           }
// DISABLED:         } catch (error: any) {
// DISABLED:           console.error(`Error processing comic ${comic.id}:`, error);
// DISABLED:           errorLog.push({
// DISABLED:             comicId: comic.id,
// DISABLED:             error: error.message || 'Unknown error',
// DISABLED:             timestamp: new Date().toISOString(),
// DISABLED:           });
// DISABLED:           
// DISABLED:           if (errorLog.length > 100) {
// DISABLED:             errorLog.shift();
// DISABLED:           }
// DISABLED:           
// DISABLED:           processedCount++;
// DISABLED:           lastComicId = comic.id;
// DISABLED:           lastProcessedId = parseInt(comic.id) || null;
// DISABLED:         }
// DISABLED:       }
// DISABLED:     }
// DISABLED:   }
// DISABLED: 
// DISABLED:   async getJobStatus(jobId: string): Promise<BatchJobStatus | null> {
// DISABLED:     
// DISABLED:       .from('key_issue_batch_jobs')
// DISABLED:       .select('*')
// DISABLED:       .eq('id', jobId)
// DISABLED:       .single();
// DISABLED:     
// DISABLED:     if (error || !data) {
// DISABLED:       console.error('Error fetching job status:', error);
// DISABLED:       return null;
// DISABLED:     }
// DISABLED:     
// DISABLED:     return {
// DISABLED:       id: data.id,
// DISABLED:       status: data.status,
// DISABLED:       batchSize: data.batch_size,
// DISABLED:       totalComics: data.total_comics,
// DISABLED:       processedCount: data.processed_count,
// DISABLED:       verifiedCount: data.verified_count,
// DISABLED:       singleSourceCount: data.single_source_count,
// DISABLED:       grailCount: data.grail_count,
// DISABLED:       majorKeyCount: data.major_key_count,
// DISABLED:       minorKeyCount: data.minor_key_count,
// DISABLED:       lastComicId: data.last_comic_id,
// DISABLED:       lastProcessedId: data.last_processed_id,
// DISABLED:       errorLog: data.error_log || [],
// DISABLED:       processingStats: data.processing_stats || {},
// DISABLED:       startedAt: data.started_at,
// DISABLED:       pausedAt: data.paused_at,
// DISABLED:       resumedAt: data.resumed_at,
// DISABLED:       completedAt: data.completed_at,
// DISABLED:       createdAt: data.created_at,
// DISABLED:     };
// DISABLED:   }
// DISABLED: 
// DISABLED:   async pauseJob(jobId: string): Promise<boolean> {
// DISABLED:     const jobState = this.activeJobs.get(jobId);
// DISABLED:     if (!jobState || !jobState.isRunning) {
// DISABLED:       console.log(`Job ${jobId} is not running`);
// DISABLED:       return false;
// DISABLED:     }
// DISABLED:     
// DISABLED:     jobState.shouldPause = true;
// DISABLED:     console.log(`⏸️ Signaled pause for job ${jobId}`);
// DISABLED:     return true;
// DISABLED:   }
// DISABLED: 
// DISABLED:   async resumeJob(jobId: string): Promise<boolean> {
// DISABLED:     
// DISABLED:     const status = await this.getJobStatus(jobId);
// DISABLED:     if (!status || status.status !== 'paused') {
// DISABLED:       console.log(`Job ${jobId} is not paused, current status: ${status?.status}`);
// DISABLED:       return false;
// DISABLED:     }
// DISABLED:     
// DISABLED:     await this.updateJobStatus(jobId, {
// DISABLED:       status: 'running',
// DISABLED:       resumedAt: new Date().toISOString(),
// DISABLED:     });
// DISABLED:     
// DISABLED:     this.activeJobs.set(jobId, { isRunning: true, shouldPause: false });
// DISABLED:     
// DISABLED:     const batchSize = status.batchSize || 50;
// DISABLED:     
// DISABLED:     this.processBatchesFromResume(jobId, batchSize, status.lastProcessedId).catch(async (err) => {
// DISABLED:       console.error('Resume processing failed:', err);
// DISABLED:       await this.updateJobStatus(jobId, {
// DISABLED:         status: 'failed',
// DISABLED:         errorLog: [...(status.errorLog || []), { comicId: 'system', error: err.message, timestamp: new Date().toISOString() }],
// DISABLED:       });
// DISABLED:       this.activeJobs.delete(jobId);
// DISABLED:     });
// DISABLED:     
// DISABLED:     console.log(`▶️ Resumed job ${jobId} from comic ID ${status.lastProcessedId}`);
// DISABLED:     return true;
// DISABLED:   }
// DISABLED: 
// DISABLED:   private async processBatchesFromResume(jobId: string, batchSize: number, lastProcessedId: number | null): Promise<void> {
// DISABLED:     const jobState = this.activeJobs.get(jobId);
// DISABLED:     if (!jobState) return;
// DISABLED:     
// DISABLED:     const existingStatus = await this.getJobStatus(jobId);
// DISABLED:     let processedCount = existingStatus?.processedCount || 0;
// DISABLED:     let verifiedCount = existingStatus?.verifiedCount || 0;
// DISABLED:     let singleSourceCount = existingStatus?.singleSourceCount || 0;
// DISABLED:     let grailCount = existingStatus?.grailCount || 0;
// DISABLED:     let majorKeyCount = existingStatus?.majorKeyCount || 0;
// DISABLED:     let minorKeyCount = existingStatus?.minorKeyCount || 0;
// DISABLED:     let currentLastProcessedId = lastProcessedId;
// DISABLED:     let lastComicId = existingStatus?.lastComicId || null;
// DISABLED:     const errorLog = existingStatus?.errorLog || [];
// DISABLED:     let aiCallCount = existingStatus?.processingStats?.aiCallCount || 0;
// DISABLED:     const startTime = Date.now();
// DISABLED:     
// DISABLED:     while (jobState.isRunning && !jobState.shouldPause) {
// DISABLED:       const comics = await this.fetchComicsBatch(batchSize, currentLastProcessedId);
// DISABLED:       
// DISABLED:       if (comics.length === 0) {
// DISABLED:         console.log(`✅ Resumed batch job ${jobId} completed - no more comics to process`);
// DISABLED:         await this.updateJobStatus(jobId, {
// DISABLED:           status: 'completed',
// DISABLED:           completedAt: new Date().toISOString(),
// DISABLED:           processedCount,
// DISABLED:           verifiedCount,
// DISABLED:           singleSourceCount,
// DISABLED:           grailCount,
// DISABLED:           majorKeyCount,
// DISABLED:           minorKeyCount,
// DISABLED:           lastComicId,
// DISABLED:           lastProcessedId: currentLastProcessedId,
// DISABLED:           errorLog,
// DISABLED:         });
// DISABLED:         this.activeJobs.delete(jobId);
// DISABLED:         return;
// DISABLED:       }
// DISABLED:       
// DISABLED:       for (const comic of comics) {
// DISABLED:         if (jobState.shouldPause) {
// DISABLED:           console.log(`⏸️ Batch job ${jobId} pausing at comic ${comic.id}`);
// DISABLED:           await this.updateJobStatus(jobId, {
// DISABLED:             status: 'paused',
// DISABLED:             pausedAt: new Date().toISOString(),
// DISABLED:             processedCount,
// DISABLED:             verifiedCount,
// DISABLED:             singleSourceCount,
// DISABLED:             grailCount,
// DISABLED:             majorKeyCount,
// DISABLED:             minorKeyCount,
// DISABLED:             lastComicId,
// DISABLED:             lastProcessedId: currentLastProcessedId,
// DISABLED:             errorLog,
// DISABLED:           });
// DISABLED:           return;
// DISABLED:         }
// DISABLED:         
// DISABLED:         try {
// DISABLED:           const { analysis, verification } = await this.processComic(comic, jobId);
// DISABLED:           aiCallCount++;
// DISABLED:           processedCount++;
// DISABLED:           
// DISABLED:           if (verification.isVerified) {
// DISABLED:             verifiedCount++;
// DISABLED:           } else if (verification.needsManualReview) {
// DISABLED:             singleSourceCount++;
// DISABLED:           }
// DISABLED:           
// DISABLED:           if (analysis) {
// DISABLED:             if (analysis.keyClassification === 'GRAIL') grailCount++;
// DISABLED:             else if (analysis.keyClassification === 'MAJOR_KEY') majorKeyCount++;
// DISABLED:             else if (analysis.keyClassification === 'MINOR_KEY') minorKeyCount++;
// DISABLED:           }
// DISABLED:           
// DISABLED:           lastComicId = comic.id;
// DISABLED:           currentLastProcessedId = parseInt(comic.id) || null;
// DISABLED:           
// DISABLED:           if (processedCount % 10 === 0) {
// DISABLED:             console.log(`📊 Job ${jobId}: ${processedCount} processed, ${verifiedCount} verified`);
// DISABLED:             await this.updateJobStatus(jobId, {
// DISABLED:               processedCount,
// DISABLED:               verifiedCount,
// DISABLED:               singleSourceCount,
// DISABLED:               grailCount,
// DISABLED:               majorKeyCount,
// DISABLED:               minorKeyCount,
// DISABLED:               lastComicId,
// DISABLED:               lastProcessedId: currentLastProcessedId,
// DISABLED:               processingStats: { aiCallCount },
// DISABLED:             });
// DISABLED:           }
// DISABLED:         } catch (error: any) {
// DISABLED:           console.error(`Error processing comic ${comic.id}:`, error);
// DISABLED:           errorLog.push({
// DISABLED:             comicId: comic.id,
// DISABLED:             error: error.message || 'Unknown error',
// DISABLED:             timestamp: new Date().toISOString(),
// DISABLED:           });
// DISABLED:           
// DISABLED:           if (errorLog.length > 100) {
// DISABLED:             errorLog.shift();
// DISABLED:           }
// DISABLED:           
// DISABLED:           processedCount++;
// DISABLED:           lastComicId = comic.id;
// DISABLED:           currentLastProcessedId = parseInt(comic.id) || null;
// DISABLED:         }
// DISABLED:       }
// DISABLED:     }
// DISABLED:   }
// DISABLED: 
// DISABLED:   async listJobs(limit: number = 20): Promise<BatchJobStatus[]> {
// DISABLED:     
// DISABLED:       .from('key_issue_batch_jobs')
// DISABLED:       .select('*')
// DISABLED:       .order('created_at', { ascending: false })
// DISABLED:       .limit(limit);
// DISABLED:     
// DISABLED:     if (error || !data) {
// DISABLED:       console.error('Error listing jobs:', error);
// DISABLED:       return [];
// DISABLED:     }
// DISABLED:     
// DISABLED:     return data.map((job: any) => ({
// DISABLED:       id: job.id,
// DISABLED:       status: job.status,
// DISABLED:       batchSize: job.batch_size,
// DISABLED:       totalComics: job.total_comics,
// DISABLED:       processedCount: job.processed_count,
// DISABLED:       verifiedCount: job.verified_count,
// DISABLED:       singleSourceCount: job.single_source_count,
// DISABLED:       grailCount: job.grail_count,
// DISABLED:       majorKeyCount: job.major_key_count,
// DISABLED:       minorKeyCount: job.minor_key_count,
// DISABLED:       lastComicId: job.last_comic_id,
// DISABLED:       lastProcessedId: job.last_processed_id,
// DISABLED:       errorLog: job.error_log || [],
// DISABLED:       processingStats: job.processing_stats || {},
// DISABLED:       startedAt: job.started_at,
// DISABLED:       pausedAt: job.paused_at,
// DISABLED:       resumedAt: job.resumed_at,
// DISABLED:       completedAt: job.completed_at,
// DISABLED:       createdAt: job.created_at,
// DISABLED:     }));
// DISABLED:   }
// DISABLED: 
// DISABLED:   async cancelJob(jobId: string): Promise<boolean> {
// DISABLED:     const jobState = this.activeJobs.get(jobId);
// DISABLED:     if (jobState) {
// DISABLED:       jobState.isRunning = false;
// DISABLED:       jobState.shouldPause = true;
// DISABLED:       this.activeJobs.delete(jobId);
// DISABLED:     }
// DISABLED:     
// DISABLED:     await this.updateJobStatus(jobId, {
// DISABLED:       status: 'failed',
// DISABLED:       errorLog: [{ comicId: 'system', error: 'Job cancelled by user', timestamp: new Date().toISOString() }],
// DISABLED:     });
// DISABLED:     
// DISABLED:     console.log(`❌ Cancelled job ${jobId}`);
// DISABLED:     return true;
// DISABLED:   }
// DISABLED: }
// DISABLED: 
// DISABLED: export const keyIssueBatchProcessor = new KeyIssueBatchProcessor();
// DISABLED: export default KeyIssueBatchProcessor;
