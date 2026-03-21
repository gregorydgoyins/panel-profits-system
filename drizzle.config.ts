import { defineConfig } from "drizzle-kit";

const connectionString =
  process.env.SUPABASE_DIRECT_URL ||
  process.env.SUPABASE_POOLER_URL;

if (!connectionString) {
  throw new Error(
    "No Supabase connection string found. Set SUPABASE_DIRECT_URL or SUPABASE_POOLER_URL."
  );
}

export default defineConfig({
  out: "./migrations",
  schema: ["./shared/schema.ts", "./shared/ingestion-schema.ts", "./shared/hammer-schema.ts"],
  dialect: "postgresql",
  dbCredentials: {
    url: connectionString,
    ssl: { rejectUnauthorized: false },
  },
});
