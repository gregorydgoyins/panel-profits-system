import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, timestamp, boolean, jsonb, index, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";

export const ppSeries = pgTable("pp_series", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  publisher: varchar("publisher", { length: 100 }).notNull(),
  slug: varchar("slug", { length: 500 }).notNull().unique(),
  seriesStartYear: integer("series_start_year"),
  originEra: varchar("origin_era", { length: 50 }),
  pricechartingConsole: varchar("pricecharting_console", { length: 500 }),
  totalIssues: integer("total_issues").default(0),
  totalPriced: integer("total_priced").default(0),
  status: varchar("status", { length: 50 }).default("discovered"),
  firstSeen: timestamp("first_seen").defaultNow(),
  lastCrawled: timestamp("last_crawled"),
  cursorPosition: text("cursor_position"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_pf_works_publisher").on(table.publisher),
  index("idx_pf_works_slug").on(table.slug),
]);

export const ppIssues = pgTable("pp_issues", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  workId: varchar("work_id").references(() => ppSeries.id).notNull(),
  issueNumber: varchar("issue_number", { length: 50 }).notNull(),
  year: integer("year"),
  pricechartingId: varchar("pricecharting_id", { length: 100 }),
  pricechartingSlug: varchar("pricecharting_slug", { length: 500 }),
  productName: text("product_name"),
  totalGradesPriced: integer("total_grades_priced").default(0),
  isPriceable: boolean("is_priceable").default(false),
  status: varchar("status", { length: 50 }).default("discovered"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  uniqueIndex("idx_pf_issues_work_issue_variant").on(table.workId, table.issueNumber),
]);

export const ppArtifacts = pgTable("comic_instrument_market_artifacts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  issueId: varchar("issue_id").references(() => ppIssues.id).notNull(),
  variantKey: varchar("variant_key", { length: 200 }).notNull(),
  variantDescription: text("variant_description"),
  pricechartingId: varchar("pricecharting_id", { length: 100 }).unique(),
  pricechartingSlug: varchar("pricecharting_slug", { length: 500 }),
  productName: text("product_name"),
  isPriceable: boolean("is_priceable").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  uniqueIndex("idx_comic_instrument_market_artifacts_issue_key").on(table.issueId, table.variantKey),
]);

export const ppGradePrices = pgTable("comic_market_instrument_grade_prices", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  artifactId: varchar("artifact_id").references(() => ppArtifacts.id).notNull(),
  grade: varchar("grade", { length: 10 }).notNull(),
  priceCents: integer("price_cents").notNull(),
  sourceId: varchar("source_id", { length: 50 }).notNull(),
  currency: varchar("currency", { length: 3 }).default("USD"),
  salesVolume: integer("sales_volume"),
  observedAt: timestamp("observed_at").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_comic_market_instrument_grade_prices_artifact_grade").on(table.artifactId, table.grade),
  index("idx_pf_grade_prices_observed").on(table.observedAt),
]);

export const pfPriceHistory = pgTable("pf_price_history", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  variantId: varchar("variant_id").references(() => ppArtifacts.id).notNull(),
  grade: varchar("grade", { length: 10 }).notNull(),
  priceCents: integer("price_cents").notNull(),
  sourceId: varchar("source_id", { length: 50 }).notNull(),
  observedAt: timestamp("observed_at").defaultNow(),
}, (table) => [
  index("idx_pf_price_history_variant_observed").on(table.variantId, table.observedAt),
]);

export const pfCoverEvidence = pgTable("pf_cover_evidence", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  variantId: varchar("variant_id").references(() => ppArtifacts.id).notNull(),
  imageUrl: text("image_url").notNull(),
  imageSource: varchar("image_source", { length: 100 }),
  storagePath: text("storage_path"),
  checksum: varchar("checksum", { length: 64 }),
  resolution: varchar("resolution", { length: 20 }),
  sizeBytes: integer("size_bytes"),
  status: varchar("status", { length: 50 }).default("pending"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const pfIngestionRuns = pgTable("pf_ingestion_runs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  startedAt: timestamp("started_at").defaultNow(),
  completedAt: timestamp("completed_at"),
  status: varchar("status", { length: 50 }).default("running"),
  seriesProcessed: integer("series_processed").default(0),
  issuesDiscovered: integer("issues_discovered").default(0),
  variantsDiscovered: integer("variants_discovered").default(0),
  pricesCommitted: integer("prices_committed").default(0),
  rejections: integer("rejections").default(0),
  errors: jsonb("errors"),
  config: jsonb("config"),
});

export const pfSourceHealth = pgTable("pf_source_health", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sourceId: varchar("source_id", { length: 50 }).notNull().unique(),
  totalRequests: integer("total_requests").default(0),
  totalSuccesses: integer("total_successes").default(0),
  totalFailures: integer("total_failures").default(0),
  lastSuccessAt: timestamp("last_success_at"),
  lastFailureAt: timestamp("last_failure_at"),
  lastError: text("last_error"),
  avgLatencyMs: integer("avg_latency_ms"),
  isDisabled: boolean("is_disabled").default(false),
  disabledReason: text("disabled_reason"),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const pfDeadLetters = pgTable("pf_dead_letters", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  entityType: varchar("entity_type", { length: 50 }).notNull(),
  entityRef: text("entity_ref").notNull(),
  errorType: varchar("error_type", { length: 100 }).notNull(),
  errorMessage: text("error_message"),
  attempts: integer("attempts").default(1),
  lastAttemptAt: timestamp("last_attempt_at").defaultNow(),
  resolved: boolean("resolved").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const pfSaleRecords = pgTable("pf_sale_records", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  variantId: varchar("variant_id").notNull(),
  grade: text("grade"),
  certNumber: text("cert_number"),
  priceCents: integer("price_cents").notNull(),
  soldAt: timestamp("sold_at", { mode: "date" }).notNull(),
  venue: text("venue").notNull(),
  sourceUrl: text("source_url").notNull(),
  imageUrl: text("image_url"),
  imageWidth: integer("image_width"),
  imageHeight: integer("image_height"),
  confidenceScore: integer("confidence_score").default(100).notNull(),
  scrapedAt: timestamp("scraped_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
}, (table) => [
  index("idx_pf_sale_records_variant_id").on(table.variantId),
  index("idx_pf_sale_records_venue").on(table.venue),
  index("idx_pf_sale_records_sold_at").on(table.soldAt),
]);

export const insertPpSeriesSchema = createInsertSchema(ppSeries);
export const insertPpIssueSchema = createInsertSchema(ppIssues);
export const insertPpArtifactSchema = createInsertSchema(ppArtifacts);
export const insertPpGradePriceSchema = createInsertSchema(ppGradePrices);
export const insertPfPriceHistorySchema = createInsertSchema(pfPriceHistory);
export const insertPfCoverEvidenceSchema = createInsertSchema(pfCoverEvidence);
export const insertPfIngestionRunSchema = createInsertSchema(pfIngestionRuns);
export const insertPfSourceHealthSchema = createInsertSchema(pfSourceHealth);
export const insertPfDeadLetterSchema = createInsertSchema(pfDeadLetters);
