import { drizzle } from 'drizzle-orm/node-postgres';
import { eq, sql, and } from 'drizzle-orm';
import pg from 'pg';
import {
  ppSeries,
  ppIssues,
  ppArtifacts,
  ppGradePrices,
  pfPriceHistory,
  pfIngestionRuns,
  pfSourceHealth,
  pfDeadLetters,
} from '../../shared/ingestion-schema';
import type { IngestionCandidate, HammerCommit } from '../../shared/types/ingestion';
import { HammerWriteError } from './errors';

const { Pool } = pg;

let _db: ReturnType<typeof drizzle> | null = null;

export function getDb(): ReturnType<typeof drizzle> {
  if (!_db) {
    if (!process.env.SUPABASE_DIRECT_URL && !process.env.SUPABASE_POOLER_URL) {
      throw new Error('SUPABASE_DIRECT_URL or SUPABASE_POOLER_URL is not set');
    }
    const pool = new Pool({
      connectionString: process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL,
      ssl: process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL.includes('localhost')
        ? false
        : { rejectUnauthorized: false },
    });
    _db = drizzle(pool);
  }
  return _db;
}

export async function commitVariant(
  candidate: IngestionCandidate,
  workId: string,
  issueId: string,
  db: ReturnType<typeof drizzle> = getDb(),
): Promise<HammerCommit> {
  const pricedGrades = candidate.grades.filter((g) => g.priceCents > 0);

  if (pricedGrades.length < 2) {
    throw new HammerWriteError(
      `Cannot commit variant with fewer than 2 priced grades (got ${pricedGrades.length})`,
      { priceChartingId: candidate.priceChartingId, pricedCount: pricedGrades.length },
    );
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [variant] = await tx
        .insert(ppArtifacts)
        .values({
          issueId,
          variantKey: candidate.variantKey,
          pricechartingId: candidate.priceChartingId,
          productName: candidate.productName,
          isPriceable: true,
        })
        .onConflictDoUpdate({
          target: [ppArtifacts.issueId, ppArtifacts.variantKey],
          set: {
            pricechartingId: candidate.priceChartingId,
            productName: candidate.productName,
            isPriceable: true,
            updatedAt: new Date(),
          },
        })
        .returning({ id: ppArtifacts.id });

      const variantId = variant.id;

      await tx.delete(ppGradePrices).where(eq(ppGradePrices.variantId, variantId));

      for (const gp of pricedGrades) {
        await tx.insert(ppGradePrices).values({
          variantId,
          grade: gp.grade,
          priceCents: gp.priceCents,
          sourceId: 'pricecharting-api',
        });

        await tx.insert(pfPriceHistory).values({
          variantId,
          grade: gp.grade,
          priceCents: gp.priceCents,
          sourceId: 'pricecharting-api',
        });
      }

      await tx
        .update(ppIssues)
        .set({
          totalGradesPriced: pricedGrades.length,
          isPriceable: true,
          updatedAt: new Date(),
        })
        .where(eq(ppIssues.id, issueId));

      const [countResult] = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(ppArtifacts)
        .innerJoin(ppIssues, eq(ppArtifacts.issueId, ppIssues.id))
        .where(and(eq(ppIssues.workId, workId), eq(ppArtifacts.isPriceable, true)));

      await tx
        .update(ppSeries)
        .set({
          totalPriced: countResult.count,
          updatedAt: new Date(),
        })
        .where(eq(ppSeries.id, workId));

      return { variantId, gradesCommitted: pricedGrades.length };
    });

    console.log(
      `[HAMMER] Committed variant ${candidate.productName} (${result.gradesCommitted} grades)`,
    );

    return {
      variantId: result.variantId,
      gradesCommitted: result.gradesCommitted,
      priceChartingId: candidate.priceChartingId,
    };
  } catch (err: any) {
    if (err instanceof HammerWriteError) throw err;
    throw new HammerWriteError(
      `Failed to commit variant ${candidate.productName}: ${err.message}`,
      { priceChartingId: candidate.priceChartingId, error: err.message },
    );
  }
}

// Canonical identity rule: work_id represents a publishing RUN, not a title.
// Same title + different start year = different work_id, different slug.
// slug format with year:  "incredible-hulk-1968"
// slug format without year: "incredible-hulk" (legacy/unknown — avoid for new ingestion)
export async function ensureWork(
  baseSlug: string,
  name: string,
  publisher: string,
  seriesStartYear?: number,
  db: ReturnType<typeof drizzle> = getDb(),
): Promise<string> {
  const slug = seriesStartYear ? `${baseSlug}-${seriesStartYear}` : baseSlug;

  const [work] = await db
    .insert(ppSeries)
    .values({
      slug,
      name,
      publisher,
      seriesStartYear: seriesStartYear ?? null,
      status: 'discovered',
    })
    .onConflictDoUpdate({
      target: ppSeries.slug,
      set: {
        name,
        publisher,
        seriesStartYear: seriesStartYear ?? sql`${ppSeries.seriesStartYear}`,
        lastCrawled: new Date(),
        updatedAt: new Date(),
      },
    })
    .returning({ id: ppSeries.id });

  return work.id;
}

export async function ensureIssue(
  workId: string,
  issueNumber: string,
  year: number | undefined,
  priceChartingId: string | undefined,
  productName: string | undefined,
  db: ReturnType<typeof drizzle> = getDb(),
): Promise<string> {
  const [issue] = await db
    .insert(ppIssues)
    .values({
      workId,
      issueNumber,
      year: year ?? null,
      pricechartingId: priceChartingId ?? null,
      productName: productName ?? null,
      status: 'discovered',
    })
    .onConflictDoUpdate({
      target: [ppIssues.workId, ppIssues.issueNumber],
      set: {
        year: year ?? sql`${ppIssues.year}`,
        pricechartingId: priceChartingId ?? sql`${ppIssues.pricechartingId}`,
        productName: productName ?? sql`${ppIssues.productName}`,
        updatedAt: new Date(),
      },
    })
    .returning({ id: ppIssues.id });

  return issue.id;
}

export async function recordRejection(
  entityType: string,
  entityRef: string,
  errorType: string,
  errorMessage: string,
  db: ReturnType<typeof drizzle> = getDb(),
): Promise<void> {
  await db.insert(pfDeadLetters).values({
    entityType,
    entityRef,
    errorType,
    errorMessage,
  });
}

export async function updateSourceHealth(
  sourceId: string,
  success: boolean,
  latencyMs: number,
  error?: string,
  db: ReturnType<typeof drizzle> = getDb(),
): Promise<void> {
  const now = new Date();

  await db
    .insert(pfSourceHealth)
    .values({
      sourceId,
      totalRequests: 1,
      totalSuccesses: success ? 1 : 0,
      totalFailures: success ? 0 : 1,
      lastSuccessAt: success ? now : null,
      lastFailureAt: success ? null : now,
      lastError: error ?? null,
      avgLatencyMs: latencyMs,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: pfSourceHealth.sourceId,
      set: {
        totalRequests: sql`${pfSourceHealth.totalRequests} + 1`,
        totalSuccesses: success
          ? sql`${pfSourceHealth.totalSuccesses} + 1`
          : sql`${pfSourceHealth.totalSuccesses}`,
        totalFailures: success
          ? sql`${pfSourceHealth.totalFailures}`
          : sql`${pfSourceHealth.totalFailures} + 1`,
        lastSuccessAt: success ? now : sql`${pfSourceHealth.lastSuccessAt}`,
        lastFailureAt: success ? sql`${pfSourceHealth.lastFailureAt}` : now,
        lastError: error ?? sql`${pfSourceHealth.lastError}`,
        avgLatencyMs: sql`(COALESCE(${pfSourceHealth.avgLatencyMs}, 0) * ${pfSourceHealth.totalRequests} + ${latencyMs}) / (${pfSourceHealth.totalRequests} + 1)`,
        updatedAt: now,
      },
    });
}

export async function startRun(
  config: Record<string, unknown>,
  db: ReturnType<typeof drizzle> = getDb(),
): Promise<string> {
  const [run] = await db
    .insert(pfIngestionRuns)
    .values({
      status: 'running',
      config,
    })
    .returning({ id: pfIngestionRuns.id });

  console.log(`[HAMMER] Started ingestion run ${run.id}`);
  return run.id;
}

export async function completeRun(
  runId: string,
  stats: {
    seriesProcessed: number;
    issuesDiscovered: number;
    variantsDiscovered: number;
    pricesCommitted: number;
    rejections: number;
  },
  db: ReturnType<typeof drizzle> = getDb(),
): Promise<void> {
  await db
    .update(pfIngestionRuns)
    .set({
      completedAt: new Date(),
      status: 'completed',
      seriesProcessed: stats.seriesProcessed,
      issuesDiscovered: stats.issuesDiscovered,
      variantsDiscovered: stats.variantsDiscovered,
      pricesCommitted: stats.pricesCommitted,
      rejections: stats.rejections,
    })
    .where(eq(pfIngestionRuns.id, runId));

  console.log(`[HAMMER] Completed ingestion run ${runId}`);
}
