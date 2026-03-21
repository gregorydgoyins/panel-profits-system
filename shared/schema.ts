import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, timestamp, boolean, jsonb, index, real, pgEnum, uuid, numeric, date, uniqueIndex, serial } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// ============================================================================
// PANEL PROFITS - CLEAN SLATE SCHEMA
// Only real data, no placeholders, no fake tickers
// ============================================================================

// Comic Book Era Definitions
export const COMIC_ERAS = [
  { name: 'Golden Age', startYear: 1938, endYear: 1956, description: 'Superman, Batman origins' },
  { name: 'Silver Age', startYear: 1956, endYear: 1970, description: 'Marvel renaissance, Spider-Man debut' },
  { name: 'Bronze Age', startYear: 1970, endYear: 1985, description: 'Darker themes, social issues' },
  { name: 'Copper Age', startYear: 1985, endYear: 1991, description: 'Watchmen, Dark Knight Returns' },
  { name: 'Independent Age', startYear: 1992, endYear: 2000, description: 'Image Comics, creator-owned boom' },
  { name: 'Modern Age', startYear: 2000, endYear: 2011, description: 'Ultimate Marvel, digital transition' },
  { name: 'Post-Modern Age', startYear: 2011, endYear: new Date().getFullYear(), description: 'DC New 52, digital acceleration' },
] as const;

export function getComicEra(year: number): string {
  for (const era of COMIC_ERAS) {
    if (year >= era.startYear && year <= era.endYear) {
      return era.name;
    }
  }
  return 'Unknown Era';
}

// ============================================================================
// AUTH TABLES (Required for Replit Auth - DO NOT DELETE)
// ============================================================================

export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: varchar("username").notNull().unique(),
  password: text("password"),
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  subscriptionTier: text("subscription_tier").notNull().default("free"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ============================================================================
// GOLDEN AGE COMICS - THE ONLY COMIC TABLE
// Status flow: pending → ingested → verified → enriched → certified
// ============================================================================

export type ComicStatus = 'pending' | 'ingested' | 'verified' | 'enriched' | 'certified' | 'failed';

export const goldenAgeComics = pgTable("golden_age_comics", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  
  // PRIMARY DATA (from Ingestion Bot)
  publisher: varchar("publisher", { length: 255 }).notNull(),
  series: varchar("series", { length: 500 }).notNull(),
  title: varchar("title", { length: 500 }),
  issueNumber: varchar("issue_number", { length: 50 }).notNull(),
  coverYear: integer("cover_year"),
  
  // VARIANT INFO
  variantType: varchar("variant_type", { length: 100 }), // 'cover_variant', 'price_variant', 'newsstand', etc.
  variantDescription: text("variant_description"),
  
  // STATUS TRACKING
  status: varchar("status", { length: 50 }).notNull().default("pending"),
  // pending: just created
  // ingested: AI bot found it
  // verified: 3-source verification passed
  // enriched: metadata + cover added
  // certified: final QA passed, ready for display
  // failed: verification failed
  
  // VERIFICATION DATA
  verificationScore: integer("verification_score"), // 0-100 confidence
  verificationSources: jsonb("verification_sources"), // [{source: 'GCD', matched: true}, ...]
  verifiedAt: timestamp("verified_at"),
  
  // METADATA (filled by Metadata Bot AFTER verification)
  writer: varchar("writer", { length: 500 }),
  editor: varchar("editor", { length: 500 }),
  penciler: varchar("penciler", { length: 500 }),
  inker: varchar("inker", { length: 500 }),
  coverArtist: varchar("cover_artist", { length: 500 }),
  colorist: varchar("colorist", { length: 500 }),
  letterer: varchar("letterer", { length: 500 }),
  
  // COVER (filled by Metadata Bot)
  coverUrl: text("cover_url"),
  coverSource: varchar("cover_source", { length: 100 }), // 'gcd', 'locg', 'archive', etc.
  coverVerified: boolean("cover_verified").default(false),
  
  // PROVENANCE (audit trail)
  ingestionSource: varchar("ingestion_source", { length: 100 }), // 'openrouter', 'poe', etc.
  ingestionPrompt: text("ingestion_prompt"), // the AI prompt used
  rawAiResponse: jsonb("raw_ai_response"), // original AI response
  sourceUrls: jsonb("source_urls"), // URLs used for verification
  
  // FINAL QA
  certifiedAt: timestamp("certified_at"),
  certifiedBy: varchar("certified_by", { length: 100 }), // 'qa_bot_v1'
  qaScore: integer("qa_score"), // final quality score
  
  // TIMESTAMPS
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_golden_age_publisher").on(table.publisher),
  index("idx_golden_age_series").on(table.series),
  index("idx_golden_age_status").on(table.status),
  index("idx_golden_age_year").on(table.coverYear),
]);

// ============================================================================
// BOT JOB TRACKING
// ============================================================================

export const botJobs = pgTable("bot_jobs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  
  botType: varchar("bot_type", { length: 50 }).notNull(), // 'ingestion', 'verification', 'metadata', 'qa'
  status: varchar("status", { length: 50 }).notNull().default("pending"), // 'pending', 'running', 'completed', 'failed'
  
  // Job parameters
  targetEra: varchar("target_era", { length: 50 }),
  targetPublisher: varchar("target_publisher", { length: 255 }),
  targetYear: integer("target_year"),
  
  // Progress
  totalItems: integer("total_items").default(0),
  processedItems: integer("processed_items").default(0),
  successItems: integer("success_items").default(0),
  failedItems: integer("failed_items").default(0),
  
  // Timing
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
  
  // Error tracking
  lastError: text("last_error"),
  errorCount: integer("error_count").default(0),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ============================================================================
// DISPLAY TABLE (read-only view of certified comics for frontend)
// ============================================================================

export const displayComics = pgTable("display_comics", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  
  // Reference to source
  goldenAgeComicId: varchar("golden_age_comic_id").references(() => goldenAgeComics.id),
  
  // Display fields (denormalized for fast reads)
  publisher: varchar("publisher", { length: 255 }).notNull(),
  series: varchar("series", { length: 500 }).notNull(),
  title: varchar("title", { length: 500 }),
  issueNumber: varchar("issue_number", { length: 50 }).notNull(),
  displayName: varchar("display_name", { length: 600 }), // "Action Comics #1"
  
  coverYear: integer("cover_year"),
  era: varchar("era", { length: 50 }).default("Golden Age"),
  
  // Cover
  coverUrl: text("cover_url"),
  hasCover: boolean("has_cover").default(false),
  
  // Creators
  writer: varchar("writer", { length: 500 }),
  penciler: varchar("penciler", { length: 500 }),
  coverArtist: varchar("cover_artist", { length: 500 }),
  
  // Quality score
  qaScore: integer("qa_score"),
  
  // Rotation tracking
  lastDisplayed: timestamp("last_displayed"),
  displayCount: integer("display_count").default(0),
  
  createdAt: timestamp("created_at").defaultNow(),
});

// ============================================================================
// MANIFEST STAGING TABLES - For comprehensive data discovery
// ============================================================================

// Master list of ALL Golden Age publishers (AI-discovered + verified)
export const manifestPublishers = pgTable("manifest_publishers", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name", { length: 255 }).notNull().unique(),
  aliases: jsonb("aliases"), // ['Timely', 'Atlas', 'Marvel'] for Marvel
  country: varchar("country", { length: 100 }).default("USA"),
  foundedYear: integer("founded_year"),
  defunctYear: integer("defunct_year"),
  era: varchar("era", { length: 50 }).default("Golden Age"),
  
  // Discovery & Verification
  discoveredBy: varchar("discovered_by", { length: 100 }), // 'openrouter', 'kaggle', 'lonestar', 'gcd'
  verifiedSources: jsonb("verified_sources"), // [{source: 'gcd', url: '...', matchedAt: '...'}]
  verificationScore: integer("verification_score").default(0), // 0-100
  isVerified: boolean("is_verified").default(false), // requires 2+ source matches
  
  // Stats
  seriesCount: integer("series_count").default(0),
  issueCount: integer("issue_count").default(0),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_manifest_pub_name").on(table.name),
  index("idx_manifest_pub_verified").on(table.isVerified),
]);

// Master list of ALL Golden Age series
export const manifestSeries = pgTable("manifest_series", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  publisherId: varchar("publisher_id").references(() => manifestPublishers.id),
  publisherName: varchar("publisher_name", { length: 255 }).notNull(),
  
  name: varchar("name", { length: 500 }).notNull(),
  aliases: jsonb("aliases"), // alternate titles
  startYear: integer("start_year"),
  endYear: integer("end_year"),
  issueCount: integer("issue_count").default(0),
  
  // Discovery & Verification
  discoveredBy: varchar("discovered_by", { length: 100 }),
  verifiedSources: jsonb("verified_sources"),
  verificationScore: integer("verification_score").default(0),
  isVerified: boolean("is_verified").default(false),
  
  // Scraping state
  lastScrapedAt: timestamp("last_scraped_at"),
  scrapedIssueCount: integer("scraped_issue_count").default(0),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_manifest_series_pub").on(table.publisherId),
  index("idx_manifest_series_name").on(table.name),
  index("idx_manifest_series_verified").on(table.isVerified),
]);

// Raw source data - captures everything before verification
export const rawSourceData = pgTable("raw_source_data", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  
  source: varchar("source", { length: 100 }).notNull(), // 'kaggle', 'lonestar', 'gcd', 'openrouter', 'archive'
  sourceUrl: text("source_url"),
  
  // Raw data
  publisher: varchar("publisher", { length: 255 }),
  series: varchar("series", { length: 500 }),
  issueNumber: varchar("issue_number", { length: 50 }),
  year: integer("year"),
  rawData: jsonb("raw_data"), // full scraped record
  
  // Processing state
  processed: boolean("processed").default(false),
  matchedToManifest: boolean("matched_to_manifest").default(false),
  manifestComicId: varchar("manifest_comic_id"),
  
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_raw_source").on(table.source),
  index("idx_raw_processed").on(table.processed),
]);

// Discovery jobs - tracks AI discovery sessions
export const discoveryJobs = pgTable("discovery_jobs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  
  jobType: varchar("job_type", { length: 50 }).notNull(), // 'publisher_discovery', 'series_discovery', 'issue_scrape'
  targetSource: varchar("target_source", { length: 100 }), // 'lonestar', 'gcd', 'openrouter'
  targetPublisher: varchar("target_publisher", { length: 255 }),
  targetSeries: varchar("target_series", { length: 500 }),
  
  status: varchar("status", { length: 50 }).notNull().default("pending"), // pending, running, completed, failed
  
  // Progress
  itemsDiscovered: integer("items_discovered").default(0),
  itemsVerified: integer("items_verified").default(0),
  
  // AI prompts and responses (for OpenRouter jobs)
  aiPrompt: text("ai_prompt"),
  aiResponse: jsonb("ai_response"),
  
  // Timing
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
  lastError: text("last_error"),
  
  createdAt: timestamp("created_at").defaultNow(),
});

// ============================================================================
// P.P.I.B. - PANEL PROFITS INTELLIGENCE BUREAU
// News does NOT move prices. It affects liquidity/volatility via event engine.
// All stories must be sourced, timestamped, and attributable.
// ============================================================================

// Source types for intelligence gathering
export type PpibSourceType = 'institutional' | 'indie' | 'foreign' | 'long_tail' | 'corporate' | 'entertainment';
export type PpibSourceReliability = 'verified' | 'trusted' | 'unverified' | 'suspect';

export const ppibSources = pgTable("ppib_sources", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  
  // Source identity
  name: varchar("name", { length: 255 }).notNull(),
  url: text("url").notNull(),
  feedUrl: text("feed_url"), // RSS/Atom feed URL if available
  feedType: varchar("feed_type", { length: 50 }), // 'rss', 'atom', 'json_api', 'scrape'
  
  // Classification
  sourceType: varchar("source_type", { length: 50 }).notNull(), // institutional, indie, foreign, long_tail
  category: varchar("category", { length: 100 }), // comic_news, entertainment, publisher, creator
  region: varchar("region", { length: 100 }).default("USA"),
  language: varchar("language", { length: 10 }).default("en"),
  
  // Reliability scoring (Manhattan Objectivity Protocol)
  reliability: varchar("reliability", { length: 50 }).default("unverified"),
  historicalPromiseRatio: integer("historical_promise_ratio").default(50), // 0-100, tracks announcements that materialized
  totalAnnouncements: integer("total_announcements").default(0),
  deliveredAnnouncements: integer("delivered_announcements").default(0),
  
  // Polling configuration
  pollingTier: varchar("polling_tier", { length: 20 }).default("standard"), // 'high_priority', 'standard', 'long_tail'
  pollingIntervalMinutes: integer("polling_interval_minutes").default(60),
  lastPolledAt: timestamp("last_polled_at"),
  lastSuccessAt: timestamp("last_success_at"),
  consecutiveFailures: integer("consecutive_failures").default(0),
  
  // Status
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_ppib_sources_type").on(table.sourceType),
  index("idx_ppib_sources_active").on(table.isActive),
  index("idx_ppib_sources_polling").on(table.pollingTier),
]);

// Temporal certainty tracking
export type TemporalCertainty = 'rumor' | 'announced' | 'confirmed' | 'in_production' | 'completed' | 'cancelled' | 'delayed';

// Cascade potential classification
export type CascadePotential = 'isolated' | 'phase_trigger' | 'market_mover';

// Controversy types for Comedian's Paradox
export type ControversyType = 'creative' | 'political' | 'legal' | 'financial' | 'ethical' | 'none';

// Historical resolution patterns
export type ResolutionPattern = 'fades' | 'escalates' | 'cultifies' | 'rehabilitates' | 'unknown';

// Signal classes for ticker headline grammar (LOCKED)
export type SignalClass = 'RUMOR' | 'ANNOUNCED' | 'CONFIRMED' | 'CONTROVERSY' | 'CASCADE' | 'RESOLUTION' | 'HISTORICAL';

// Story types for decay half-life calculation (LOCKED)
export type StoryType = 'rumor' | 'announcement' | 'confirmed_event' | 'structural_change' | 'historical_archive';

export const ppibStories = pgTable("ppib_stories", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  
  // Source attribution (REQUIRED - no anonymous stories)
  sourceId: varchar("source_id").references(() => ppibSources.id).notNull(),
  sourceName: varchar("source_name", { length: 255 }).notNull(), // denormalized for speed
  sourceUrl: text("source_url"), // direct link to story
  
  // Core content
  headline: varchar("headline", { length: 500 }).notNull(),
  normalizedSummary: text("normalized_summary"), // non-editorial summary
  fullTextReference: text("full_text_reference"), // hash or URL to full text
  
  // Timestamps
  publishedAt: timestamp("published_at").notNull(),
  ingestedAt: timestamp("ingested_at").defaultNow(),
  
  // Classification
  language: varchar("language", { length: 10 }).default("en"),
  regions: jsonb("regions"), // ['USA', 'UK', 'Japan']
  
  // Event classification (feeds Event Engine - but does NOT trigger trades)
  eventType: varchar("event_type", { length: 100 }), // 'film_announcement', 'casting', 'new_series', etc.
  eventSubtype: varchar("event_subtype", { length: 100 }),
  
  // Rorschach Layer - Sentiment Decomposition
  // Who benefits, who bleeds, what's uncertain
  sentimentPolarity: integer("sentiment_polarity"), // -100 to +100
  affectedTickers: jsonb("affected_tickers"), // ['CHR-SPDR', 'FRN-XMEN', 'ETF-MRVL']
  winnerTickers: jsonb("winner_tickers"), // assets that benefit
  loserTickers: jsonb("loser_tickers"), // assets that may suffer
  uncertaintyZoneTickers: jsonb("uncertainty_zone_tickers"), // could go either way
  
  // Comedian's Paradox - Controversy Calculus
  controversyType: varchar("controversy_type", { length: 50 }).default("none"),
  controversySeverity: integer("controversy_severity"), // 0-100
  historicalResolutionPattern: varchar("historical_resolution_pattern", { length: 50 }),
  
  // Manhattan Objectivity Protocol - Temporal tracking
  temporalCertainty: varchar("temporal_certainty", { length: 50 }).default("announced"),
  announcementDeadline: timestamp("announcement_deadline"), // when should this materialize?
  
  // Ozymandias Cascade Detection
  cascadePotential: varchar("cascade_potential", { length: 50 }).default("isolated"),
  cascadeClusterId: varchar("cascade_cluster_id"), // links related stories
  
  // Confidence scoring
  confidenceScore: integer("confidence_score").default(50), // 0-100, source reliability
  
  // Processing state
  isProcessed: boolean("is_processed").default(false),
  processedAt: timestamp("processed_at"),
  
  // Signal Classification (LOCKED - Phase 2)
  signalClass: varchar("signal_class", { length: 20 }).default("ANNOUNCED"), // RUMOR, ANNOUNCED, CONFIRMED, CONTROVERSY, CASCADE, RESOLUTION, HISTORICAL
  storyType: varchar("story_type", { length: 50 }).default("announcement"), // rumor, announcement, confirmed_event, structural_change, historical_archive
  
  // Relevance Decay System (LOCKED - Phase 2)
  relevanceScore: integer("relevance_score").default(100), // 0-100, decays over time based on storyType half-life
  relevanceHalfLifeHours: integer("relevance_half_life_hours"), // calculated from storyType (rumor=12-24h, announcement=72-168h, etc.)
  lastRelevanceCalculation: timestamp("last_relevance_calculation"),
  reinforcementCount: integer("reinforcement_count").default(0), // how many corroborating stories
  maxRelevanceCap: integer("max_relevance_cap").default(100), // original relevance cap, cannot be exceeded
  
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_ppib_stories_source").on(table.sourceId),
  index("idx_ppib_stories_published").on(table.publishedAt),
  index("idx_ppib_stories_event").on(table.eventType),
  index("idx_ppib_stories_cascade").on(table.cascadeClusterId),
  index("idx_ppib_stories_processed").on(table.isProcessed),
  index("idx_ppib_stories_signal").on(table.signalClass),
  index("idx_ppib_stories_relevance").on(table.relevanceScore),
]);

// Entity mentions - links stories to assets, publishers, creators, characters
// PHASE 2: Enhanced with confidence-aware resolution and cascade eligibility
export const ppibStoryEntities = pgTable("ppib_story_entities", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  storyId: varchar("story_id").references(() => ppibStories.id).notNull(),
  
  // Entity type and reference
  entityType: varchar("entity_type", { length: 50 }).notNull(), // 'publisher', 'creator', 'character', 'franchise', 'asset', 'series'
  entityName: varchar("entity_name", { length: 255 }).notNull(),
  entityTicker: varchar("entity_ticker", { length: 50 }), // canonical ticker if tradeable
  
  // Mention context
  mentionType: varchar("mention_type", { length: 50 }), // 'primary', 'secondary', 'mentioned'
  sentimentImpact: integer("sentiment_impact"), // -100 to +100 for this entity (Phase 3: Rorschach Layer)
  
  // Phase 2: Confidence-Aware Resolution (LOCKED)
  matchConfidence: integer("match_confidence").default(50).notNull(), // 0-100, how sure we are this is the right entity
  matchMethod: varchar("match_method", { length: 50 }), // 'exact_title', 'partial_title', 'character_name', 'publisher_name', 'contextual', 'ambiguous'
  matchContext: varchar("match_context", { length: 500 }), // The text snippet that triggered the match
  
  // Phase 2: Cascade Eligibility (LOCKED - confidence >= 60 required)
  cascadeEligible: boolean("cascade_eligible").default(false).notNull(), // Only true if matchConfidence >= 60
  
  // Phase 2: Ambiguity Preservation (LOCKED)
  ambiguityNotes: text("ambiguity_notes"), // Preserved explanation if match is uncertain
  
  // Resolution tracking
  isResolved: boolean("is_resolved").default(false), // True if matched to canonical asset in database
  resolvedTickerId: varchar("resolved_ticker_id", { length: 50 }), // Final canonical ticker after resolution
  resolvedAt: timestamp("resolved_at"),
  
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_ppib_entities_story").on(table.storyId),
  index("idx_ppib_entities_type").on(table.entityType),
  index("idx_ppib_entities_ticker").on(table.entityTicker),
  index("idx_ppib_entities_confidence").on(table.matchConfidence),
  index("idx_ppib_entities_cascade").on(table.cascadeEligible),
]);

// Cascade clusters - groups of related stories forming market events
export const ppibCascades = pgTable("ppib_cascades", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  
  // Cluster identity
  name: varchar("name", { length: 255 }), // "Spider-Man 4 Announcement Cascade"
  
  // Lifecycle
  phase: varchar("phase", { length: 50 }).notNull().default("forming"), // 'forming', 'active', 'peaked', 'decaying', 'resolved'
  cascadePotential: varchar("cascade_potential", { length: 50 }).default("isolated"),
  
  // Affected assets
  primaryTickers: jsonb("primary_tickers"), // most affected
  secondaryTickers: jsonb("secondary_tickers"),
  
  // Story count and velocity
  storyCount: integer("story_count").default(0),
  storyVelocity: integer("story_velocity").default(0), // stories per hour
  peakVelocity: integer("peak_velocity").default(0),
  
  // Timing
  firstStoryAt: timestamp("first_story_at"),
  lastStoryAt: timestamp("last_story_at"),
  peakedAt: timestamp("peaked_at"),
  
  // Event engine link (read-only output)
  eventEngineEventId: varchar("event_engine_event_id"),
  eventEngineLinkedAt: timestamp("event_engine_linked_at"),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_ppib_cascades_phase").on(table.phase),
  index("idx_ppib_cascades_potential").on(table.cascadePotential),
]);

// House Intelligence Asymmetry - which houses see which stories (Phase 4)
export const ppibHouseVisibility = pgTable("ppib_house_visibility", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  storyId: varchar("story_id").references(() => ppibStories.id).notNull(),
  
  // House identification
  houseId: varchar("house_id", { length: 100 }).notNull(),
  houseTier: varchar("house_tier", { length: 10 }), // 'I', 'II', 'III'
  houseArchetype: varchar("house_archetype", { length: 50 }), // conservative_core, balanced_institutional, speculative_disruptor, endgame_capital
  
  // Phase 4: Embargo and Visibility Timing
  visibilityStart: timestamp("visibility_start"), // When this house can see the story
  embargoHours: integer("embargo_hours").default(0), // Delay from story publish time
  releaseScheduled: boolean("release_scheduled").default(false), // Whether release is scheduled
  releasedAt: timestamp("released_at"), // Actual release timestamp
  
  // Visibility weighting
  visibilityWeight: integer("visibility_weight").default(100), // 0-100, how prominently this house sees the story
  archetypeRelevance: integer("archetype_relevance").default(50), // 0-100, how relevant to this archetype's focus
  
  // Archetype-specific factors
  institutionalBias: integer("institutional_bias"), // conservative houses weight this
  controversySignal: integer("controversy_signal"), // disruptors weight this
  ownershipRelevance: integer("ownership_relevance"), // endgame houses weight M&A, estates
  speculativeValue: integer("speculative_value"), // speculative_disruptor weights raw/variant news
  
  // Whether NPC in this house has "seen" the story
  hasViewed: boolean("has_viewed").default(false),
  viewedAt: timestamp("viewed_at"),
  
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_ppib_house_vis_story").on(table.storyId),
  index("idx_ppib_house_vis_house").on(table.houseId),
  index("idx_ppib_house_vis_archetype").on(table.houseArchetype),
  index("idx_ppib_house_vis_tier").on(table.houseTier),
  index("idx_ppib_house_vis_visibility").on(table.visibilityStart),
]);

// Nite Owl Archives - historical context and market memory
export const ppibArchives = pgTable("ppib_archives", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  storyId: varchar("story_id").references(() => ppibStories.id).notNull(),
  
  // Historical links
  linkedStoryId: varchar("linked_story_id"), // related past story
  linkedEventType: varchar("linked_event_type", { length: 100 }),
  
  // Context type
  contextType: varchar("context_type", { length: 50 }).notNull(), // 'prior_announcement', 'similar_event', 'failed_prediction', 'price_reaction'
  
  // Historical outcome (if known)
  historicalOutcome: text("historical_outcome"),
  wasSuccessful: boolean("was_successful"), // did the announcement materialize?
  actualDeliveryDate: timestamp("actual_delivery_date"),
  
  // Price reaction context (read from trade audit, never written to)
  priceReactionSummary: text("price_reaction_summary"),
  
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_ppib_archives_story").on(table.storyId),
  index("idx_ppib_archives_linked").on(table.linkedStoryId),
  index("idx_ppib_archives_context").on(table.contextType),
]);

// Source credibility tracking over time (Manhattan Objectivity Protocol)
export const ppibSourceCredibility = pgTable("ppib_source_credibility", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sourceId: varchar("source_id").references(() => ppibSources.id).notNull(),
  
  // Tracking period
  periodStart: timestamp("period_start").notNull(),
  periodEnd: timestamp("period_end").notNull(),
  
  // Announcements in this period
  announcementsCount: integer("announcements_count").default(0),
  deliveredCount: integer("delivered_count").default(0),
  cancelledCount: integer("cancelled_count").default(0),
  pendingCount: integer("pending_count").default(0),
  
  // Promise ratio for this period
  promiseRatio: integer("promise_ratio"), // 0-100
  
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_ppib_cred_source").on(table.sourceId),
  index("idx_ppib_cred_period").on(table.periodStart),
]);

// ============================================================================
// P.P.I.B. PHASE 3: RORSCHACH LAYER - STAKEHOLDER DECOMPOSITION
// ============================================================================

// Story Impact Analysis - Winners, Losers, Uncertainty per entity
export const ppibStoryImpacts = pgTable("ppib_story_impacts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  storyId: varchar("story_id").references(() => ppibStories.id).notNull(),
  entityId: varchar("entity_id").references(() => ppibStoryEntities.id).notNull(),
  
  // Stakeholder classification
  stakeholderRole: varchar("stakeholder_role", { length: 20 }).notNull(), // 'winner', 'loser', 'neutral', 'uncertain'
  
  // Sentiment vector
  polarityScore: integer("polarity_score").notNull(), // -100 to +100 (negative=bearish, positive=bullish)
  convictionScore: integer("conviction_score").notNull(), // 0-100 (how certain is the signal)
  uncertaintyScore: integer("uncertainty_score").notNull(), // 0-100 (ambiguity level)
  
  // Impact classification
  impactMagnitude: varchar("impact_magnitude", { length: 20 }).notNull(), // 'negligible', 'minor', 'moderate', 'major', 'transformative'
  impactTimeframe: varchar("impact_timeframe", { length: 20 }).notNull(), // 'immediate', 'short_term', 'medium_term', 'long_term'
  
  // Reasoning audit trail
  sentimentSignals: text("sentiment_signals"), // JSON array of lexicon matches
  reasoningNotes: text("reasoning_notes"), // Human-readable explanation
  
  // Processing metadata
  extractedAt: timestamp("extracted_at").defaultNow(),
  extractionVersion: varchar("extraction_version", { length: 20 }).default("3.0"),
}, (table) => [
  index("idx_ppib_impacts_story").on(table.storyId),
  index("idx_ppib_impacts_entity").on(table.entityId),
  index("idx_ppib_impacts_role").on(table.stakeholderRole),
  index("idx_ppib_impacts_polarity").on(table.polarityScore),
  index("idx_ppib_impacts_magnitude").on(table.impactMagnitude),
]);

// ============================================================================
// P.P.I.B. PHASE 5: OZYMANDIAS CASCADE DETECTION
// ============================================================================

// Cascade Clusters - Multi-story signal convergence
export const ppibCascadeClusters = pgTable("ppib_cascade_clusters", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  
  // Cluster identity
  clusterName: varchar("cluster_name", { length: 200 }).notNull(),
  primaryTicker: varchar("primary_ticker", { length: 50 }).notNull(), // Main entity affected
  
  // Convergence metrics
  storyCount: integer("story_count").notNull().default(0), // Number of stories in cluster
  sourceCount: integer("source_count").notNull().default(0), // Unique sources
  entityBreadth: integer("entity_breadth").notNull().default(0), // How many related entities
  
  // Scoring (Breadth × Depth × Recency)
  breadthScore: integer("breadth_score").notNull().default(0), // 0-100
  depthScore: integer("depth_score").notNull().default(0), // 0-100 (conviction alignment)
  recencyScore: integer("recency_score").notNull().default(0), // 0-100 (time decay)
  cascadePotential: integer("cascade_potential").notNull().default(0), // 0-100 composite
  
  // Sentiment alignment
  alignedPolarity: varchar("aligned_polarity", { length: 20 }), // 'bullish', 'bearish', 'mixed'
  avgConviction: integer("avg_conviction").default(0), // Average conviction across stories
  
  // Classification
  cascadeTier: varchar("cascade_tier", { length: 20 }).notNull(), // 'dormant', 'brewing', 'active', 'critical'
  cascadePhase: varchar("cascade_phase", { length: 30 }).default("detection"), // 'detection', 'confirmation', 'acceleration', 'peak', 'dissipation'
  
  // Time window
  windowStart: timestamp("window_start").notNull(),
  windowEnd: timestamp("window_end").notNull(),
  
  // Story references (JSON array of story IDs)
  storyIds: text("story_ids").notNull(), // JSON array
  
  // Lifecycle
  detectedAt: timestamp("detected_at").defaultNow(),
  lastUpdated: timestamp("last_updated").defaultNow(),
  expiresAt: timestamp("expires_at"), // When cluster becomes stale
}, (table) => [
  index("idx_ppib_clusters_ticker").on(table.primaryTicker),
  index("idx_ppib_clusters_potential").on(table.cascadePotential),
  index("idx_ppib_clusters_tier").on(table.cascadeTier),
  index("idx_ppib_clusters_window").on(table.windowStart, table.windowEnd),
]);

// ============================================================================
// NPC AWARENESS SYSTEM - OBSERVATION-ONLY LAYER
// Phase 1: Identity only - no behavior, no trading, no pricing
// ============================================================================

// NPC archetype definitions (matches House Intelligence archetypes)
export type NpcArchetype = 'conservative_core' | 'balanced_institutional' | 'speculative_disruptor' | 'endgame_capital';

// NPC Observer Registry - Identity Without Behavior
// LOCKED: No perception, no memory, no pressure, no logic fields
export const npcObservers = pgTable("npc_observers", {
  npcId: varchar("npc_id").primaryKey().default(sql`gen_random_uuid()`),
  
  // Identity (Phase 1 ONLY)
  houseId: varchar("house_id", { length: 100 }).notNull(), // References houses.json id (H1, H2, etc.)
  archetype: varchar("archetype", { length: 50 }).notNull(), // conservative_core, balanced_institutional, speculative_disruptor, endgame_capital
  
  // Registration
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_npc_observers_house").on(table.houseId),
  index("idx_npc_observers_archetype").on(table.archetype),
]);

// ============================================================================
// PHASE 2: PERCEPTION EVENT LOGGING
// Status Gate: Exposure Without Interpretation
// LOCKED: One row per exposure, append-only, no aggregation
// ============================================================================

// Source types for perception events
export type PerceptionSourceType = 'story' | 'image' | 'cascade';

// Visibility states (determined by House filters in Phase 3)
export type VisibilityState = 'visible' | 'muted' | 'ignored';

// NPC Perception Events - Log when NPCs see something
// LOCKED: No pressure, no memory, no inference fields
export const npcPerceptionEvents = pgTable("npc_perception_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  
  // Observer reference
  npcId: varchar("npc_id", { length: 100 }).notNull(), // References npc_observers.npc_id
  
  // Source identification
  sourceType: varchar("source_type", { length: 20 }).notNull(), // 'story', 'image', 'cascade'
  sourceId: varchar("source_id", { length: 100 }).notNull(), // ID of the story/image/cascade
  
  // Visibility state (determined by House filters)
  visibilityState: varchar("visibility_state", { length: 20 }).notNull(), // 'visible', 'muted', 'ignored'
  
  // Timestamp (append-only, immutable)
  perceivedAt: timestamp("perceived_at").defaultNow(),
}, (table) => [
  index("idx_npc_perception_npc").on(table.npcId),
  index("idx_npc_perception_source").on(table.sourceType, table.sourceId),
  index("idx_npc_perception_visibility").on(table.visibilityState),
  index("idx_npc_perception_time").on(table.perceivedAt),
]);

// ============================================================================
// PHASE 3: HOUSE FILTER CONFIGURATION
// Status Gate: Deterministic Visibility Tagging
// LOCKED: Filters change visibility_state, never remove events
// ============================================================================

// NPC House Filters - Define how each House filters news exposure
// These rules determine visibility_state when perception events are logged
export const npcHouseFilters = pgTable("npc_house_filters", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  
  // House reference
  houseId: varchar("house_id", { length: 100 }).notNull().unique(), // References houses.json id (H1, H2, etc.)
  
  // Ignored Scopes - news about these categories are muted/ignored
  // Examples: "sports", "entertainment", "politics", "international"
  ignoredScopes: jsonb("ignored_scopes").$type<string[]>().default([]),
  
  // Ignored Participation Types - filter by how entities are involved
  // Examples: "peripheral", "mentioned", "minor"
  ignoredParticipation: jsonb("ignored_participation").$type<string[]>().default([]),
  
  // Minimum Relevance Threshold (0.0 to 1.0)
  // Stories below this threshold are automatically muted
  minRelevanceThreshold: varchar("min_relevance_threshold", { length: 10 }).default("0.0"),
  
  // Configuration metadata
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_npc_house_filters_house").on(table.houseId),
]);

// Type exports for filter configuration
export type NpcHouseFilterConfig = typeof npcHouseFilters.$inferSelect;
export type InsertNpcHouseFilterConfig = typeof npcHouseFilters.$inferInsert;

// ============================================================================
// PHASE 4: PRESSURE STATE
// Status Gate: Metric Only - Nothing Happens at "High"
// LOCKED: Pressure accumulates and decays, NO action triggers, observation ONLY
// ============================================================================

// NPC Pressure State - Snapshot of House attention pressure
// This is a METRIC, not a trigger. High pressure does NOT cause any action.
export const npcPressureState = pgTable("npc_pressure_state", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  
  // House reference (one snapshot per house at a time)
  houseId: varchar("house_id", { length: 100 }).notNull(),
  
  // Pressure metrics (observation only)
  attentionLoad: varchar("attention_load", { length: 10 }).notNull().default("0.0"), // 0.0 to 1.0
  unresolvedEventCount: integer("unresolved_event_count").notNull().default(0), // Count of visible events
  cascadeExposure: integer("cascade_exposure").notNull().default(0), // Count of cascade exposures
  
  // Decay tracking (no action, just metric)
  lastDecayAt: timestamp("last_decay_at").defaultNow(),
  decayRatePerHour: varchar("decay_rate_per_hour", { length: 10 }).default("0.1"), // How fast pressure decays
  
  // Snapshot timestamp
  snapshotTime: timestamp("snapshot_time").defaultNow(),
}, (table) => [
  index("idx_npc_pressure_house").on(table.houseId),
  index("idx_npc_pressure_snapshot").on(table.snapshotTime),
]);

// Type exports for pressure state
export type NpcPressureState = typeof npcPressureState.$inferSelect;
export type InsertNpcPressureState = typeof npcPressureState.$inferInsert;

// ============================================================================
// PHASE 5: DIVERGENCE LOG
// Status Gate: Descriptive Comparison Only - No "Winner"
// LOCKED: Records how Houses differ, no downstream effect
// ============================================================================

// NPC Divergence Log - Compare House responses to same source
// This is DESCRIPTIVE only - no winner, no ranking, no downstream effect
export const npcDivergenceLog = pgTable("npc_divergence_log", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  
  // Source being compared
  sourceId: varchar("source_id", { length: 100 }).notNull(),
  sourceType: varchar("source_type", { length: 20 }).notNull(), // story, image, cascade
  
  // Houses being compared (2+ houses)
  housesCompared: jsonb("houses_compared").$type<string[]>().notNull(),
  
  // Visibility deltas - how each house saw this source
  // Format: { "H1": "visible", "H2": "muted", "H3": "ignored" }
  visibilityDeltas: jsonb("visibility_deltas").$type<Record<string, string>>().notNull(),
  
  // Pressure deltas at time of comparison (optional)
  // Format: { "H1": 0.7, "H2": 0.3, "H3": 0.9 }
  pressureDeltas: jsonb("pressure_deltas").$type<Record<string, number>>().default({}),
  
  // Descriptive divergence summary (no judgment)
  // Example: "2 visible, 1 muted" or "split: H1/H2 visible, H3 ignored"
  divergenceSummary: varchar("divergence_summary", { length: 500 }),
  
  // Timestamp
  recordedAt: timestamp("recorded_at").defaultNow(),
}, (table) => [
  index("idx_npc_divergence_source").on(table.sourceId),
  index("idx_npc_divergence_type").on(table.sourceType),
  index("idx_npc_divergence_time").on(table.recordedAt),
]);

// Type exports for divergence log
export type NpcDivergenceLog = typeof npcDivergenceLog.$inferSelect;
export type InsertNpcDivergenceLog = typeof npcDivergenceLog.$inferInsert;

// ============================================================================
// PHASE 6: MEMORY LEDGER
// Status Gate: Full Explainability Chain
// LOCKED: Immutable, no expiry, no execution hooks
// ============================================================================

// NPC Memory Ledger - Full trace from story → perception → memory
// This provides the complete explainability chain for NPC observations
// LOCKED: Immutable records, no deletion, no expiry
export const npcMemoryLedger = pgTable("npc_memory_ledger", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  
  // NPC reference
  npcId: varchar("npc_id", { length: 100 }).notNull(),
  
  // Source reference (links to story/image/cascade)
  sourceId: varchar("source_id", { length: 100 }).notNull(),
  sourceType: varchar("source_type", { length: 20 }).notNull(), // story, image, cascade
  
  // Perception reference (links to perception event)
  perceptionEventId: varchar("perception_event_id", { length: 100 }),
  
  // Visibility state at time of memory formation
  visibilityState: varchar("visibility_state", { length: 20 }).notNull(), // visible, muted, ignored
  
  // Linked pressure snapshot at time of memory formation
  linkedPressureSnapshotId: varchar("linked_pressure_snapshot_id", { length: 100 }),
  linkedAttentionLoad: varchar("linked_attention_load", { length: 10 }),
  
  // Memory formation timestamp
  perceivedAt: timestamp("perceived_at").defaultNow(),
  
  // Memory metadata (for explainability)
  memoryContext: jsonb("memory_context").$type<Record<string, any>>().default({}),
}, (table) => [
  index("idx_npc_memory_npc").on(table.npcId),
  index("idx_npc_memory_source").on(table.sourceId, table.sourceType),
  index("idx_npc_memory_perception").on(table.perceptionEventId),
  index("idx_npc_memory_time").on(table.perceivedAt),
]);

// Type exports for memory ledger
export type NpcMemoryLedger = typeof npcMemoryLedger.$inferSelect;
export type InsertNpcMemoryLedger = typeof npcMemoryLedger.$inferInsert;

// ============================================================================
// NPC DECISION THRESHOLDS - PHASE 1: INTENT CLASSIFICATION
// Status Gate: Observation → Intent (NO ACTION)
// LOCKED: Intent is descriptive only, never prescriptive
// ============================================================================

// Intent state enum - LOCKED, no extensions allowed
// disengaged: Not paying attention
// watching: Aware but passive
// interested: Monitoring closely
// concerned: Conditions are unusual or tense
// primed: Would act if trading were allowed (but does NOT act)
export const intentStateEnum = pgEnum("intent_state", [
  "disengaged",
  "watching", 
  "interested",
  "concerned",
  "primed"
]);

// NPC Intent State - Current intent per NPC × asset
// One NPC can have different intents for different assets
// LOCKED: No execution hooks, no pricing imports, no side effects
export const npcIntentState = pgTable("npc_intent_state", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  
  // NPC reference
  npcId: varchar("npc_id", { length: 100 }).notNull(),
  
  // Asset or theme reference (intent is per NPC × asset)
  assetId: varchar("asset_id", { length: 100 }).notNull(),
  assetType: varchar("asset_type", { length: 20 }).notNull(), // comic, theme, series
  
  // Current intent state (locked enum)
  intentState: intentStateEnum("intent_state").notNull().default("disengaged"),
  
  // Classification inputs snapshot (for explainability)
  pressureTrend: real("pressure_trend"), // -1 to 1 (declining to rising)
  memoryDensity: real("memory_density"), // 0 to 1 (sparse to dense)
  cascadeExposure: real("cascade_exposure"), // 0 to 1 (none to high)
  
  // Input references (for traceability)
  inputPressureSnapshotId: varchar("input_pressure_snapshot_id", { length: 100 }),
  inputMemoryCount: integer("input_memory_count"),
  inputDivergenceId: varchar("input_divergence_id", { length: 100 }),
  
  // Classification timestamp
  calculatedAt: timestamp("calculated_at").defaultNow(),
  
  // Classification metadata
  classificationContext: jsonb("classification_context").$type<Record<string, any>>().default({}),
}, (table) => [
  index("idx_npc_intent_npc").on(table.npcId),
  index("idx_npc_intent_asset").on(table.assetId, table.assetType),
  index("idx_npc_intent_state").on(table.intentState),
  index("idx_npc_intent_time").on(table.calculatedAt),
  index("idx_npc_intent_npc_asset").on(table.npcId, table.assetId),
]);

// Type exports for intent state
export type NpcIntentState = typeof npcIntentState.$inferSelect;
export type InsertNpcIntentState = typeof npcIntentState.$inferInsert;

// ============================================================================
// CAREER LADDER SYSTEM - 10 Level Progression (T0-T9)
// Intelligence Bureau access is career-gated, not subscription-gated
// T0 Paper Trader: Pre-career, builds paper resume. No pledge class.
// T1 Associate: Hired by firm, assigned to pledge class. Real stakes begin.
// ============================================================================

// Career levels (0-9, canonical and locked)
export const CAREER_LEVELS = {
  PAPER_TRADER: 0,     // Pre-career, builds paper resume, can apply to firms
  ASSOCIATE: 1,        // Inside firm, gets pledge class, doing grunt work
  JUNIOR_BROKER: 2,    // Net Demand with magnitude, consensus indicators
  BROKER: 3,           // Story Impact, partial House Lens
  ANALYST: 4,          // Repo funding, basic options, risk-adjusted analysis
  DESK_LEAD: 5,        // Arbitrage signals (view), advanced options, CDS, team lead
  SENIOR_BROKER: 6,    // Arbitrage execution, structured products
  PARTNER: 7,          // Custom arbitrage, house policy
  C_LEVEL: 8,          // Ecosystem-level intelligence, emergency override
  PRINCIPAL: 9,        // Meta-intelligence, full system access
} as const;

export type CareerLevel = typeof CAREER_LEVELS[keyof typeof CAREER_LEVELS];

// Career level names for display
export const CAREER_LEVEL_NAMES = {
  0: 'Paper Trader',
  1: 'Associate',
  2: 'Junior Broker',
  3: 'Broker',
  4: 'Analyst',
  5: 'Desk Lead',
  6: 'Senior Broker',
  7: 'Partner',
  8: 'C-Level Executive',
  9: 'Principal',
} as const;

// Player career state - tracks current level and progression
export const playerCareerState = pgTable("player_career_state", {
  playerId: uuid("player_id").primaryKey(),
  
  // Current career level (0-9)
  careerLevel: integer("career_level").notNull().default(0),
  
  // Pledge class (assigned at T1 Associate)
  pledgeClassId: varchar("pledge_class_id", { length: 100 }),
  
  // Optional firm affiliation (null = independent/uncommitted)
  firmId: varchar("firm_id", { length: 100 }),
  houseId: varchar("house_id", { length: 100 }),
  
  // Progression tracking
  levelAchievedAt: timestamp("level_achieved_at").defaultNow(),
  previousLevel: integer("previous_level"),
  
  // Admin override (for Phase A testing)
  isAdmin: boolean("is_admin").default(false),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_career_level").on(table.careerLevel),
  index("idx_career_firm").on(table.firmId),
]);

// ============================================================================
// ASSOCIATE PLEDGE SYSTEM
// Mechanical gate for Uncommitted → Associate progression
// ============================================================================

// Resume status enum
export type ResumeStatus = 'building' | 'eligible' | 'expired';

// Trade resume - eligibility for Associate application
export const tradeResume = pgTable("trade_resume", {
  playerId: uuid("player_id").primaryKey(),
  
  // Trade statistics
  totalTrades: integer("total_trades").notNull().default(0),
  profitableTrades: integer("profitable_trades").notNull().default(0),
  losingTrades: integer("losing_trades").notNull().default(0),
  maxDrawdownPct: real("max_drawdown_pct").default(0),
  avgTradeDuration: varchar("avg_trade_duration", { length: 50 }), // interval stored as string
  
  // Risk profile
  riskScore: real("risk_score").default(50), // 0-100
  consistencyScore: real("consistency_score").default(0), // 0-100
  
  // Trading window
  firstTradeAt: timestamp("first_trade_at"),
  lastTradeAt: timestamp("last_trade_at"),
  
  // Status (building, eligible, expired)
  resumeStatus: varchar("resume_status", { length: 20 }).notNull().default("building"),
  evaluatedAt: timestamp("evaluated_at"),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_resume_status").on(table.resumeStatus),
]);

// Application status enum
export type ApplicationStatus = 'pending' | 'accepted' | 'rejected';

// Associate applications - immutable after submission
export const associateApplications = pgTable("associate_applications", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  
  playerId: uuid("player_id").notNull(),
  firmId: varchar("firm_id", { length: 100 }).notNull(),
  
  // Frozen resume snapshot at application time
  resumeSnapshot: jsonb("resume_snapshot").notNull(),
  
  // Application lifecycle
  appliedAt: timestamp("applied_at").defaultNow(),
  status: varchar("status", { length: 20 }).notNull().default("pending"), // pending, accepted, rejected
  reviewedAt: timestamp("reviewed_at"),
  reviewerId: varchar("reviewer_id", { length: 100 }),
  
  // Cohort assignment (if accepted)
  cohortId: uuid("cohort_id"),
  
}, (table) => [
  index("idx_app_player").on(table.playerId),
  index("idx_app_firm").on(table.firmId),
  index("idx_app_status").on(table.status),
]);

// Associate cohorts - bi-weekly firm intake groups
export const associateCohorts = pgTable("associate_cohorts", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  
  firmId: varchar("firm_id", { length: 100 }).notNull(),
  cohortCode: varchar("cohort_code", { length: 50 }).notNull(), // e.g. "PLEDGE-14B"
  
  // Intake window
  opensAt: timestamp("opens_at").notNull(),
  closesAt: timestamp("closes_at").notNull(),
  maxSlots: integer("max_slots").default(10),
  filledSlots: integer("filled_slots").default(0),
  
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_cohort_firm").on(table.firmId),
  index("idx_cohort_opens").on(table.opensAt),
]);

// Membership status enum
export type MembershipStatus = 'active' | 'washed_out' | 'promoted';

// Associate membership - tracks active Associates
export const associateMembership = pgTable("associate_membership", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  
  playerId: uuid("player_id").notNull(),
  firmId: varchar("firm_id", { length: 100 }).notNull(),
  cohortId: uuid("cohort_id"),
  pledgeClass: varchar("pledge_class", { length: 50 }),
  
  // Status tracking
  joinedAt: timestamp("joined_at").defaultNow(),
  status: varchar("status", { length: 20 }).notNull().default("active"), // active, washed_out, promoted
  exitReason: varchar("exit_reason", { length: 255 }),
  exitedAt: timestamp("exited_at"),
  
}, (table) => [
  index("idx_membership_player").on(table.playerId),
  index("idx_membership_firm").on(table.firmId),
  index("idx_membership_status").on(table.status),
]);

// Activity types for grunt work
export type AssociateActivityType = 'data_task' | 'validation' | 'tagging' | 'cleanup';

// Associate activity log - append-only, tracks hazing and grunt work
export const associateActivityLog = pgTable("associate_activity_log", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  
  playerId: uuid("player_id").notNull(),
  firmId: varchar("firm_id", { length: 100 }).notNull(),
  
  // Activity details
  activityType: varchar("activity_type", { length: 50 }).notNull(), // data_task, validation, tagging, cleanup
  assetId: varchar("asset_id", { length: 100 }),
  
  performedAt: timestamp("performed_at").defaultNow(),
  qualityScore: real("quality_score"), // 0-100
  reviewerId: varchar("reviewer_id", { length: 100 }),
  
}, (table) => [
  index("idx_activity_player").on(table.playerId),
  index("idx_activity_type").on(table.activityType),
  index("idx_activity_time").on(table.performedAt),
]);

// ============================================================================
// INSERT SCHEMAS
// ============================================================================

export const insertPpibSourceSchema = createInsertSchema(ppibSources).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertPpibStorySchema = createInsertSchema(ppibStories).omit({
  id: true,
  createdAt: true,
});

export const insertPpibStoryEntitySchema = createInsertSchema(ppibStoryEntities).omit({
  id: true,
  createdAt: true,
});

export const insertPpibCascadeSchema = createInsertSchema(ppibCascades).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertPpibHouseVisibilitySchema = createInsertSchema(ppibHouseVisibility).omit({
  id: true,
  createdAt: true,
});

export const insertPpibArchiveSchema = createInsertSchema(ppibArchives).omit({
  id: true,
  createdAt: true,
});

export const insertPpibStoryImpactSchema = createInsertSchema(ppibStoryImpacts).omit({
  id: true,
  extractedAt: true,
});

export const insertPpibCascadeClusterSchema = createInsertSchema(ppibCascadeClusters).omit({
  id: true,
  detectedAt: true,
  lastUpdated: true,
});

export const insertManifestPublisherSchema = createInsertSchema(manifestPublishers).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertManifestSeriesSchema = createInsertSchema(manifestSeries).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertRawSourceDataSchema = createInsertSchema(rawSourceData).omit({
  id: true,
  createdAt: true,
});

export const insertDiscoveryJobSchema = createInsertSchema(discoveryJobs).omit({
  id: true,
  createdAt: true,
});

export const insertGoldenAgeComicSchema = createInsertSchema(goldenAgeComics).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertBotJobSchema = createInsertSchema(botJobs).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertDisplayComicSchema = createInsertSchema(displayComics).omit({
  id: true,
  createdAt: true,
});

export const insertNpcObserverSchema = createInsertSchema(npcObservers).omit({
  npcId: true,
  createdAt: true,
});

export const insertNpcPerceptionEventSchema = createInsertSchema(npcPerceptionEvents).omit({
  id: true,
  perceivedAt: true,
});

export const insertNpcHouseFilterSchema = createInsertSchema(npcHouseFilters).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertNpcPressureStateSchema = createInsertSchema(npcPressureState).omit({
  id: true,
  snapshotTime: true,
  lastDecayAt: true,
});

export const insertNpcDivergenceLogSchema = createInsertSchema(npcDivergenceLog).omit({
  id: true,
  recordedAt: true,
});

export const insertNpcMemoryLedgerSchema = createInsertSchema(npcMemoryLedger).omit({
  id: true,
  perceivedAt: true,
});

export const insertNpcIntentStateSchema = createInsertSchema(npcIntentState).omit({
  id: true,
  calculatedAt: true,
});

// Career Ladder System - Insert Schemas
export const insertPlayerCareerStateSchema = createInsertSchema(playerCareerState).omit({
  createdAt: true,
  updatedAt: true,
});

export const insertTradeResumeSchema = createInsertSchema(tradeResume).omit({
  createdAt: true,
  updatedAt: true,
});

export const insertAssociateApplicationSchema = createInsertSchema(associateApplications).omit({
  id: true,
  appliedAt: true,
});

export const insertAssociateCohortSchema = createInsertSchema(associateCohorts).omit({
  id: true,
  createdAt: true,
});

export const insertAssociateMembershipSchema = createInsertSchema(associateMembership).omit({
  id: true,
  joinedAt: true,
});

export const insertAssociateActivityLogSchema = createInsertSchema(associateActivityLog).omit({
  id: true,
  performedAt: true,
});

// ============================================================================
// PUBLISHER VALUATION EVIDENCE SYSTEM
// Evidence Collection ONLY - No tiers, no multipliers, no pricing propagation
// High disagreement = signal (opaque publisher, private ownership, fragmented revenue)
// All outputs are READ-ONLY evidence artifacts
// ============================================================================

export const curatedPublishers = pgTable("curated_publishers", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  slug: varchar("slug", { length: 100 }).notNull().unique(),
  displayName: varchar("display_name", { length: 255 }).notNull(),
  primaryRegion: varchar("primary_region", { length: 100 }),
  ownershipType: varchar("ownership_type", { length: 50 }),
  parentCompany: varchar("parent_company", { length: 255 }),
  foundedYear: integer("founded_year"),
  isActive: boolean("is_active").default(true),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_curated_publishers_slug").on(table.slug),
  index("idx_curated_publishers_region").on(table.primaryRegion),
]);

export const publisherValuationSources = pgTable("publisher_valuation_sources", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  publisherId: varchar("publisher_id").notNull().references(() => curatedPublishers.id),
  sourceName: varchar("source_name", { length: 255 }).notNull(),
  sourceType: varchar("source_type", { length: 50 }).notNull(),
  sourceUrl: text("source_url"),
  confidenceScore: real("confidence_score"),
  lastVerifiedAt: timestamp("last_verified_at"),
  lastUpdated: timestamp("last_updated").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_pv_sources_publisher").on(table.publisherId),
  index("idx_pv_sources_type").on(table.sourceType),
]);

export const publisherValuationRuns = pgTable("publisher_valuation_runs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  publisherId: varchar("publisher_id").notNull().references(() => curatedPublishers.id),
  runContext: varchar("run_context", { length: 100 }),
  aiModelsUsed: jsonb("ai_models_used"),
  executedAt: timestamp("executed_at").defaultNow(),
  executedBy: varchar("executed_by", { length: 100 }),
  status: varchar("status", { length: 50 }).default("pending"),
  completedAt: timestamp("completed_at"),
}, (table) => [
  index("idx_pv_runs_publisher").on(table.publisherId),
  index("idx_pv_runs_status").on(table.status),
]);

export const publisherValuationAiOutputs = pgTable("publisher_valuation_ai_outputs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  runId: varchar("run_id").notNull().references(() => publisherValuationRuns.id),
  modelId: varchar("model_id", { length: 50 }).notNull(),
  publisherId: varchar("publisher_id").notNull().references(() => curatedPublishers.id),
  sectionName: varchar("section_name", { length: 50 }).notNull(),
  rawPayload: jsonb("raw_payload"),
  extractedValue: real("extracted_value"),
  currency: varchar("currency", { length: 10 }),
  confidence: real("confidence"),
  notAvailableFlag: boolean("not_available_flag").default(false),
  rationale: text("rationale"),
  sourceCitations: jsonb("source_citations"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_pv_ai_outputs_run").on(table.runId),
  index("idx_pv_ai_outputs_model").on(table.modelId),
  index("idx_pv_ai_outputs_section").on(table.sectionName),
  index("idx_pv_ai_outputs_publisher_section").on(table.publisherId, table.sectionName),
]);

export const publisherValuationSections = pgTable("publisher_valuation_sections", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  publisherId: varchar("publisher_id").notNull().references(() => curatedPublishers.id),
  runId: varchar("run_id").references(() => publisherValuationRuns.id),
  sectionName: varchar("section_name", { length: 50 }).notNull(),
  rawValue: real("raw_value"),
  currency: varchar("currency", { length: 10 }),
  sourceCount: integer("source_count").default(0),
  dataCompleteness: real("data_completeness").default(0),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_pv_sections_publisher").on(table.publisherId),
  index("idx_pv_sections_name").on(table.sectionName),
]);

export const publisherValuationNormalized = pgTable("publisher_valuation_normalized", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  publisherId: varchar("publisher_id").notNull().references(() => curatedPublishers.id),
  runId: varchar("run_id").references(() => publisherValuationRuns.id),
  sectionName: varchar("section_name", { length: 50 }).notNull(),
  normalizedScore: real("normalized_score"),
  normalizationMethod: varchar("normalization_method", { length: 50 }),
  varianceAcrossSources: real("variance_across_sources"),
  aiDisagreementScore: real("ai_disagreement_score"),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_pv_normalized_publisher").on(table.publisherId),
  index("idx_pv_normalized_section").on(table.sectionName),
]);

export const publisherValuationSnapshots = pgTable("publisher_valuation_snapshots", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  publisherId: varchar("publisher_id").notNull().references(() => curatedPublishers.id),
  runId: varchar("run_id").references(() => publisherValuationRuns.id),
  snapshotDate: timestamp("snapshot_date").defaultNow(),
  totalSectionsPresent: integer("total_sections_present").default(0),
  totalSectionsMissing: integer("total_sections_missing").default(0),
  overallDataQuality: real("overall_data_quality").default(0),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_pv_snapshots_publisher").on(table.publisherId),
  index("idx_pv_snapshots_date").on(table.snapshotDate),
]);

export const publisherTierDecisions = pgTable("publisher_tier_decisions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  publisherId: varchar("publisher_id").notNull().references(() => curatedPublishers.id),
  tier: varchar("tier", { length: 50 }).notNull(),
  capMultiplier: real("cap_multiplier").notNull(),
  structuredRationale: jsonb("structured_rationale"),
  evidenceDomainsAcknowledged: jsonb("evidence_domains_acknowledged"),
  primaryDrivers: jsonb("primary_drivers"),
  countervailingFactors: jsonb("countervailing_factors"),
  evidenceSufficiency: varchar("evidence_sufficiency", { length: 50 }),
  evidenceSufficiencyExplanation: text("evidence_sufficiency_explanation"),
  typedConfirmation: text("typed_confirmation"),
  aiReviewResult: jsonb("ai_review_result"),
  evidenceSnapshotId: varchar("evidence_snapshot_id").references(() => publisherValuationSnapshots.id),
  decidedBy: varchar("decided_by").notNull(),
  decidedAt: timestamp("decided_at", { withTimezone: true }).defaultNow().notNull(),
  status: varchar("status", { length: 20 }).notNull().default('draft'),
  lockedAt: timestamp("locked_at", { withTimezone: true }),
  lockedBy: varchar("locked_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("idx_ptd_publisher").on(table.publisherId),
  index("idx_ptd_tier").on(table.tier),
  index("idx_ptd_decided_at").on(table.decidedAt),
  index("idx_ptd_status").on(table.status),
]);

export const publisherTierEvidenceSnapshots = pgTable("publisher_tier_evidence_snapshots", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  decisionId: varchar("decision_id").notNull().references(() => publisherTierDecisions.id),
  aveAnchorSnapshotIds: jsonb("ave_anchor_snapshot_ids"),
  publisherValuationSnapshotId: varchar("publisher_valuation_snapshot_id").references(() => publisherValuationSnapshots.id),
  calibrationNotesSnapshot: jsonb("calibration_notes_snapshot"),
  priorDecisionsSnapshot: jsonb("prior_decisions_snapshot"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("idx_ptes_decision").on(table.decisionId),
]);

export const publisherTierDecisionHistory = pgTable("publisher_tier_decision_history", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  decisionId: varchar("decision_id").notNull().references(() => publisherTierDecisions.id),
  previousValues: jsonb("previous_values").notNull(),
  newValues: jsonb("new_values").notNull(),
  changeRationale: text("change_rationale").notNull(),
  changedBy: varchar("changed_by").notNull(),
  changedAt: timestamp("changed_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("idx_ptdh_decision").on(table.decisionId),
  index("idx_ptdh_changed_at").on(table.changedAt),
]);

export const insertCuratedPublisherSchema = createInsertSchema(curatedPublishers).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertPublisherValuationSourceSchema = createInsertSchema(publisherValuationSources).omit({
  id: true,
  createdAt: true,
});

export const insertPublisherValuationRunSchema = createInsertSchema(publisherValuationRuns).omit({
  id: true,
  executedAt: true,
});

export const insertPublisherValuationAiOutputSchema = createInsertSchema(publisherValuationAiOutputs).omit({
  id: true,
  createdAt: true,
});

export const insertPublisherValuationSectionSchema = createInsertSchema(publisherValuationSections).omit({
  id: true,
  updatedAt: true,
});

export const insertPublisherValuationNormalizedSchema = createInsertSchema(publisherValuationNormalized).omit({
  id: true,
  updatedAt: true,
});

export const insertPublisherValuationSnapshotSchema = createInsertSchema(publisherValuationSnapshots).omit({
  id: true,
  createdAt: true,
});

export const insertPublisherTierDecisionSchema = createInsertSchema(publisherTierDecisions).omit({
  id: true,
  createdAt: true,
});

export const insertPublisherTierEvidenceSnapshotSchema = createInsertSchema(publisherTierEvidenceSnapshots).omit({
  id: true,
  createdAt: true,
});

// ============================================================================
// TYPE EXPORTS
// ============================================================================

export type GoldenAgeComic = typeof goldenAgeComics.$inferSelect;
export type InsertGoldenAgeComic = z.infer<typeof insertGoldenAgeComicSchema>;

export type BotJob = typeof botJobs.$inferSelect;
export type InsertBotJob = z.infer<typeof insertBotJobSchema>;

export type DisplayComic = typeof displayComics.$inferSelect;
export type InsertDisplayComic = z.infer<typeof insertDisplayComicSchema>;

export type User = typeof users.$inferSelect;

// P.P.I.B. Types
export type PpibSource = typeof ppibSources.$inferSelect;
export type InsertPpibSource = z.infer<typeof insertPpibSourceSchema>;

export type PpibStory = typeof ppibStories.$inferSelect;
export type InsertPpibStory = z.infer<typeof insertPpibStorySchema>;

export type PpibStoryEntity = typeof ppibStoryEntities.$inferSelect;
export type InsertPpibStoryEntity = z.infer<typeof insertPpibStoryEntitySchema>;

export type PpibCascade = typeof ppibCascades.$inferSelect;
export type InsertPpibCascade = z.infer<typeof insertPpibCascadeSchema>;

export type PpibHouseVisibility = typeof ppibHouseVisibility.$inferSelect;
export type InsertPpibHouseVisibility = z.infer<typeof insertPpibHouseVisibilitySchema>;

export type PpibArchive = typeof ppibArchives.$inferSelect;
export type InsertPpibArchive = z.infer<typeof insertPpibArchiveSchema>;

export type PpibSourceCredibility = typeof ppibSourceCredibility.$inferSelect;

// Phase 3: Story Impact Types
export type PpibStoryImpact = typeof ppibStoryImpacts.$inferSelect;
export type InsertPpibStoryImpact = z.infer<typeof insertPpibStoryImpactSchema>;

// Phase 5: Cascade Cluster Types
export type PpibCascadeCluster = typeof ppibCascadeClusters.$inferSelect;
export type InsertPpibCascadeCluster = z.infer<typeof insertPpibCascadeClusterSchema>;

// NPC Awareness System Types
export type NpcObserver = typeof npcObservers.$inferSelect;
export type InsertNpcObserver = z.infer<typeof insertNpcObserverSchema>;

export type NpcPerceptionEvent = typeof npcPerceptionEvents.$inferSelect;
export type InsertNpcPerceptionEvent = z.infer<typeof insertNpcPerceptionEventSchema>;

export type NpcHouseFilter = typeof npcHouseFilters.$inferSelect;
export type InsertNpcHouseFilter = z.infer<typeof insertNpcHouseFilterSchema>;

export type InsertNpcPressureState = z.infer<typeof insertNpcPressureStateSchema>;

export type InsertNpcDivergenceLog = z.infer<typeof insertNpcDivergenceLogSchema>;

export type InsertNpcMemoryLedger = z.infer<typeof insertNpcMemoryLedgerSchema>;

export type InsertNpcIntentState = z.infer<typeof insertNpcIntentStateSchema>;

// Career Ladder System Types
export type PlayerCareerState = typeof playerCareerState.$inferSelect;
export type InsertPlayerCareerState = z.infer<typeof insertPlayerCareerStateSchema>;

export type TradeResume = typeof tradeResume.$inferSelect;
export type InsertTradeResume = z.infer<typeof insertTradeResumeSchema>;

export type AssociateApplication = typeof associateApplications.$inferSelect;
export type InsertAssociateApplication = z.infer<typeof insertAssociateApplicationSchema>;

export type AssociateCohort = typeof associateCohorts.$inferSelect;
export type InsertAssociateCohort = z.infer<typeof insertAssociateCohortSchema>;

export type AssociateMembershipType = typeof associateMembership.$inferSelect;
export type InsertAssociateMembership = z.infer<typeof insertAssociateMembershipSchema>;

export type AssociateActivityLogType = typeof associateActivityLog.$inferSelect;
export type InsertAssociateActivityLog = z.infer<typeof insertAssociateActivityLogSchema>;

// Publisher Valuation Evidence System Types
export type CuratedPublisher = typeof curatedPublishers.$inferSelect;
export type InsertCuratedPublisher = z.infer<typeof insertCuratedPublisherSchema>;

export type PublisherValuationSource = typeof publisherValuationSources.$inferSelect;
export type InsertPublisherValuationSource = z.infer<typeof insertPublisherValuationSourceSchema>;

export type PublisherValuationRun = typeof publisherValuationRuns.$inferSelect;
export type InsertPublisherValuationRun = z.infer<typeof insertPublisherValuationRunSchema>;

export type PublisherValuationAiOutput = typeof publisherValuationAiOutputs.$inferSelect;
export type InsertPublisherValuationAiOutput = z.infer<typeof insertPublisherValuationAiOutputSchema>;

export type PublisherValuationSection = typeof publisherValuationSections.$inferSelect;
export type InsertPublisherValuationSection = z.infer<typeof insertPublisherValuationSectionSchema>;

export type PublisherValuationNormalized = typeof publisherValuationNormalized.$inferSelect;
export type InsertPublisherValuationNormalized = z.infer<typeof insertPublisherValuationNormalizedSchema>;

export type PublisherValuationSnapshot = typeof publisherValuationSnapshots.$inferSelect;
export type InsertPublisherValuationSnapshot = z.infer<typeof insertPublisherValuationSnapshotSchema>;

export type PublisherTierDecision = typeof publisherTierDecisions.$inferSelect;
export type InsertPublisherTierDecision = z.infer<typeof insertPublisherTierDecisionSchema>;

// ============================================================================
// ANCHOR VALUATION ENGINE (AVE)
// Evidence-based relative strength of IP anchors (characters, franchises, etc)
// This system DOES NOT price assets, assign tiers, or automate decisions
// It produces forensic evidence artifacts for human comparison ONLY
// READ-ONLY evidence layer - no pricing/tier/ranking consumption allowed
// ============================================================================

// Canonical Anchor Types (LOCKED - no hybrids, no inference)
export const anchorTypeEnum = pgEnum('anchor_type', [
  'character',
  'franchise', 
  'object',
  'location',
  'team',
  'series',
  'artifact'
]);

// Valuation Component Keys (FIXED AXES - all anchors evaluated on same set)
export const anchorComponentKeyEnum = pgEnum('anchor_component_key', [
  'publishing_power',    // Comics/books output, reprints, catalog depth
  'media_power',         // Film/TV presence & performance
  'licensing_power',     // Toys, apparel, collectibles
  'gaming_power',        // Video games, mobile, tabletop
  'international_power', // Non-US reach
  'longevity',           // Decades of relevance
  'rights_clarity',      // Centralized vs fragmented rights
  'scarcity_uniqueness'  // Replaceability
]);

// 1. anchor_entities - Core anchor registry
export const anchorEntities = pgTable("anchor_entities", {
  id: uuid("id").primaryKey().defaultRandom(),
  anchorName: varchar("anchor_name", { length: 255 }).notNull(),
  anchorType: anchorTypeEnum("anchor_type").notNull(),
  primaryPublisherId: varchar("primary_publisher_id").references(() => curatedPublishers.id),
  aliases: jsonb("aliases"), // Alternative names for the anchor
  description: text("description"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("idx_anchor_entities_name").on(table.anchorName),
  index("idx_anchor_entities_type").on(table.anchorType),
  index("idx_anchor_entities_publisher").on(table.primaryPublisherId),
]);

// 2. anchor_valuation_runs - Batch extraction jobs
export const anchorValuationRuns = pgTable("anchor_valuation_runs", {
  id: uuid("id").primaryKey().defaultRandom(),
  triggeredBy: varchar("triggered_by", { length: 100 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default('pending'), // pending, complete, failed
  aiModelsUsed: jsonb("ai_models_used"),
  anchorCount: integer("anchor_count").default(0),
  componentCount: integer("component_count").default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
}, (table) => [
  index("idx_anchor_runs_status").on(table.status),
  index("idx_anchor_runs_created").on(table.createdAt),
]);

// 3. anchor_valuation_ai_outputs - STAGING (raw AI responses)
export const anchorValuationAiOutputs = pgTable("anchor_valuation_ai_outputs", {
  id: uuid("id").primaryKey().defaultRandom(),
  runId: uuid("run_id").notNull().references(() => anchorValuationRuns.id),
  modelId: varchar("model_id", { length: 100 }).notNull(),
  anchorId: uuid("anchor_id").notNull().references(() => anchorEntities.id),
  componentKey: anchorComponentKeyEnum("component_key").notNull(),
  rawPayload: jsonb("raw_payload"),
  extractedValue: real("extracted_value"), // nullable - may be unavailable
  confidence: real("confidence"), // 0-1
  notAvailableFlag: boolean("not_available_flag").default(false),
  rationale: text("rationale"),
  sourceCitations: jsonb("source_citations"), // text[]
  retryCount: integer("retry_count").default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("idx_anchor_ai_run").on(table.runId),
  index("idx_anchor_ai_model").on(table.modelId),
  index("idx_anchor_ai_anchor").on(table.anchorId),
  index("idx_anchor_ai_component").on(table.componentKey),
  index("idx_anchor_ai_anchor_component").on(table.anchorId, table.componentKey),
]);

// 4. anchor_valuation_sections - AGGREGATED values per anchor×component
export const anchorValuationSections = pgTable("anchor_valuation_sections", {
  id: uuid("id").primaryKey().defaultRandom(),
  anchorId: uuid("anchor_id").notNull().references(() => anchorEntities.id),
  componentKey: anchorComponentKeyEnum("component_key").notNull(),
  aggregatedValue: real("aggregated_value"), // nullable if not available
  meanConfidence: real("mean_confidence"),
  aiDisagreementScore: real("ai_disagreement_score"), // 0-1: high = signal
  completeness: real("completeness"), // 0-1: percentage of models that returned data
  sourceCount: integer("source_count").default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("idx_anchor_sections_anchor").on(table.anchorId),
  index("idx_anchor_sections_component").on(table.componentKey),
  index("idx_anchor_sections_anchor_component").on(table.anchorId, table.componentKey),
]);

// 5. anchor_valuation_normalized - Per-component normalization (0-1 scale)
// PHASE 5: Non-composite normalization only. NO composite scores, NO ranking, NO tiers.
export const anchorValuationNormalized = pgTable("anchor_valuation_normalized", {
  id: uuid("id").primaryKey().defaultRandom(),
  anchorId: uuid("anchor_id").notNull().references(() => anchorEntities.id),
  componentKey: anchorComponentKeyEnum("component_key").notNull(),
  normalizedScore: real("normalized_score"), // 0-1 after normalization
  normalizationMethod: varchar("normalization_method", { length: 50 }).notNull(),
  // Methods: log_normalization, min_max, rank_percentile, categorical_scalar
  rawValueUsed: real("raw_value_used"),
  variance: real("variance"), // Statistical variance across data points (if applicable)
  disagreementScore: real("disagreement_score"), // 0-1: measures uncertainty/spread in evidence
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("idx_anchor_norm_anchor").on(table.anchorId),
  index("idx_anchor_norm_component").on(table.componentKey),
  index("idx_anchor_norm_method").on(table.normalizationMethod),
]);

// 6. anchor_snapshots - Point-in-time evidence captures
export const anchorSnapshots = pgTable("anchor_snapshots", {
  id: uuid("id").primaryKey().defaultRandom(),
  anchorId: uuid("anchor_id").notNull().references(() => anchorEntities.id),
  runId: uuid("run_id").references(() => anchorValuationRuns.id),
  snapshotHash: varchar("snapshot_hash", { length: 64 }), // SHA256 of evidence state
  completenessScore: real("completeness_score"), // Overall data quality
  componentsPresent: integer("components_present").default(0),
  componentsMissing: integer("components_missing").default(0),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("idx_anchor_snap_anchor").on(table.anchorId),
  index("idx_anchor_snap_run").on(table.runId),
  index("idx_anchor_snap_created").on(table.createdAt),
]);

// Insert schemas for AVE
export const insertAnchorEntitySchema = createInsertSchema(anchorEntities).omit({
  id: true,
  createdAt: true,
});

export const insertAnchorValuationRunSchema = createInsertSchema(anchorValuationRuns).omit({
  id: true,
  createdAt: true,
});

export const insertAnchorValuationAiOutputSchema = createInsertSchema(anchorValuationAiOutputs).omit({
  id: true,
  createdAt: true,
});

export const insertAnchorValuationSectionSchema = createInsertSchema(anchorValuationSections).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertAnchorValuationNormalizedSchema = createInsertSchema(anchorValuationNormalized).omit({
  id: true,
  createdAt: true,
});

export const insertAnchorSnapshotSchema = createInsertSchema(anchorSnapshots).omit({
  id: true,
  createdAt: true,
});

// AVE Type Exports
export type AnchorEntity = typeof anchorEntities.$inferSelect;
export type InsertAnchorEntity = z.infer<typeof insertAnchorEntitySchema>;

export type AnchorValuationRun = typeof anchorValuationRuns.$inferSelect;
export type InsertAnchorValuationRun = z.infer<typeof insertAnchorValuationRunSchema>;

export type AnchorValuationAiOutput = typeof anchorValuationAiOutputs.$inferSelect;
export type InsertAnchorValuationAiOutput = z.infer<typeof insertAnchorValuationAiOutputSchema>;

export type AnchorValuationSection = typeof anchorValuationSections.$inferSelect;
export type InsertAnchorValuationSection = z.infer<typeof insertAnchorValuationSectionSchema>;

export type AnchorValuationNormalized = typeof anchorValuationNormalized.$inferSelect;
export type InsertAnchorValuationNormalized = z.infer<typeof insertAnchorValuationNormalizedSchema>;

export type AnchorSnapshot = typeof anchorSnapshots.$inferSelect;
export type InsertAnchorSnapshot = z.infer<typeof insertAnchorSnapshotSchema>;

// Anchor component definitions for reference (descriptive, not predictive)
export const ANCHOR_COMPONENT_DEFINITIONS = {
  publishing_power: {
    name: 'Publishing Power',
    meaning: 'Comics/books output, reprints, catalog depth',
    normalization: 'log_normalization'
  },
  media_power: {
    name: 'Media Power',
    meaning: 'Film/TV presence & performance',
    normalization: 'log_normalization'
  },
  licensing_power: {
    name: 'Licensing Power',
    meaning: 'Toys, apparel, collectibles',
    normalization: 'log_normalization'
  },
  gaming_power: {
    name: 'Gaming Power',
    meaning: 'Video games, mobile, tabletop',
    normalization: 'min_max'
  },
  international_power: {
    name: 'International Power',
    meaning: 'Non-US reach',
    normalization: 'log_normalization'
  },
  longevity: {
    name: 'Longevity',
    meaning: 'Decades of relevance',
    normalization: 'rank_percentile'
  },
  rights_clarity: {
    name: 'Rights Clarity',
    meaning: 'Centralized vs fragmented rights',
    normalization: 'categorical_scalar'
  },
  scarcity_uniqueness: {
    name: 'Scarcity/Uniqueness',
    meaning: 'Replaceability',
    normalization: 'rank_percentile'
  }
} as const;

// ============================================================================
// VARIANT-COLLAPSE SCHEMA (THREE-TIER ARCHITECTURE)
// issue_spine → issue_variant → equity_expression
// One book, many expressions - enforced at database level
// ============================================================================

// Variant significance types
export type VariantSignificance = 'CANON' | 'MAJOR' | 'MINOR' | 'INCENTIVE' | 'NOVELTY';
export type GradingCompany = 'CGC' | 'CBCS' | 'PGX' | 'RAW';
export type LabelType = 'Universal' | 'Qualified' | 'Modified' | 'Signature';
export type DistributionType = 'Direct' | 'Newsstand' | 'Foreign';

// 1. ISSUE SPINE - The canonical book identity (IMMUTABLE)
export const issueSpine = pgTable("issue_spine", {
  id: uuid("id").primaryKey().defaultRandom(),
  
  seriesTitle: text("series_title").notNull(),
  issueNumber: text("issue_number").notNull(),
  volume: text("volume"),
  publisher: text("publisher").notNull(),
  coverDate: timestamp("cover_date"),
  
  era: text("era").notNull(), // Golden / Silver / Bronze / Copper / Modern / Post-Modern
  historicalSignificance: text("historical_significance"), // Curated description
  narrativeFlags: jsonb("narrative_flags").default('{}'), // {firstAppearance: [], death: [], origin: [], etc}
  
  coreSynopsis: text("core_synopsis"), // Story summary - never varies per variant
  
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("idx_issue_spine_series").on(table.seriesTitle),
  index("idx_issue_spine_publisher").on(table.publisher),
  index("idx_issue_spine_era").on(table.era),
]);

// 2. ISSUE VARIANT - Art + collector distinction
export const issueVariant = pgTable("issue_variant", {
  id: uuid("id").primaryKey().defaultRandom(),
  issueSpineId: uuid("issue_spine_id").notNull().references(() => issueSpine.id, { onDelete: 'cascade' }),
  
  variantCode: text("variant_code").notNull(), // A, B, Newsstand, 1:25, Convention, etc
  variantType: text("variant_type").notNull(), // CANON | MAJOR | MINOR | INCENTIVE | NOVELTY
  
  coverImageUrl: text("cover_image_url").notNull(),
  coverArtist: text("cover_artist"), // Can override spine's cover artist
  variantDescription: text("variant_description"), // Max 2000 chars - annotation, not rewrite
  
  printingNotes: text("printing_notes"), // Variant-specific printing info
  scarcityNotes: text("scarcity_notes"), // Known population info
  
  isPrimary: boolean("is_primary").default(false), // Only one true per spine
  
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("idx_issue_variant_spine").on(table.issueSpineId),
  index("idx_issue_variant_type").on(table.variantType),
]);

// 3. EQUITY EXPRESSION - The market instrument (~1M records)
export const equityExpression = pgTable("equity_expression", {
  id: uuid("id").primaryKey().defaultRandom(),
  
  issueSpineId: uuid("issue_spine_id").notNull().references(() => issueSpine.id),
  issueVariantId: uuid("issue_variant_id").notNull().references(() => issueVariant.id),
  
  gradingCompany: text("grading_company").notNull(), // CGC, CBCS, PGX, RAW
  grade: real("grade").notNull(), // 0.5 to 10.0
  label: text("label").notNull(), // Universal / Qualified / Modified / Signature
  distribution: text("distribution").notNull(), // Direct / Newsstand / Foreign
  
  ticker: text("ticker").notNull(), // Canonical ticker: ACTC-001-CGC-98-U
  
  isActive: boolean("is_active").default(true),
  
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("idx_equity_spine").on(table.issueSpineId),
  index("idx_equity_variant").on(table.issueVariantId),
  index("idx_equity_ticker").on(table.ticker),
  index("idx_equity_company_grade").on(table.gradingCompany, table.grade),
]);

// 4. RARITY SCORING - Calculated composite score for each equity
export const rarityScore = pgTable("rarity_score", {
  id: uuid("id").primaryKey().defaultRandom(),
  equityExpressionId: uuid("equity_expression_id").notNull().references(() => equityExpression.id),
  
  // Component scores (0-100 each)
  censusScarcity: real("census_scarcity").default(0), // CGC population data
  eraWeight: real("era_weight").default(0), // Golden > Silver > Bronze...
  keyScore: real("key_score").default(0), // First appearance, death, origin
  gradeDistribution: real("grade_distribution").default(0), // Rarity of this grade
  tradeVelocity: real("trade_velocity").default(0), // Recent trading activity
  
  // Composite score (weighted average)
  compositeScore: real("composite_score").default(0), // 0-100
  
  // Tier derived from composite score
  rarityTier: text("rarity_tier").default('Common'), // Common/Uncommon/Rare/Epic/Legendary
  
  // Confidence level
  confidence: text("confidence").default('UNKNOWN'), // VERIFIED / ESTIMATED / UNKNOWN
  
  calculatedAt: timestamp("calculated_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("idx_rarity_equity").on(table.equityExpressionId),
  index("idx_rarity_tier").on(table.rarityTier),
  index("idx_rarity_composite").on(table.compositeScore),
]);

// 5. STRESS SNAPSHOT - Immutable market stress records for post-mortems
export const marketStressSnapshot = pgTable("market_stress_snapshot", {
  id: uuid("id").primaryKey().defaultRandom(),
  
  assetId: uuid("asset_id").notNull(),
  liquidityState: text("liquidity_state").notNull(), // OPEN / THIN / STRESSED / LOCKED
  spread: real("spread"),
  sizeAtBest: integer("size_at_best"),
  depthVisible: boolean("depth_visible"),
  
  triggeringEvent: text("triggering_event"), // News, probe, volatility
  dominantDeskBehavior: text("dominant_desk_behavior"), // Withdrawal, widening
  
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("idx_stress_asset").on(table.assetId),
  index("idx_stress_state").on(table.liquidityState),
  index("idx_stress_time").on(table.createdAt),
]);

// Insert schemas for variant-collapse tables
export const insertIssueSpineSchema = createInsertSchema(issueSpine).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertIssueVariantSchema = createInsertSchema(issueVariant).omit({
  id: true,
  createdAt: true,
});

export const insertEquityExpressionSchema = createInsertSchema(equityExpression).omit({
  id: true,
  createdAt: true,
});

export const insertRarityScoreSchema = createInsertSchema(rarityScore).omit({
  id: true,
  calculatedAt: true,
  updatedAt: true,
});

export const insertMarketStressSnapshotSchema = createInsertSchema(marketStressSnapshot).omit({
  id: true,
  createdAt: true,
});

// Type exports for variant-collapse
export type IssueSpine = typeof issueSpine.$inferSelect;
export type InsertIssueSpine = z.infer<typeof insertIssueSpineSchema>;

export type IssueVariant = typeof issueVariant.$inferSelect;
export type InsertIssueVariant = z.infer<typeof insertIssueVariantSchema>;

export type EquityExpression = typeof equityExpression.$inferSelect;
export type InsertEquityExpression = z.infer<typeof insertEquityExpressionSchema>;

export type RarityScore = typeof rarityScore.$inferSelect;
export type InsertRarityScore = z.infer<typeof insertRarityScoreSchema>;

export type MarketStressSnapshot = typeof marketStressSnapshot.$inferSelect;
export type InsertMarketStressSnapshot = z.infer<typeof insertMarketStressSnapshotSchema>;

// ============================================================================
// RARITY TIER THRESHOLDS (Config-driven, not hardcoded)
// ============================================================================
export const RARITY_TIERS = {
  LEGENDARY: { min: 80, max: 100, color: '#FFD700', label: 'Legendary' },
  EPIC: { min: 60, max: 79, color: '#A855F7', label: 'Epic' },
  RARE: { min: 40, max: 59, color: '#3B82F6', label: 'Rare' },
  UNCOMMON: { min: 20, max: 39, color: '#22C55E', label: 'Uncommon' },
  COMMON: { min: 0, max: 19, color: '#6B7280', label: 'Common' },
} as const;

export function getRarityTier(score: number): keyof typeof RARITY_TIERS {
  if (score >= 80) return 'LEGENDARY';
  if (score >= 60) return 'EPIC';
  if (score >= 40) return 'RARE';
  if (score >= 20) return 'UNCOMMON';
  return 'COMMON';
}

export function getRarityColor(score: number): string {
  return RARITY_TIERS[getRarityTier(score)].color;
}

// ============================================================================
// RELATIONSHIP WEIGHTING CONFIG (Machine-readable)
// ============================================================================
export const RELATIONSHIP_WEIGHTS = {
  type_weights: {
    CHARACTER: 1.0,
    CREATOR: 0.9,
    TEAM: 0.7,
    LOCATION: 0.6,
    GADGET: 0.5,
    ETF: 0.4,
    INDEX: 0.3,
  },
  variant_significance: {
    CANON: 1.0,
    MAJOR: 1.6,
    MINOR: 1.2,
    INCENTIVE: 1.1,
    NOVELTY: 0.8,
  },
  proximity: {
    DIRECT: 1.0,
    SECONDARY: 0.7,
    TERTIARY: 0.4,
  },
  display_rules: {
    max_visible_per_section: 6,
    always_show_if_score_above: 1.4,
    collapse_below: 0.6,
  },
  decay_curves: {
    CHARACTER: { half_life_days: 540, floor: 0.25 },
    TEAM: { half_life_days: 720, floor: 0.30 },
    LOCATION: { half_life_days: 900, floor: 0.35 },
    GADGET: { half_life_days: 420, floor: 0.20 },
    CREATOR: { half_life_days: 1800, floor: 0.60 },
    PUBLISHER: { half_life_days: 5000, floor: 0.75 },
  },
} as const;

// ============================================================================
// CHARACTER DATABASE - Real character data from Kaggle datasets
// Source: FiveThirtyEight + Complete Superhero Dataset
// ============================================================================

export const characters = pgTable("characters", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  
  // IDENTITY
  name: varchar("name", { length: 255 }).notNull(),
  alterEgo: varchar("alter_ego", { length: 255 }), // Bruce Wayne, Peter Parker
  publisher: varchar("publisher", { length: 100 }).notNull(), // Marvel, DC
  
  // FIRST APPEARANCE (for key issue premium)
  firstAppearanceIssue: varchar("first_appearance_issue", { length: 255 }),
  firstAppearanceYear: integer("first_appearance_year"),
  firstAppearanceMonth: integer("first_appearance_month"),
  
  // APPEARANCES (primary valuation driver)
  totalAppearances: integer("total_appearances").default(0),
  majorAppearances: integer("major_appearances").default(0), // starring roles
  
  // CHARACTER ATTRIBUTES
  alignment: varchar("alignment", { length: 50 }), // Good, Bad, Neutral
  identity: varchar("identity", { length: 100 }), // Secret, Public, No Dual
  status: varchar("status", { length: 50 }), // Living, Deceased
  gender: varchar("gender", { length: 50 }),
  
  // ABILITIES/POWERS (JSON array of power names)
  abilities: jsonb("abilities"), // ['Super Strength', 'Flight', 'Heat Vision']
  abilityScore: integer("ability_score").default(50), // 0-100 composite power rating
  
  // MEDIA ADAPTATIONS (valuation bonus)
  movieAppearances: integer("movie_appearances").default(0),
  tvAppearances: integer("tv_appearances").default(0),
  gameAppearances: integer("game_appearances").default(0),
  mediaScore: integer("media_score").default(0), // composite media presence
  
  // VALUATION (computed from above)
  baseValuation: real("base_valuation").default(0), // WAV in dollars
  valuationTier: varchar("valuation_tier", { length: 50 }), // mythic, legendary, epic, rare, uncommon, common
  
  // SERIES LINKING
  primarySeries: varchar("primary_series", { length: 255 }), // main comic series
  seriesMatched: boolean("series_matched").default(false), // linked to price_history
  
  // DATA SOURCE TRACKING
  kaggleSource: varchar("kaggle_source", { length: 100 }), // fivethirtyeight, superhero_db
  importedAt: timestamp("imported_at").defaultNow(),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_characters_name").on(table.name),
  index("idx_characters_publisher").on(table.publisher),
  index("idx_characters_appearances").on(table.totalAppearances),
  index("idx_characters_valuation").on(table.baseValuation),
]);

// Character to Series linking table (many-to-many)
export const characterSeriesLinks = pgTable("character_series_links", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  characterId: varchar("character_id").references(() => characters.id),
  seriesName: varchar("series_name", { length: 500 }).notNull(),
  appearanceCount: integer("appearance_count").default(0),
  isMainCharacter: boolean("is_main_character").default(false),
  matchConfidence: real("match_confidence").default(0), // 0-1 fuzzy match score
  createdAt: timestamp("created_at").defaultNow(),
});

// Character valuation formula weights
export const CHARACTER_VALUATION_WEIGHTS = {
  appearances: 0.40, // 40% of value from issue appearances
  firstAppearance: 0.20, // 20% from first appearance key issue premium
  abilities: 0.15, // 15% from power level
  media: 0.15, // 15% from movie/TV adaptations
  publisher: 0.10, // 10% from publisher credit (Marvel/DC premium)
} as const;

// Character valuation tiers
export const CHARACTER_TIERS = {
  MYTHIC: { min: 100000, label: 'Mythic', color: '#FFD700' }, // $100k+
  LEGENDARY: { min: 25000, label: 'Legendary', color: '#FF6B35' }, // $25k-$100k
  EPIC: { min: 5000, label: 'Epic', color: '#A855F7' }, // $5k-$25k
  RARE: { min: 1000, label: 'Rare', color: '#3B82F6' }, // $1k-$5k
  UNCOMMON: { min: 100, label: 'Uncommon', color: '#22C55E' }, // $100-$1k
  COMMON: { min: 0, label: 'Common', color: '#6B7280' }, // <$100
} as const;

// ============================================================================
// RARITY SCORING FORMULA WEIGHTS
// ============================================================================
export const RARITY_WEIGHTS = {
  census_scarcity: 0.30,
  era_weight: 0.25,
  key_score: 0.25,
  grade_distribution: 0.10,
  trade_velocity: 0.10,
} as const;

export function calculateRarityScore(components: {
  censusScarcity: number;
  eraWeight: number;
  keyScore: number;
  gradeDistribution: number;
  tradeVelocity: number;
}): number {
  return Math.min(100, Math.max(0,
    components.censusScarcity * RARITY_WEIGHTS.census_scarcity +
    components.eraWeight * RARITY_WEIGHTS.era_weight +
    components.keyScore * RARITY_WEIGHTS.key_score +
    components.gradeDistribution * RARITY_WEIGHTS.grade_distribution +
    components.tradeVelocity * RARITY_WEIGHTS.trade_velocity
  ));
}

// ============================================================================
// EXPOSURE LAYER TABLES - DECLARED BUT LOCKED
// These tables define exposure-based assets (character, team, gadget, location, etc.)
// Assets are NOT rendered in tickers until tables contain canonical rows
// Tables exist for schema completeness - population is separate process
// ============================================================================

// Exposure type enumeration
export type ExposureType = 'character' | 'team' | 'franchise' | 'creator' | 'gadget' | 'location' | 'event' | 'art';

// Exposure Definitions - declares what exposure types exist and their configuration
export const exposureDefinitions = pgTable("exposure_definitions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  
  // Type identity
  exposureType: varchar("exposure_type", { length: 50 }).notNull().unique(), // character, team, gadget, location, etc.
  tickerPrefix: varchar("ticker_prefix", { length: 10 }).notNull().unique(), // CHR, TEM, GAD, LOC, etc.
  displayName: varchar("display_name", { length: 100 }).notNull(), // "Character", "Team", etc.
  description: text("description"),
  
  // Pricing configuration
  pricingModel: varchar("pricing_model", { length: 50 }).notNull().default("weighted_aggregate"), // weighted_aggregate, simple_average, max_component
  minComponents: integer("min_components").default(1), // minimum component comics to be priced
  
  // Display configuration
  isActive: boolean("is_active").default(false), // LOCKED until canonical data exists
  displayOrder: integer("display_order").default(0),
  iconName: varchar("icon_name", { length: 50 }), // lucide icon name
  color: varchar("color", { length: 20 }), // hex color for UI
  
  // Decay configuration
  decayHalfLifeDays: integer("decay_half_life_days").default(540),
  decayFloor: real("decay_floor").default(0.25),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_exposure_def_type").on(table.exposureType),
  index("idx_exposure_def_active").on(table.isActive),
]);

// Exposure Components - maps which comics/assets contribute to each exposure
export const exposureComponents = pgTable("exposure_components", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  
  // Parent exposure reference
  exposureDefinitionId: varchar("exposure_definition_id").references(() => exposureDefinitions.id).notNull(),
  exposureName: varchar("exposure_name", { length: 255 }).notNull(), // "Spider-Man", "X-Men", "Infinity Gauntlet"
  exposureTicker: varchar("exposure_ticker", { length: 50 }).notNull(), // CHR-SPDR, TEM-XMEN, GAD-INFG
  
  // Component comic reference (links to price_history)
  componentPriceHistoryId: varchar("component_price_history_id"), // FK to supabase price_history
  componentTitle: varchar("component_title", { length: 500 }).notNull(),
  componentSeries: varchar("component_series", { length: 255 }),
  componentIssue: varchar("component_issue", { length: 50 }),
  
  // Component weighting
  weight: real("weight").default(1.0), // contribution weight to exposure price
  appearanceType: varchar("appearance_type", { length: 50 }), // 'first', 'major', 'minor', 'cameo'
  isKeyIssue: boolean("is_key_issue").default(false),
  keyReason: varchar("key_reason", { length: 255 }), // "First appearance", "Death of", etc.
  
  // Match metadata
  matchConfidence: real("match_confidence").default(1.0), // 0-1 how sure we are about this link
  matchSource: varchar("match_source", { length: 100 }), // 'manual', 'gcd', 'ai_matched', 'kaggle'
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_exposure_comp_def").on(table.exposureDefinitionId),
  index("idx_exposure_comp_ticker").on(table.exposureTicker),
  index("idx_exposure_comp_price_history").on(table.componentPriceHistoryId),
]);

// Exposure Prices - calculated prices for exposure-based assets
export const exposurePrices = pgTable("exposure_prices", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  
  // Exposure identity
  exposureTicker: varchar("exposure_ticker", { length: 50 }).notNull(), // CHR-SPDR, TEM-XMEN
  exposureType: varchar("exposure_type", { length: 50 }).notNull(), // character, team, etc.
  exposureName: varchar("exposure_name", { length: 255 }).notNull(), // "Spider-Man", "X-Men"
  
  // Price data
  currentPrice: real("current_price").notNull(),
  previousPrice: real("previous_price"),
  priceDelta: real("price_delta"),
  priceDeltaPercent: real("price_delta_percent"),
  
  // Component stats
  componentCount: integer("component_count").default(0), // how many comics contribute
  totalComponentValue: real("total_component_value"), // sum of all component prices
  weightedAveragePrice: real("weighted_average_price"), // WAV of components
  
  // Confidence and validity
  priceConfidence: real("price_confidence").default(1.0), // 0-1 based on component data quality
  isStale: boolean("is_stale").default(false), // true if components haven't been recalculated recently
  lastCalculatedAt: timestamp("last_calculated_at"),
  
  // Display eligibility (LOCKED until sufficient data)
  isDisplayEligible: boolean("is_display_eligible").default(false), // false until minimum components met
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_exposure_price_ticker").on(table.exposureTicker),
  index("idx_exposure_price_type").on(table.exposureType),
  index("idx_exposure_price_eligible").on(table.isDisplayEligible),
]);

// ============================================================================
// PHASE 6 — EVENT GOVERNANCE (CONSTITUTIONAL LAYER)
// Observation is free. Action is expensive.
// ============================================================================

export const governanceEvents = pgTable("governance_events", {
  id: varchar("id", { length: 100 }).primaryKey(),
  
  storyId: varchar("story_id", { length: 100 }),
  headline: text("headline"),
  
  qualificationState: varchar("qualification_state", { length: 20 }).notNull(),
  convergenceScore: integer("convergence_score").default(0),
  sourceCount: integer("source_count").default(0),
  sentimentAlignment: real("sentiment_alignment").default(0),
  exposureRelevance: real("exposure_relevance").default(1.0),
  persistenceHours: real("persistence_hours").default(0),
  affectedExposures: jsonb("affected_exposures").default([]),
  
  expiresAt: timestamp("expires_at"),
  
  oracleVerdict: varchar("oracle_verdict", { length: 20 }),
  oracleVerdictAt: timestamp("oracle_verdict_at"),
  oracleReasoning: text("oracle_reasoning"),
  
  shieldDecision: varchar("shield_decision", { length: 20 }),
  shieldDecisionAt: timestamp("shield_decision_at"),
  shieldReasoning: text("shield_reasoning"),
  
  isExecuted: boolean("is_executed").default(false),
  executedAt: timestamp("executed_at"),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_gov_events_state").on(table.qualificationState),
  index("idx_gov_events_oracle").on(table.oracleVerdict),
  index("idx_gov_events_expires").on(table.expiresAt),
]);

export const oracleAttestations = pgTable("oracle_attestations", {
  id: varchar("id", { length: 100 }).primaryKey().default(sql`gen_random_uuid()`),
  
  eventId: varchar("event_id", { length: 100 }).notNull(),
  verdict: varchar("verdict", { length: 20 }).notNull(),
  reasoning: text("reasoning"),
  ruleChecks: jsonb("rule_checks").default({}),
  
  attestedAt: timestamp("attested_at").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_oracle_att_event").on(table.eventId),
  index("idx_oracle_att_verdict").on(table.verdict),
]);

// ============================================================================
// PHASE 7 — PERMISSIONED MOTION (SOFT MODIFIERS)
// Reality may move prices, but only temporarily.
// Nothing sticks unless it is reaffirmed.
// ============================================================================

export const softModifiers = pgTable("soft_modifiers", {
  id: varchar("id", { length: 100 }).primaryKey(),
  
  eventId: varchar("event_id", { length: 100 }).notNull(),
  exposureId: varchar("exposure_id", { length: 100 }).notNull(),
  
  modifierType: varchar("modifier_type", { length: 50 }).notNull(),
  magnitude: real("magnitude").notNull(),
  
  appliedAt: timestamp("applied_at").notNull(),
  decayStartsAt: timestamp("decay_starts_at").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  decayFunction: varchar("decay_function", { length: 20 }).default("LINEAR"),
  
  cause: text("cause"),
  
  isActive: boolean("is_active").default(true),
  wasReverted: boolean("was_reverted").default(false),
  revertedAt: timestamp("reverted_at"),
  
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_soft_mod_exposure").on(table.exposureId),
  index("idx_soft_mod_type").on(table.modifierType),
  index("idx_soft_mod_active").on(table.isActive),
  index("idx_soft_mod_expires").on(table.expiresAt),
]);

// ============================================================================
// PHASE 8 — EXPOSURE MEMORY
// Memory without narrative. Repeated events leave statistical bias, not story.
// ============================================================================

// ============================================================================
// PHASE 9 — EXPOSURE SCARS
// Rare, expensive, governance-approved permanence.
// Scars compress future volatility envelopes. They never heal.
// ============================================================================

export const exposureScars = pgTable("exposure_scars", {
  id: varchar("id", { length: 100 }).primaryKey(),
  exposureId: varchar("exposure_id", { length: 100 }).notNull(),
  
  scarType: varchar("scar_type", { length: 50 }).notNull(),
  
  envelopeCompression: real("envelope_compression").notNull(),
  
  eventId: varchar("event_id", { length: 100 }).notNull(),
  cause: text("cause").notNull(),
  
  oracleApproval: boolean("oracle_approval").notNull().default(false),
  shieldApproval: boolean("shield_approval").notNull().default(false),
  
  appliedAt: timestamp("applied_at").notNull(),
  appliedBy: varchar("applied_by", { length: 100 }),
  
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_scars_exposure").on(table.exposureId),
  index("idx_scars_type").on(table.scarType),
  index("idx_scars_unique_type").on(table.exposureId, table.scarType),
]);

export const exposureMemory = pgTable("exposure_memory", {
  id: varchar("id", { length: 100 }).primaryKey(),
  exposureId: varchar("exposure_id", { length: 100 }).notNull(),
  
  modifierType: varchar("modifier_type", { length: 50 }).notNull(),
  
  eventCount: integer("event_count").notNull().default(0),
  lastEventAt: timestamp("last_event_at"),
  firstEventAt: timestamp("first_event_at"),
  
  sensitivityMultiplier: real("sensitivity_multiplier").notNull().default(1.0),
  
  cumulativeMagnitude: real("cumulative_magnitude").notNull().default(0),
  averageMagnitude: real("average_magnitude").notNull().default(0),
  
  memoryDecayRate: real("memory_decay_rate").notNull().default(0.1),
  lastDecayAt: timestamp("last_decay_at"),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_exp_mem_exposure").on(table.exposureId),
  index("idx_exp_mem_type").on(table.modifierType),
]);

// ============================================================================
// KEY ISSUE EVENTS — Single authoritative source for comic significance
// Each row is ONE significance event (first appearance, death, cameo, etc.)
// One issue can have MULTIPLE events (e.g., first appearance AND death)
// ============================================================================

export const keyIssueEventTypeEnum = pgEnum('key_issue_event_type', [
  'FIRST_APPEARANCE',
  'FIRST_CAMEO',
  'FIRST_COVER',
  'FIRST_FULL',
  'FIRST_TEAM',
  'FIRST_VILLAIN',
  'FIRST_COSTUME',
  'FIRST_ORIGIN',
  'DEATH',
  'RESURRECTION',
  'WEDDING',
  'IDENTITY_REVEAL',
  'CROSSOVER',
  'STORY_ARC_START',
  'STORY_ARC_END',
  'STORY_ARC_KEY',
  'ORIGIN',
  'RETCON',
  'NEW_POWER',
  'TITLE_CHANGE',
  'VOLUME_START',
  'VOLUME_END',
  'FINAL_ISSUE',
  'ANNIVERSARY',
  'LANDMARK_NUMBER',
  'CREATOR_RUN_START',
  'CREATOR_RUN_END',
  'CREATOR_FIRST_WORK',
  'HISTORIC_COVER',
  'BANNED_ISSUE',
  'RECALLED',
  'ERROR_VARIANT',
  'LOW_PRINT_RUN',
  'NEWSSTAND_ONLY',
  'DIRECT_ONLY',
  'CGC_CENSUS_LOW',
  'MEDIA_ADAPTATION_SOURCE',
  'PRICE_RECORD',
  'OTHER',
]);

export const keyIssueSignificanceEnum = pgEnum('key_issue_significance', [
  'MEGA_KEY',
  'MAJOR_KEY',
  'MINOR_KEY',
  'MICRO_KEY',
  'NOTABLE',
]);

export const keyIssueEvents = pgTable("key_issue_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),

  series: varchar("series", { length: 500 }).notNull(),
  issueNumber: varchar("issue_number", { length: 50 }).notNull(),
  publisher: varchar("publisher", { length: 255 }).notNull(),
  coverYear: integer("cover_year"),

  eventType: keyIssueEventTypeEnum("event_type").notNull(),
  significance: keyIssueSignificanceEnum("significance").notNull(),

  characterName: varchar("character_name", { length: 255 }),
  teamName: varchar("team_name", { length: 255 }),
  creatorName: varchar("creator_name", { length: 255 }),
  villainName: varchar("villain_name", { length: 255 }),

  storyArcName: varchar("story_arc_name", { length: 500 }),
  storyArcPartNumber: integer("story_arc_part_number"),
  storyArcTotalParts: integer("story_arc_total_parts"),

  description: text("description").notNull(),
  notes: text("notes"),

  era: varchar("era", { length: 50 }),

  sourceAttribution: varchar("source_attribution", { length: 255 }),
  verified: boolean("verified").default(false),
  verifiedBy: varchar("verified_by", { length: 100 }),

  goldenAgeCoverId: varchar("golden_age_cover_id"),
  issueSpineId: uuid("issue_spine_id"),

  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_kie_series_issue").on(table.series, table.issueNumber),
  index("idx_kie_publisher").on(table.publisher),
  index("idx_kie_event_type").on(table.eventType),
  index("idx_kie_significance").on(table.significance),
  index("idx_kie_character").on(table.characterName),
  index("idx_kie_team").on(table.teamName),
  index("idx_kie_creator").on(table.creatorName),
  index("idx_kie_story_arc").on(table.storyArcName),
  index("idx_kie_year").on(table.coverYear),
  index("idx_kie_era").on(table.era),
]);

// ============================================================================
// P₀ ANCHORING — Multi-Source Graded Price System
// P₀ = CGC 9.8 Universal baseline price
// Tables created via raw SQL migration (server/pricing/p0AnchoringSchema.sql)
// Drizzle definitions here for documentation and type generation only
// ============================================================================

export const gradedPriceClaims = pgTable("graded_price_claims", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  rawFactId: uuid("raw_fact_id"),
  sourceName: text("source_name").notNull(),
  sourceUrl: text("source_url"),
  series: text("series").notNull(),
  issueNumber: text("issue_number").notNull(),
  variantKey: text("variant_key").default("standard"),
  publisher: text("publisher"),
  year: integer("year"),
  gradingCompany: text("grading_company").notNull().default("cgc"),
  grade: numeric("grade", { precision: 4, scale: 1 }).notNull(),
  labelModifier: text("label_modifier").default("universal"),
  priceUsd: numeric("price_usd", { precision: 12, scale: 2 }).notNull(),
  saleDate: date("sale_date"),
  dataType: text("data_type").notNull().default("fmv"),
  currencyOriginal: text("currency_original").default("USD"),
  claimStatus: text("claim_status").default("pending"),
  ingestedAt: timestamp("ingested_at", { withTimezone: true }).defaultNow(),
  validatedAt: timestamp("validated_at", { withTimezone: true }),
}, (table) => [
  index("idx_gpc_series_issue").on(table.series, table.issueNumber),
  index("idx_gpc_source").on(table.sourceName),
  index("idx_gpc_grade").on(table.gradingCompany, table.grade),
  index("idx_gpc_status").on(table.claimStatus),
]);

export const p0Anchors = pgTable("p0_anchors", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  equityKey: text("equity_key").notNull(),
  series: text("series").notNull(),
  issueNumber: text("issue_number").notNull(),
  variantKey: text("variant_key").default("standard"),
  publisher: text("publisher"),
  year: integer("year"),
  era: text("era"),
  p0Value: numeric("p0_value", { precision: 14, scale: 2 }).notNull(),
  derivationMethod: text("derivation_method").notNull(),
  bestAvailableGrade: numeric("best_available_grade", { precision: 4, scale: 1 }),
  bestAvailablePrice: numeric("best_available_price", { precision: 14, scale: 2 }),
  bestAvailableCompany: text("best_available_company"),
  backDerivationChain: jsonb("back_derivation_chain"),
  sourceCount: integer("source_count").notNull().default(0),
  sourceNames: text("source_names").array(),
  medianVariance: numeric("median_variance", { precision: 10, scale: 4 }),
  confidenceScore: numeric("confidence_score", { precision: 5, scale: 4 }).notNull().default("0"),
  confidenceLevel: text("confidence_level").notNull().default("low"),
  confidenceFactors: jsonb("confidence_factors"),
  stalenessDays: integer("staleness_days").default(0),
  isCurrent: boolean("is_current").default(true),
  supersedesId: uuid("supersedes_id"),
  computedAt: timestamp("computed_at", { withTimezone: true }).defaultNow(),
  approvedBy: text("approved_by").default("auto"),
}, (table) => [
  index("idx_p0_equity_key").on(table.equityKey),
  index("idx_p0_series").on(table.series, table.issueNumber),
  index("idx_p0_confidence").on(table.confidenceLevel),
]);

// ============================================================================
// CANONICAL ASSET LAYER SYSTEM (L0-L7)
// Frozen ontology. Value flows DOWNWARD ONLY.
// All value originates from L0 Primary Equity anchored to CGC 9.8 Universal FMV.
// No asset may reference upward or laterally.
// Historical values immutable. Confidence annotates, never alters.
// ============================================================================

export const assetLayerEnum = pgEnum("asset_layer", [
  'L0_PRIMARY_EQUITY',
  'L1_EQUITY_SUBTYPE',
  'L2_COMPOSITE',
  'L3_FUND',
  'L4_INDEX',
  'L5_DEBT',
  'L6_DERIVATIVE',
  'L7_SWAP',
]);

export const equitySubtypeEnum = pgEnum("equity_subtype", [
  'KEY_ISSUE_MAJOR',
  'KEY_ISSUE_MINOR',
  'VARIANT',
  'FOREIGN_EDITION',
  'ERROR_PRINT',
  'LIMITED_EDITION',
  'ORIGINAL_ART',
  'COVER_ART',
  'PEDIGREE',
  'CONVENTION_EXCLUSIVE',
  'PROOF',
  'ASHCAN',
  'TREASURY',
  'MAGAZINE',
  'DIGEST',
  'ANIMATION_CEL',
  'PRINTING_PLATE',
  'COMMISSION',
]);

export const compositeTypeEnum = pgEnum("composite_type", [
  'CHARACTER',
  'VILLAIN',
  'TEAM',
  'LOCATION',
  'STRONGHOLD',
  'ARTIFACT',
  'FRANCHISE',
  'UNIVERSE',
  'STORY_ARC',
  'EVENT',
  'PEDIGREE',
  'ROGUES_GALLERY',
]);

export const indexTypeEnum = pgEnum("index_type", [
  'CENSUS_POPULATION',
  'SPECULATION_HEAT',
  'MOVIE_IMPACT',
  'AUCTION_TRENDS',
  'GRADING_VOLUME',
  'CONVENTION_SALES',
  'VOLATILITY',
]);

export const debtTypeEnum = pgEnum("debt_type", [
  'PUBLISHER_BOND',
  'MUNICIPAL_BOND',
  'JUNK_BOND',
  'ROYALTY_NOTE',
  'ADAPTATION_NOTE',
  'LICENSING_NOTE',
]);

export const derivativeTypeEnum = pgEnum("derivative_type", [
  'CALL',
  'PUT',
  'FUTURE',
  'FORWARD',
  'MOVIE_FUTURE',
  'KEY_ISSUE_FUTURE',
  'CENSUS_OPTION',
]);

export const swapTypeEnum = pgEnum("swap_type", [
  'CREDIT_DEFAULT_SWAP',
  'GRADE_UPGRADE_SWAP',
  'VOLATILITY_SWAP',
  'STRUCTURED_NOTE',
]);

// L0-L7 MASTER ASSET TABLE
export const canonAssets = pgTable("canon_assets", {
  assetId: uuid("asset_id").primaryKey().default(sql`gen_random_uuid()`),
  assetLayer: assetLayerEnum("asset_layer").notNull(),
  assetType: text("asset_type").notNull(),
  displayName: text("display_name"),
  immutable: boolean("immutable").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
}, (table) => [
  index("idx_canon_assets_layer").on(table.assetLayer),
  index("idx_canon_assets_type").on(table.assetType),
]);

// L0 — PRIMARY EQUITY (Comic Issue — the ONLY source of P₀)
export const canonPrimaryEquities = pgTable("canon_primary_equities", {
  assetId: uuid("asset_id").primaryKey().references(() => canonAssets.assetId),
  issueId: text("issue_id").notNull(),
  series: text("series").notNull(),
  issueNumber: text("issue_number").notNull(),
  publisher: text("publisher"),
  coverYear: integer("cover_year"),
  era: text("era"),
  anchorPrice: numeric("anchor_price", { precision: 14, scale: 2 }).notNull(),
  anchorDefinition: text("anchor_definition").notNull().default("CGC_9_8_UNIVERSAL_FMV"),
  immutable: boolean("immutable").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
}, (table) => [
  index("idx_canon_pe_issue").on(table.issueId),
  index("idx_canon_pe_series").on(table.series, table.issueNumber),
]);

// L1 — EQUITY SUBTYPES (Key Issue, Variant, Original Art — inherits P₀)
export const canonEquitySubtypes = pgTable("canon_equity_subtypes", {
  assetId: uuid("asset_id").primaryKey().references(() => canonAssets.assetId),
  parentEquityId: uuid("parent_equity_id").notNull().references(() => canonPrimaryEquities.assetId),
  subtype: equitySubtypeEnum("subtype").notNull(),
  subtypeDetail: text("subtype_detail"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
}, (table) => [
  index("idx_canon_es_parent").on(table.parentEquityId),
  index("idx_canon_es_subtype").on(table.subtype),
]);

// L2 — COMPOSITE / EXPOSURE (Character, Team, Location — weighted sum of L0/L1)
export const canonComposites = pgTable("canon_composites", {
  assetId: uuid("asset_id").primaryKey().references(() => canonAssets.assetId),
  compositeType: compositeTypeEnum("composite_type").notNull(),
  compositeName: text("composite_name").notNull(),
  description: text("description"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
}, (table) => [
  index("idx_canon_comp_type").on(table.compositeType),
]);

export const canonCompositeConstituents = pgTable("canon_composite_constituents", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  compositeId: uuid("composite_id").notNull().references(() => canonComposites.assetId),
  constituentAssetId: uuid("constituent_asset_id").notNull().references(() => canonAssets.assetId),
  weight: numeric("weight", { precision: 10, scale: 6 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
}, (table) => [
  index("idx_canon_cc_composite").on(table.compositeId),
  index("idx_canon_cc_constituent").on(table.constituentAssetId),
]);

// L3 — FUNDS & BASKETS (holds composites or equities — does not define value)
export const canonFunds = pgTable("canon_funds", {
  assetId: uuid("asset_id").primaryKey().references(() => canonAssets.assetId),
  fundName: text("fund_name").notNull(),
  fundType: text("fund_type").notNull().default("FUND"),
  description: text("description"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export const canonFundHoldings = pgTable("canon_fund_holdings", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  fundId: uuid("fund_id").notNull().references(() => canonFunds.assetId),
  heldAssetId: uuid("held_asset_id").notNull().references(() => canonAssets.assetId),
  weight: numeric("weight", { precision: 10, scale: 6 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
}, (table) => [
  index("idx_canon_fh_fund").on(table.fundId),
  index("idx_canon_fh_held").on(table.heldAssetId),
]);

// L4 — INDICES (measures — never holds, never trades directly)
export const canonIndices = pgTable("canon_indices", {
  assetId: uuid("asset_id").primaryKey().references(() => canonAssets.assetId),
  indexType: indexTypeEnum("index_type").notNull(),
  indexName: text("index_name").notNull(),
  description: text("description"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
}, (table) => [
  index("idx_canon_idx_type").on(table.indexType),
]);

// L5 — CREDIT / DEBT (claims on cashflow — references L2/L3 only)
export const canonDebtInstruments = pgTable("canon_debt_instruments", {
  assetId: uuid("asset_id").primaryKey().references(() => canonAssets.assetId),
  debtType: debtTypeEnum("debt_type").notNull(),
  debtName: text("debt_name").notNull(),
  description: text("description"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
}, (table) => [
  index("idx_canon_debt_type").on(table.debtType),
]);

export const canonDebtReferences = pgTable("canon_debt_references", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  debtId: uuid("debt_id").notNull().references(() => canonDebtInstruments.assetId),
  referencedAssetId: uuid("referenced_asset_id").notNull().references(() => canonAssets.assetId),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
}, (table) => [
  index("idx_canon_dr_debt").on(table.debtId),
  index("idx_canon_dr_ref").on(table.referencedAssetId),
]);

// L6 — DERIVATIVES (price movement contracts — never references L6)
export const canonDerivatives = pgTable("canon_derivatives", {
  assetId: uuid("asset_id").primaryKey().references(() => canonAssets.assetId),
  derivativeType: derivativeTypeEnum("derivative_type").notNull(),
  derivativeName: text("derivative_name").notNull(),
  description: text("description"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
}, (table) => [
  index("idx_canon_deriv_type").on(table.derivativeType),
]);

export const canonDerivativeReferences = pgTable("canon_derivative_references", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  derivativeId: uuid("derivative_id").notNull().references(() => canonDerivatives.assetId),
  referencedAssetId: uuid("referenced_asset_id").notNull().references(() => canonAssets.assetId),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
}, (table) => [
  index("idx_canon_devref_deriv").on(table.derivativeId),
  index("idx_canon_devref_ref").on(table.referencedAssetId),
]);

// L7 — SWAPS / STRUCTURED (risk exchanges — references L5/L6 only)
export const canonSwaps = pgTable("canon_swaps", {
  assetId: uuid("asset_id").primaryKey().references(() => canonAssets.assetId),
  swapType: swapTypeEnum("swap_type").notNull(),
  swapName: text("swap_name").notNull(),
  description: text("description"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
}, (table) => [
  index("idx_canon_swap_type").on(table.swapType),
]);

// PLATINUM DISCOVERY ENGINE — staging tables (isolated, no canonical price table writes)

export const platinumSourceDiscovery = pgTable("platinum_source_discovery", {
  id: serial("id").primaryKey(),
  series_key: text("series_key").notNull(),
  discovered_domain: text("discovered_domain").notNull(),
  example_url: text("example_url"),
  grading_company_detected: text("grading_company_detected"),
  domain_category: text("domain_category"),
  result_title: text("result_title"),
  result_snippet: text("result_snippet"),
  query_used: text("query_used"),
  discovered_at: timestamp("discovered_at").defaultNow(),
});

export const platinumPricingStaging = pgTable("platinum_pricing_staging", {
  id: serial("id").primaryKey(),
  normalized_series_key: text("normalized_series_key").notNull(),
  raw_title: text("raw_title"),
  issue_number: text("issue_number"),
  publication_year: integer("publication_year"),
  grade: text("grade"),
  sale_price_cents: integer("sale_price_cents"),
  sale_date: date("sale_date"),
  source: text("source"),
  artifact_format: text("artifact_format"),
  artifact_subtype: text("artifact_subtype"),
  provenance_url: text("provenance_url").notNull(),
  validation_status: text("validation_status").default("unverified"),
  created_at: timestamp("created_at").defaultNow(),
});

// HERITAGE REALIZED SALES — raw auction data, isolated from canonical pricing tables
export const heritageRealizedSales = pgTable("heritage_realized_sales", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title_raw: text("title_raw").notNull(),
  issue_number: text("issue_number"),
  series_title: text("series_title"),
  publisher: text("publisher"),
  published_year: integer("published_year"),
  grading_company: text("grading_company"),
  grade_numeric: numeric("grade_numeric", { precision: 4, scale: 1 }),
  grade_qualifier: text("grade_qualifier"),
  price_realized_usd: numeric("price_realized_usd", { precision: 12, scale: 2 }).notNull(),
  sale_date: date("sale_date").notNull(),
  heritage_url: text("heritage_url").notNull(),
  heritage_image_url: text("heritage_image_url"),
  source_batch_id: text("source_batch_id"),
  created_at: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_hrs_series").on(table.series_title),
  index("idx_hrs_grade").on(table.grade_numeric),
  index("idx_hrs_batch").on(table.source_batch_id),
]);

// EXECUTION COSTS (EXPLICITLY NON-CANON — writable by downstream, never touches canon)
export const canonExecutionCosts = pgTable("canon_execution_costs", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  assetId: uuid("asset_id").notNull().references(() => canonAssets.assetId),
  gradingCost: numeric("grading_cost", { precision: 10, scale: 2 }),
  shippingCost: numeric("shipping_cost", { precision: 10, scale: 2 }),
  insuranceCost: numeric("insurance_cost", { precision: 10, scale: 2 }),
  stage: text("stage").notNull().default("POST_EQUITY_PRE_WAV"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
}, (table) => [
  index("idx_canon_ec_asset").on(table.assetId),
]);

