import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, timestamp, boolean, jsonb, index, uniqueIndex, bigint } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";

export const hammerMarketQueues = pgTable("hammer_market_queues", {
  queueId: varchar("queue_id").primaryKey().default(sql`gen_random_uuid()`),
  surfaceType: text("surface_type").notNull(),
  tickId: bigint("tick_id", { mode: "number" }).notNull(),
  totalEligible: integer("total_eligible").default(0).notNull(),
  queueSize: integer("queue_size").default(0).notNull(),
  generatedAt: timestamp("generated_at").defaultNow(),
}, (table) => [
  uniqueIndex("idx_hammer_queues_surface_tick").on(table.surfaceType, table.tickId),
]);

export const hammerQueueEntries = pgTable("hammer_queue_entries", {
  entryId: varchar("entry_id").primaryKey().default(sql`gen_random_uuid()`),
  queueId: varchar("queue_id").references(() => hammerMarketQueues.queueId).notNull(),
  assetId: varchar("asset_id").notNull(),
  assetType: varchar("asset_type").notNull(),
  displayRank: integer("display_rank").notNull(),
  diversityBucket: varchar("diversity_bucket").notNull(),
  pricingSnapshot: jsonb("pricing_snapshot").notNull(),
  riskSnapshot: jsonb("risk_snapshot").notNull(),
  liquiditySnapshot: jsonb("liquidity_snapshot").notNull(),
  coverImageUrl: text("cover_image_url"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  uniqueIndex("idx_hammer_entries_queue_asset").on(table.queueId, table.assetId),
  index("idx_hammer_entries_queue").on(table.queueId),
]);

export const derivedInstruments = pgTable("derived_instruments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  instrumentType: varchar("instrument_type").notNull(),
  symbol: varchar("symbol").notNull().unique(),
  displayName: text("display_name").notNull(),
  description: text("description"),
  underlyingIds: jsonb("underlying_ids"),
  parameters: jsonb("parameters").notNull(),
  currentValue: integer("current_value"),
  valueUnit: varchar("value_unit").default("USD"),
  tickUpdated: integer("tick_updated"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_derived_instruments_type").on(table.instrumentType),
  index("idx_derived_instruments_active").on(table.isActive),
]);

export const hammerTickState = pgTable("hammer_tick_state", {
  id: integer("id").primaryKey().default(1),
  currentTick: integer("current_tick").default(0).notNull(),
  lastAdvancedAt: timestamp("last_advanced_at").defaultNow(),
  advancedBy: varchar("advanced_by").default("system"),
});

export const insertHammerMarketQueueSchema = createInsertSchema(hammerMarketQueues);
export const insertHammerQueueEntrySchema = createInsertSchema(hammerQueueEntries);
export const insertDerivedInstrumentSchema = createInsertSchema(derivedInstruments);
export const insertHammerTickStateSchema = createInsertSchema(hammerTickState);
