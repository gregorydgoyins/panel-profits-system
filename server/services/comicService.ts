import { dbPool } from "../lib/dbPool.js";

/**
 * Generate Cover Browser URL from series and issue number
 * URL pattern: https://www.coverbrowser.com/image/{series-slug}/{issue}-1.jpg
 */
function getCoverBrowserUrl(series: string | null, issueNumber: number | string | null): string | null {
  if (!series) return null;
  
  const slug = series
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .trim();
  
  const issue = issueNumber ? (typeof issueNumber === 'string' ? parseInt(issueNumber, 10) || 1 : issueNumber) : 1;
  
  return `https://www.coverbrowser.com/image/${slug}/${issue}-1.jpg`;
}

/**
 * Add Cover Browser URL to comic rows
 */
function addCoverUrl(rows: any[]): any[] {
  return rows.map(row => ({
    ...row,
    coverUrl: getCoverBrowserUrl(row.series, row.issueNumber)
  }));
}

export const comicService = {
  async fetchRandomComics(limit = 24) {
    const { rows } = await dbPool.query(`
      SELECT
        id,
        series as title,
        series,
        issue_number as "issueNumber",
        publisher,
        volume_year as era,
        significance_tier as "significanceTier",
        first_appearance_of as "firstAppearanceOf",
        featured_characters as "featuredCharacters",
        grade,
        grading_company as "gradingCompany",
        record_sale_price as "estimatedValue",
        average_price as "averagePrice",
        CASE WHEN significance_tier <= 2 THEN true ELSE false END as "isKeyIssue",
        true as "hasRealCover"
      FROM comic_covers
      WHERE series IS NOT NULL
      ORDER BY random()
      LIMIT $1
    `, [limit]);
    return addCoverUrl(rows);
  },

  async fetchKeyIssues(limit = 24) {
    const { rows } = await dbPool.query(`
      SELECT
        id,
        series as title,
        series,
        issue_number as "issueNumber",
        publisher,
        volume_year as era,
        significance_tier as "significanceTier",
        first_appearance_of as "firstAppearanceOf",
        featured_characters as "featuredCharacters",
        grade,
        grading_company as "gradingCompany",
        record_sale_price as "estimatedValue",
        average_price as "averagePrice",
        true as "isKeyIssue",
        true as "hasRealCover"
      FROM comic_covers
      WHERE significance_tier <= 2
        AND series IS NOT NULL
      ORDER BY significance_tier ASC, record_sale_price DESC NULLS LAST
      LIMIT $1
    `, [limit]);
    return addCoverUrl(rows);
  },

  async fetchComicOfTheDay() {
    const { rows } = await dbPool.query(`
      SELECT
        id,
        series as title,
        series,
        issue_number as "issueNumber",
        publisher,
        volume_year as era,
        significance_tier as "significanceTier",
        first_appearance_of as "firstAppearanceOf",
        featured_characters as "featuredCharacters",
        grade,
        grading_company as "gradingCompany",
        record_sale_price as "estimatedValue",
        average_price as "averagePrice",
        CASE WHEN significance_tier <= 2 THEN true ELSE false END as "isKeyIssue",
        true as "hasRealCover"
      FROM comic_covers
      WHERE series IS NOT NULL
        AND significance_tier IS NOT NULL
      ORDER BY random()
      LIMIT 1
    `);
    const result = addCoverUrl(rows);
    return result[0] || null;
  },

  async fetchComicById(id: string | number) {
    const { rows } = await dbPool.query(`
      SELECT
        id,
        series as title,
        series,
        issue_number as "issueNumber",
        publisher,
        volume_year as era,
        significance_tier as "significanceTier",
        first_appearance_of as "firstAppearanceOf",
        featured_characters as "featuredCharacters",
        grade,
        grading_company as "gradingCompany",
        record_sale_price as "estimatedValue",
        average_price as "averagePrice",
        CASE WHEN significance_tier <= 2 THEN true ELSE false END as "isKeyIssue",
        true as "hasRealCover"
      FROM comic_covers
      WHERE id = $1
    `, [id]);
    const result = addCoverUrl(rows);
    return result[0] || null;
  },

  async fetchGrails(limit = 12) {
    const { rows } = await dbPool.query(`
      SELECT
        id,
        series as title,
        series,
        issue_number as "issueNumber",
        publisher,
        volume_year as era,
        significance_tier as "significanceTier",
        first_appearance_of as "firstAppearanceOf",
        featured_characters as "featuredCharacters",
        grade,
        grading_company as "gradingCompany",
        record_sale_price as "estimatedValue",
        average_price as "averagePrice",
        record_sale_date as "recordSaleDate",
        true as "isKeyIssue",
        true as "hasRealCover"
      FROM comic_covers
      WHERE series IS NOT NULL
        AND (record_sale_price > 1000 OR significance_tier = 1)
      ORDER BY record_sale_price DESC NULLS LAST
      LIMIT $1
    `, [limit]);
    return addCoverUrl(rows);
  },

  async fetchFirstAppearances(limit = 12) {
    const { rows } = await dbPool.query(`
      SELECT
        id,
        series as title,
        series,
        issue_number as "issueNumber",
        publisher,
        volume_year as era,
        significance_tier as "significanceTier",
        first_appearance_of as "firstAppearanceOf",
        featured_characters as "featuredCharacters",
        grade,
        grading_company as "gradingCompany",
        record_sale_price as "estimatedValue",
        average_price as "averagePrice",
        true as "isKeyIssue",
        true as "hasRealCover"
      FROM comic_covers
      WHERE series IS NOT NULL
        AND first_appearance_of IS NOT NULL
        AND first_appearance_of != ''
      ORDER BY significance_tier ASC NULLS LAST, record_sale_price DESC NULLS LAST
      LIMIT $1
    `, [limit]);
    return addCoverUrl(rows);
  },

  async fetchHotCovers(limit = 8) {
    const { rows } = await dbPool.query(`
      SELECT
        id,
        series as title,
        series,
        issue_number as "issueNumber",
        publisher,
        volume_year as era,
        significance_tier as "significanceTier",
        first_appearance_of as "firstAppearanceOf",
        featured_characters as "featuredCharacters",
        grade,
        grading_company as "gradingCompany",
        record_sale_price as "estimatedValue",
        average_price as "averagePrice",
        CASE WHEN significance_tier <= 2 THEN true ELSE false END as "isKeyIssue",
        true as "hasRealCover"
      FROM comic_covers
      WHERE series IS NOT NULL
      ORDER BY 
        CASE WHEN significance_tier IS NOT NULL THEN 0 ELSE 1 END,
        significance_tier ASC,
        record_sale_price DESC NULLS LAST
      LIMIT $1
    `, [limit]);
    return addCoverUrl(rows);
  },

  async fetchTrending(limit = 12) {
    const { rows } = await dbPool.query(`
      SELECT
        id,
        series as title,
        series,
        issue_number as "issueNumber",
        publisher,
        volume_year as era,
        significance_tier as "significanceTier",
        first_appearance_of as "firstAppearanceOf",
        featured_characters as "featuredCharacters",
        grade,
        grading_company as "gradingCompany",
        record_sale_price as "estimatedValue",
        average_price as "averagePrice",
        CASE WHEN significance_tier <= 2 THEN true ELSE false END as "isKeyIssue",
        true as "hasRealCover"
      FROM comic_covers
      WHERE series IS NOT NULL
      ORDER BY updated_at DESC NULLS LAST
      LIMIT $1
    `, [limit]);
    return addCoverUrl(rows);
  },

  async fetchCoverWall(limit = 200) {
    const { rows } = await dbPool.query(`
      SELECT
        id,
        series as series_title,
        series,
        issue_number as "issueNumber",
        publisher as source_name
      FROM comic_covers
      WHERE series IS NOT NULL
      ORDER BY random()
      LIMIT $1
    `, [limit]);
    return addCoverUrl(rows).map(r => ({
      ...r,
      original_url: r.coverUrl
    }));
  },

  async fetchNarrativeSpotlight(limit = 10) {
    const { rows } = await dbPool.query(`
      SELECT
        id,
        series as title,
        series,
        issue_number as "issueNumber",
        publisher,
        volume_year as era,
        significance_tier as "significanceTier",
        first_appearance_of as "firstAppearanceOf",
        featured_characters as "featuredCharacters",
        CASE WHEN significance_tier <= 2 THEN true ELSE false END as "isKeyIssue",
        true as "hasRealCover"
      FROM comic_covers
      WHERE series IS NOT NULL
      ORDER BY random()
      LIMIT $1
    `, [limit]);
    return addCoverUrl(rows);
  },

  async fetchNarrativeDetail(id: string | number) {
    return this.fetchComicById(id);
  },

  async fetchCreatorSpotlight(limit = 10) {
    const { rows } = await dbPool.query(`
      SELECT DISTINCT ON (publisher) 
        id,
        publisher as creator,
        series as title,
        series,
        issue_number as "issueNumber"
      FROM comic_covers
      WHERE publisher IS NOT NULL AND series IS NOT NULL
      LIMIT $1
    `, [limit]);
    return addCoverUrl(rows);
  },

  async fetchCharacterMomentum(limit = 10) {
    const { rows } = await dbPool.query(`
      SELECT
        id,
        series as title,
        series,
        issue_number as "issueNumber",
        featured_characters as "featuredCharacters",
        significance_tier as "significanceTier"
      FROM comic_covers
      WHERE series IS NOT NULL
        AND featured_characters IS NOT NULL
      ORDER BY random()
      LIMIT $1
    `, [limit]);
    return addCoverUrl(rows);
  },

  async fetchMarketAssetDetail(id: string | number) {
    return this.fetchComicById(id);
  },

  async fetchStoryArcs(limit = 10) {
    const { rows } = await dbPool.query(`
      SELECT DISTINCT ON (series) 
        id,
        series,
        series as title,
        issue_number as "issueNumber"
      FROM comic_covers
      WHERE series IS NOT NULL
      LIMIT $1
    `, [limit]);
    return addCoverUrl(rows);
  },

  async fetchNarrativeMilestones(limit = 12) {
    return this.fetchKeyIssues(limit);
  },

  async getStats() {
    const { rows } = await dbPool.query(`
      SELECT
        COUNT(*) as total_covers,
        COUNT(CASE WHEN image_url IS NOT NULL THEN 1 END) as covers_with_images,
        COUNT(CASE WHEN significance_tier <= 2 THEN 1 END) as key_issues,
        COUNT(CASE WHEN first_appearance_of IS NOT NULL THEN 1 END) as first_appearances,
        COUNT(CASE WHEN record_sale_price > 1000 THEN 1 END) as grails,
        COUNT(DISTINCT publisher) as publishers,
        COUNT(DISTINCT series) as series_count
      FROM comic_covers
    `);
    return rows[0];
  },

  async getDatabaseDiagnostics() {
    const tables = await dbPool.query(`
      SELECT tablename, 
             (SELECT COUNT(*) FROM information_schema.columns WHERE table_name = tablename) as column_count
      FROM pg_tables 
      WHERE schemaname = 'public'
      LIMIT 20
    `);
    
    const counts: Record<string, number> = {};
    for (const t of tables.rows) {
      try {
        const { rows } = await dbPool.query(`SELECT COUNT(*) as c FROM "${t.tablename}"`);
        counts[t.tablename] = parseInt(rows[0].c);
      } catch {
        counts[t.tablename] = 0;
      }
    }
    
    return {
      database: 'supabase',
      tables: tables.rows.length,
      counts
    };
  }
};
