import { Pinecone } from '@pinecone-database/pinecone';
import { createClient } from '@supabase/supabase-js';

/**
 * Pinecone Vector Database Service - Dual-Index Strategy
 * 
 * INDEX STRATEGY (LOCKED):
 * - LEGACY INDEX (1024-dim): Read-only, contains ~65k historical embeddings
 * - PRIMARY INDEX (1536-dim): Write-primary for all new embeddings
 * 
 * RULES:
 * - All new embeddings → 1536 only
 * - Existing 1024 embeddings remain queryable but receive NO new writes
 * - Migration to 1536 requires re-embedding from original source text
 * - No automatic deletion, no silent replacement
 * 
 * ============================================================================
 * HARD LOCK WARNING - READ BEFORE MAKING ANY CHANGES
 * ============================================================================
 * If you are thinking about deleting or deprecating the 1024 index, STOP.
 * Migration requires:
 *   1. Supabase source verification (original text must exist)
 *   2. An explicit progress ledger tracking every migrated vector
 *   3. Human approval before any deletion
 * 
 * The legacy index contains ~65k embeddings that took significant compute
 * to generate. They cannot be recreated without the original source text.
 * ============================================================================
 */

interface IndexConfig {
  name: string;
  dimension: 1024 | 1536;
  mode: 'read-only' | 'read-write';
  description: string;
}

interface MigrationProgress {
  legacyTotal: number;
  migratedCount: number;
  pendingCount: number;
  lastMigratedAt: Date | null;
  migrationStatus: 'not_started' | 'in_progress' | 'paused' | 'completed';
}

class PineconeService {
  private client: Pinecone | null = null;
  
  // Dual-index configuration
  private readonly indexes: Record<string, IndexConfig> = {
    legacy: {
      name: process.env.PINECONE_LEGACY_INDEX || 'core',
      dimension: 1024,
      mode: 'read-only',
      description: 'Legacy index with ~65k historical embeddings (Marvel & other sites)'
    },
    primary: {
      name: process.env.PINECONE_PRIMARY_INDEX || 'core-1536',
      dimension: 1536,
      mode: 'read-write',
      description: 'Primary index for all new embeddings (OpenAI text-embedding-3-small)'
    }
  };

  // Migration tracking
  private migrationProgress: MigrationProgress = {
    legacyTotal: 0,
    migratedCount: 0,
    pendingCount: 0,
    lastMigratedAt: null,
    migrationStatus: 'not_started'
  };

  async init() {
    console.log('🔍 Pinecone init called (Dual-Index Strategy)...');
    
    if (!process.env.PINECONE_API_KEY) {
      console.warn('⚠️ PINECONE_API_KEY not found, skipping Pinecone initialization');
      return null;
    }

    try {
      console.log('🌲 Initializing Pinecone connection...');
      
      this.client = new Pinecone({
        apiKey: process.env.PINECONE_API_KEY,
      });

      // Initialize both indexes and get stats
      const legacyStats = await this.getIndexStats('legacy');
      const primaryStats = await this.getIndexStats('primary');

      console.log('✅ Pinecone Dual-Index Connected!');
      console.log('📊 LEGACY (1024-dim, READ-ONLY):', {
        indexName: this.indexes.legacy.name,
        dimension: legacyStats?.dimension || 1024,
        totalRecords: legacyStats?.totalRecordCount || 0
      });
      console.log('📊 PRIMARY (1536-dim, READ-WRITE):', {
        indexName: this.indexes.primary.name,
        dimension: primaryStats?.dimension || 1536,
        totalRecords: primaryStats?.totalRecordCount || 0
      });

      // Update migration tracking
      this.migrationProgress.legacyTotal = legacyStats?.totalRecordCount || 0;
      this.migrationProgress.pendingCount = this.migrationProgress.legacyTotal - this.migrationProgress.migratedCount;

      return this.client.index(this.indexes.primary.name);
    } catch (error) {
      console.error('❌ Pinecone initialization error:', error);
      return null;
    }
  }

  /**
   * Get stats for a specific index
   */
  async getIndexStats(indexType: 'legacy' | 'primary') {
    if (!this.client) return null;

    try {
      const indexConfig = this.indexes[indexType];
      const index = this.client.index(indexConfig.name);
      return await index.describeIndexStats();
    } catch (error) {
      console.warn(`⚠️ Could not get stats for ${indexType} index:`, error);
      return null;
    }
  }

  /**
   * Get index configuration
   */
  getIndexConfig(indexType: 'legacy' | 'primary'): IndexConfig {
    return this.indexes[indexType];
  }

  /**
   * Get migration progress from Supabase vector_migration_ledger
   * 
   * ============================================================================
   * OBSERVATIONAL BOUNDARY ONLY
   * ============================================================================
   * "The vector_migration_ledger is read-only and observational.
   *  Do not write to it, backfill it, or automate against it.
   *  It exists solely to make migration explicit and auditable."
   * 
   * NO vector migration occurs without explicit human-initiated workflow.
   * NO re-embedding occurs without explicit human-initiated workflow.
   * NO retirement/deletion occurs without explicit human-initiated workflow.
   * 
   * This method:
   * - READS from Supabase (never writes)
   * - Reports current ledger state (never modifies)
   * - Provides visibility (never triggers actions)
   * ============================================================================
   */
  async getMigrationProgressFromLedger(): Promise<MigrationProgress & { ledgerStats?: any }> {
    try {
      const supabaseUrl = process.env.SUPABASE_URL;
      const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
      
      if (!supabaseUrl || !supabaseKey) {
        console.warn('⚠️ Supabase credentials missing, returning in-memory progress');
        return { ...this.migrationProgress };
      }

      const supabase = createClient(supabaseUrl, supabaseKey);
      
      const { data: ledgerStats, error } = await supabase
        .from('vector_migration_ledger')
        .select('status, source_index, target_index', { count: 'exact' });

      if (error) {
        console.warn('⚠️ Could not read vector_migration_ledger:', error.message);
        return { ...this.migrationProgress };
      }

      const migrated = ledgerStats?.filter(r => r.status === 'migrated').length || 0;
      const pending = ledgerStats?.filter(r => r.status === 'pending').length || 0;
      const failed = ledgerStats?.filter(r => r.status === 'failed').length || 0;
      const total = ledgerStats?.length || 0;

      return {
        legacyTotal: total,
        migratedCount: migrated,
        pendingCount: pending,
        lastMigratedAt: null,
        migrationStatus: total === 0 ? 'not_started' : 
                         migrated === total ? 'completed' : 
                         pending > 0 ? 'in_progress' : 'paused',
        ledgerStats: {
          total,
          migrated,
          pending,
          failed,
          source: 'vector_migration_ledger (READ-ONLY)'
        }
      };
    } catch (err) {
      console.warn('⚠️ Error reading migration ledger:', err);
      return { ...this.migrationProgress };
    }
  }

  /**
   * Get in-memory migration progress (legacy method)
   */
  getMigrationProgress(): MigrationProgress {
    return { ...this.migrationProgress };
  }

  /**
   * Query similar vectors from LEGACY index (1024-dim, read-only)
   */
  async queryLegacy(
    embedding: number[],
    topK: number = 10,
    namespace?: string,
    filter?: Record<string, any>
  ) {
    if (!this.client) {
      console.warn('⚠️ Pinecone not initialized');
      return null;
    }

    if (embedding.length !== 1024) {
      console.error(`❌ Legacy index requires 1024-dim vectors, got ${embedding.length}`);
      return null;
    }

    try {
      const index = this.client.index(this.indexes.legacy.name);
      const ns = namespace ? index.namespace(namespace) : index;
      
      const results = await ns.query({
        vector: embedding,
        topK,
        filter,
        includeMetadata: true,
        includeValues: false
      });

      return results.matches;
    } catch (error) {
      console.error('❌ Pinecone legacy query error:', error);
      return null;
    }
  }

  /**
   * Query similar vectors from PRIMARY index (1536-dim)
   */
  async queryPrimary(
    embedding: number[],
    topK: number = 10,
    namespace?: string,
    filter?: Record<string, any>
  ) {
    if (!this.client) {
      console.warn('⚠️ Pinecone not initialized');
      return null;
    }

    if (embedding.length !== 1536) {
      console.error(`❌ Primary index requires 1536-dim vectors, got ${embedding.length}`);
      return null;
    }

    try {
      const index = this.client.index(this.indexes.primary.name);
      const ns = namespace ? index.namespace(namespace) : index;
      
      const results = await ns.query({
        vector: embedding,
        topK,
        filter,
        includeMetadata: true,
        includeValues: false
      });

      return results.matches;
    } catch (error) {
      console.error('❌ Pinecone primary query error:', error);
      return null;
    }
  }

  /**
   * Query similar vectors (auto-detect dimension and route to correct index)
   */
  async querySimilar(
    embedding: number[],
    topK: number = 10,
    namespace?: string,
    filter?: Record<string, any>
  ) {
    if (embedding.length === 1024) {
      return this.queryLegacy(embedding, topK, namespace, filter);
    } else if (embedding.length === 1536) {
      return this.queryPrimary(embedding, topK, namespace, filter);
    } else {
      console.error(`❌ Invalid embedding dimension: ${embedding.length}. Must be 1024 or 1536.`);
      return null;
    }
  }

  /**
   * Upsert vectors to PRIMARY index only (1536-dim)
   * NEVER writes to legacy index
   */
  async upsertVectors(
    vectors: Array<{
      id: string;
      values: number[];
      metadata?: Record<string, any>;
    }>,
    namespace?: string
  ) {
    if (!this.client) {
      console.warn('⚠️ Pinecone not initialized');
      return null;
    }

    // Validate all vectors are 1536-dim
    for (const v of vectors) {
      if (v.values.length !== 1536) {
        console.error(`❌ Cannot upsert: Vector ${v.id} has ${v.values.length} dimensions. Only 1536-dim vectors allowed for new writes.`);
        return null;
      }
    }

    try {
      const index = this.client.index(this.indexes.primary.name);
      const ns = namespace ? index.namespace(namespace) : index;
      
      const result = await ns.upsert(vectors);
      console.log(`✅ Upserted ${vectors.length} vectors to PRIMARY index (1536-dim)`);
      return result;
    } catch (error) {
      console.error('❌ Pinecone upsert error:', error);
      return null;
    }
  }

  /**
   * Fetch vectors by ID from LEGACY index (read-only)
   */
  async fetchLegacyVectors(ids: string[], namespace?: string) {
    if (!this.client) {
      console.warn('⚠️ Pinecone not initialized');
      return null;
    }

    try {
      const index = this.client.index(this.indexes.legacy.name);
      const ns = namespace ? index.namespace(namespace) : index;
      
      const result = await ns.fetch(ids);
      return result.records;
    } catch (error) {
      console.error('❌ Pinecone legacy fetch error:', error);
      return null;
    }
  }

  /**
   * Fetch vectors by ID from PRIMARY index
   */
  async fetchPrimaryVectors(ids: string[], namespace?: string) {
    if (!this.client) {
      console.warn('⚠️ Pinecone not initialized');
      return null;
    }

    try {
      const index = this.client.index(this.indexes.primary.name);
      const ns = namespace ? index.namespace(namespace) : index;
      
      const result = await ns.fetch(ids);
      return result.records;
    } catch (error) {
      console.error('❌ Pinecone primary fetch error:', error);
      return null;
    }
  }

  /**
   * Fetch vectors by ID (defaults to primary, fallback to legacy)
   */
  async fetchVectors(ids: string[], namespace?: string) {
    // Try primary first, then legacy
    const primaryResults = await this.fetchPrimaryVectors(ids, namespace);
    if (primaryResults && Object.keys(primaryResults).length > 0) {
      return primaryResults;
    }
    return this.fetchLegacyVectors(ids, namespace);
  }

  /**
   * List all vector IDs from LEGACY index
   */
  async listLegacyVectorIds(namespace?: string, prefix: string = ''): Promise<string[]> {
    if (!this.client) {
      console.warn('⚠️ Pinecone not initialized');
      return [];
    }

    try {
      const index = this.client.index(this.indexes.legacy.name);
      const ns = namespace ? index.namespace(namespace) : index;
      
      const allIds: string[] = [];
      let paginationToken: string | undefined = undefined;
      let pageCount = 0;

      console.log('🔄 Listing legacy vector IDs (1024-dim, read-only)...');

      do {
        const results = await ns.listPaginated({
          prefix,
          limit: 100,
          paginationToken
        });

        const ids = results.vectors?.map((v: any) => v.id) || [];
        allIds.push(...ids);
        pageCount++;

        if (pageCount % 10 === 0) {
          console.log(`   📦 Fetched ${allIds.length} IDs so far (${pageCount} pages)...`);
        }

        paginationToken = results.pagination?.next;
      } while (paginationToken);

      console.log(`✅ Legacy listing complete: ${allIds.length} total vector IDs`);
      return allIds;
    } catch (error) {
      console.error('❌ Pinecone legacy list error:', error);
      return [];
    }
  }

  /**
   * List all vector IDs from PRIMARY index
   */
  async listPrimaryVectorIds(namespace?: string, prefix: string = ''): Promise<string[]> {
    if (!this.client) {
      console.warn('⚠️ Pinecone not initialized');
      return [];
    }

    try {
      const index = this.client.index(this.indexes.primary.name);
      const ns = namespace ? index.namespace(namespace) : index;
      
      const allIds: string[] = [];
      let paginationToken: string | undefined = undefined;

      do {
        const results = await ns.listPaginated({
          prefix,
          limit: 100,
          paginationToken
        });

        const ids = results.vectors?.map((v: any) => v.id) || [];
        allIds.push(...ids);
        paginationToken = results.pagination?.next;
      } while (paginationToken);

      return allIds;
    } catch (error) {
      console.error('❌ Pinecone primary list error:', error);
      return [];
    }
  }

  /**
   * Backwards compatibility: list all vector IDs (defaults to legacy)
   */
  async listAllVectorIds(namespace?: string, prefix: string = ''): Promise<string[]> {
    return this.listLegacyVectorIds(namespace, prefix);
  }

  /**
   * Backwards compatibility: fetch all vectors exhaustively from legacy
   */
  async fetchAllVectorsExhaustively(namespace?: string): Promise<any[]> {
    if (!this.client) {
      console.warn('⚠️ Pinecone not initialized');
      return [];
    }

    try {
      console.log('🚀 Starting exhaustive vector fetch from LEGACY index...');
      
      const allIds = await this.listLegacyVectorIds(namespace);
      console.log(`📊 Total legacy vectors to fetch: ${allIds.length}`);

      if (allIds.length === 0) {
        return [];
      }

      const batchSize = 100;
      const allVectors: any[] = [];
      
      for (let i = 0; i < allIds.length; i += batchSize) {
        const batchIds = allIds.slice(i, i + batchSize);
        
        const records = await this.fetchLegacyVectors(batchIds, namespace);
        
        if (records) {
          const vectorArray = Object.entries(records).map(([id, data]: [string, any]) => ({
            id,
            metadata: data.metadata || {},
            values: data.values
          }));
          allVectors.push(...vectorArray);
        }

        if (i + batchSize < allIds.length) {
          await new Promise(resolve => setTimeout(resolve, 100));
        }
      }

      console.log(`✅ Exhaustive fetch complete: ${allVectors.length} legacy vectors with metadata`);
      return allVectors;
    } catch (error) {
      console.error('❌ Exhaustive fetch error:', error);
      return [];
    }
  }

  /**
   * Get dual-index status summary
   * Includes READ-ONLY data from vector_migration_ledger in Supabase
   */
  async getDualIndexStatus() {
    const legacyStats = await this.getIndexStats('legacy');
    const primaryStats = await this.getIndexStats('primary');
    const migrationLedger = await this.getMigrationProgressFromLedger();

    return {
      strategy: 'dual-index',
      hardLock: {
        warning: 'Do NOT delete or deprecate 1024 index without explicit migration ledger verification',
        ledgerTable: 'vector_migration_ledger',
        ledgerMode: 'READ-ONLY',
        boundary: 'OBSERVATIONAL ONLY - No migration, re-embedding, or retirement without human-initiated workflow'
      },
      legacy: {
        ...this.indexes.legacy,
        totalRecords: legacyStats?.totalRecordCount || 0,
        namespaces: Object.keys(legacyStats?.namespaces || {})
      },
      primary: {
        ...this.indexes.primary,
        totalRecords: primaryStats?.totalRecordCount || 0,
        namespaces: Object.keys(primaryStats?.namespaces || {})
      },
      migration: migrationLedger
    };
  }
}

export const pineconeService = new PineconeService();
