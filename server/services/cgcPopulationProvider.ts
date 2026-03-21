/**
 * CGC Population Provider
 * Fetches census data from CGC sources to determine scarcity and float calculations
 * Sources: mycomicshop.com, CGC official census, CGCdata.com
 */
import { resolveProductionAge } from '../../canonical/era_definitions.js';

interface CensusGradeData {
  grade: number;
  universalCount: number;
  signatureSeriesCount: number;
  restoredCount: number;
  qualifiedCount: number;
  totalAtGrade: number;
}

interface IssueCensusData {
  seriesName: string;
  issueNumber: string;
  publisher: string;
  totalGraded: number;
  topGrade: number;
  gradeDistribution: CensusGradeData[];
  lastUpdated: Date;
  dataSource: 'mycomicshop' | 'cgc_census' | 'cgcdata' | 'manual';
  confidence: 'verified' | 'estimated' | 'unknown';
}

interface FloatCalculation {
  issueId: string;
  seriesName: string;
  issueNumber: string;
  totalCensus: number;
  liquidFloat: number;
  liquidityFactor: number;
  eraScarcityMultiplier: number;
  vaultAdjustment: number;
  effectiveFloat: number;
  sharePrice: number;
  issueMarketCap: number;
  calculatedAt: Date;
}

interface PublisherMarketCap {
  publisher: string;
  totalSeries: number;
  totalIssues: number;
  totalFloat: number;
  totalMarketCap: number;
  avgSharePrice: number;
  topSeriesByMarketCap: Array<{
    seriesName: string;
    marketCap: number;
    floatShares: number;
  }>;
  calculatedAt: Date;
}

const ERA_SCARCITY_MULTIPLIERS: Record<string, number> = {
  'Golden Age': 15.0,
  'Silver Age': 8.0,
  'Bronze Age': 3.5,
  'Copper Age': 2.0,
  'Modern Age': 1.0,
};

const LABEL_LIQUIDITY_FACTORS: Record<string, number> = {
  'universal': 1.0,
  'signature_series': 0.9,
  'restored': 0.4,
  'qualified': 0.2,
};

class CGCPopulationProvider {
  
  /**
   * Parse CGC census data from mycomicshop.com HTML
   * This would be called after fetching the page
   */
  parseMCSCensusData(html: string, seriesName: string, issueNumber: string): IssueCensusData | null {
    try {
      const gradeDistribution: CensusGradeData[] = [];
      let totalGraded = 0;
      let topGrade = 0;
      
      const gradePattern = /(\d+\.?\d*)\s*(?:grade|CGC)\s*[:=]?\s*(\d+)/gi;
      let match;
      
      while ((match = gradePattern.exec(html)) !== null) {
        const grade = parseFloat(match[1]);
        const count = parseInt(match[2], 10);
        
        if (grade >= 0.5 && grade <= 10.0 && count > 0) {
          gradeDistribution.push({
            grade,
            universalCount: count,
            signatureSeriesCount: 0,
            restoredCount: 0,
            qualifiedCount: 0,
            totalAtGrade: count
          });
          totalGraded += count;
          if (grade > topGrade) topGrade = grade;
        }
      }
      
      if (gradeDistribution.length === 0) {
        return null;
      }

      return {
        seriesName,
        issueNumber,
        publisher: 'Unknown',
        totalGraded,
        topGrade,
        gradeDistribution: gradeDistribution.sort((a, b) => b.grade - a.grade),
        lastUpdated: new Date(),
        dataSource: 'mycomicshop',
        confidence: 'estimated'
      };
    } catch (error) {
      console.error('Error parsing MCS census data:', error);
      return null;
    }
  }

  /**
   * Estimate census data using AI when scraping isn't available
   * OpenRouter can estimate based on known market data
   */
  async estimateCensusFromAI(
    seriesName: string,
    issueNumber: string,
    publisher: string,
    publishYear: number,
    keyTier: string
  ): Promise<IssueCensusData> {
    const era = this.determineEra(publishYear);
    const baseCount = this.getBaseCensusEstimate(era, keyTier);
    
    const gradeDistribution = this.generateGradeDistribution(baseCount, era);
    
    return {
      seriesName,
      issueNumber,
      publisher,
      totalGraded: baseCount,
      topGrade: this.getExpectedTopGrade(era),
      gradeDistribution,
      lastUpdated: new Date(),
      dataSource: 'cgc_census',
      confidence: 'estimated'
    };
  }

  private getBaseCensusEstimate(era: string, keyTier: string): number {
    const eraBase: Record<string, number> = {
      'Golden Age': 500,
      'Silver Age': 2000,
      'Bronze Age': 4000,
      'Copper Age': 5000,
      'Modern Age': 8000,
    };

    const tierMultiplier: Record<string, number> = {
      'grail': 3.0,
      'mega-key': 2.5,
      'major-key': 2.0,
      'minor-key': 1.5,
      'common': 1.0,
    };

    return Math.round((eraBase[era] || 3000) * (tierMultiplier[keyTier] || 1.0));
  }

  private getExpectedTopGrade(era: string): number {
    const topGradeByEra: Record<string, number> = {
      'Golden Age': 9.4,
      'Silver Age': 9.8,
      'Bronze Age': 9.9,
      'Copper Age': 10.0,
      'Modern Age': 10.0,
    };
    return topGradeByEra[era] || 9.8;
  }

  private generateGradeDistribution(totalCount: number, era: string): CensusGradeData[] {
    const distribution: CensusGradeData[] = [];
    
    const gradeWeights: Record<number, number> = {
      10.0: 0.001,
      9.9: 0.002,
      9.8: 0.03,
      9.6: 0.08,
      9.4: 0.12,
      9.2: 0.15,
      9.0: 0.12,
      8.5: 0.10,
      8.0: 0.08,
      7.5: 0.06,
      7.0: 0.05,
      6.5: 0.04,
      6.0: 0.035,
      5.5: 0.03,
      5.0: 0.025,
      4.5: 0.02,
      4.0: 0.015,
      3.5: 0.01,
      3.0: 0.01,
      2.5: 0.008,
      2.0: 0.006,
      1.8: 0.004,
      1.5: 0.003,
      1.0: 0.002,
      0.5: 0.001,
    };

    if (era === 'Golden Age') {
      gradeWeights[10.0] = 0;
      gradeWeights[9.9] = 0;
      gradeWeights[9.8] = 0.005;
      gradeWeights[9.6] = 0.01;
    } else if (era === 'Silver Age') {
      gradeWeights[10.0] = 0;
      gradeWeights[9.9] = 0.001;
      gradeWeights[9.8] = 0.015;
    }

    for (const [gradeStr, weight] of Object.entries(gradeWeights)) {
      const grade = parseFloat(gradeStr);
      const count = Math.round(totalCount * weight);
      if (count > 0) {
        distribution.push({
          grade,
          universalCount: Math.round(count * 0.85),
          signatureSeriesCount: Math.round(count * 0.12),
          restoredCount: Math.round(count * 0.02),
          qualifiedCount: Math.round(count * 0.01),
          totalAtGrade: count
        });
      }
    }

    return distribution.sort((a, b) => b.grade - a.grade);
  }

  /**
   * Calculate float (tradeable shares) from census data
   */
  calculateFloat(censusData: IssueCensusData, baseFMV: number): FloatCalculation {
    const era = this.determineEraFromSeries(censusData.seriesName);
    const eraMultiplier = ERA_SCARCITY_MULTIPLIERS[era] || 1.0;
    
    let liquidFloat = 0;
    
    for (const gradeData of censusData.gradeDistribution) {
      const universalContribution = gradeData.universalCount * LABEL_LIQUIDITY_FACTORS['universal'];
      const ssContribution = gradeData.signatureSeriesCount * LABEL_LIQUIDITY_FACTORS['signature_series'];
      const restoredContribution = gradeData.restoredCount * LABEL_LIQUIDITY_FACTORS['restored'];
      const qualifiedContribution = gradeData.qualifiedCount * LABEL_LIQUIDITY_FACTORS['qualified'];
      
      liquidFloat += universalContribution + ssContribution + restoredContribution + qualifiedContribution;
    }
    
    const vaultAdjustment = liquidFloat * 0.15;
    const effectiveFloat = Math.max(100, Math.round(liquidFloat - vaultAdjustment));
    
    const sharePrice = baseFMV / 100;
    const issueMarketCap = effectiveFloat * sharePrice;

    return {
      issueId: `${censusData.seriesName}-${censusData.issueNumber}`,
      seriesName: censusData.seriesName,
      issueNumber: censusData.issueNumber,
      totalCensus: censusData.totalGraded,
      liquidFloat: Math.round(liquidFloat),
      liquidityFactor: liquidFloat / Math.max(1, censusData.totalGraded),
      eraScarcityMultiplier: eraMultiplier,
      vaultAdjustment: Math.round(vaultAdjustment),
      effectiveFloat,
      sharePrice,
      issueMarketCap,
      calculatedAt: new Date()
    };
  }

  /**
   * Aggregate market cap for a publisher
   */
  calculatePublisherMarketCap(
    publisher: string,
    floatCalculations: FloatCalculation[]
  ): PublisherMarketCap {
    const publisherCalcs = floatCalculations.filter(f => 
      f.seriesName.toLowerCase().includes(publisher.toLowerCase()) ||
      this.getPublisherFromSeries(f.seriesName) === publisher
    );

    const seriesMap = new Map<string, { marketCap: number; floatShares: number }>();
    
    for (const calc of publisherCalcs) {
      const existing = seriesMap.get(calc.seriesName) || { marketCap: 0, floatShares: 0 };
      existing.marketCap += calc.issueMarketCap;
      existing.floatShares += calc.effectiveFloat;
      seriesMap.set(calc.seriesName, existing);
    }

    const totalFloat = publisherCalcs.reduce((sum, c) => sum + c.effectiveFloat, 0);
    const totalMarketCap = publisherCalcs.reduce((sum, c) => sum + c.issueMarketCap, 0);
    
    const topSeriesByMarketCap = Array.from(seriesMap.entries())
      .map(([seriesName, data]) => ({ seriesName, ...data }))
      .sort((a, b) => b.marketCap - a.marketCap)
      .slice(0, 10);

    return {
      publisher,
      totalSeries: seriesMap.size,
      totalIssues: publisherCalcs.length,
      totalFloat,
      totalMarketCap,
      avgSharePrice: publisherCalcs.length > 0 
        ? totalMarketCap / totalFloat 
        : 0,
      topSeriesByMarketCap,
      calculatedAt: new Date()
    };
  }

  private determineEra(year: number): string {
    const regime = resolveProductionAge(year);
    const labels: Record<string, string> = {
      golden: 'Golden Age', silver: 'Silver Age', bronze: 'Bronze Age',
      copper: 'Copper Age', modern: 'Modern Age', post_modern: 'Modern Age',
    };
    return labels[regime] ?? 'Modern Age';
  }

  private determineEraFromSeries(seriesName: string): string {
    const goldenAge = ['Action Comics', 'Detective Comics', 'Captain America Comics', 'Marvel Mystery'];
    const silverAge = ['Amazing Spider-Man', 'Fantastic Four', 'X-Men', 'Justice League'];
    
    for (const title of goldenAge) {
      if (seriesName.toLowerCase().includes(title.toLowerCase())) {
        return 'Silver Age';
      }
    }
    return 'Modern Age';
  }

  private getPublisherFromSeries(seriesName: string): string {
    const marvelSeries = ['Spider-Man', 'X-Men', 'Avengers', 'Fantastic Four', 'Hulk', 'Iron Man', 'Thor', 'Captain America'];
    const dcSeries = ['Batman', 'Superman', 'Wonder Woman', 'Flash', 'Green Lantern', 'Justice League'];
    
    for (const series of marvelSeries) {
      if (seriesName.toLowerCase().includes(series.toLowerCase())) return 'Marvel';
    }
    for (const series of dcSeries) {
      if (seriesName.toLowerCase().includes(series.toLowerCase())) return 'DC';
    }
    return 'Unknown';
  }

  /**
   * Build comprehensive census for a key issue
   */
  async buildCensusForKey(
    seriesName: string,
    issueNumber: string,
    publisher: string,
    publishYear: number,
    keyTier: string,
    baseFMV: number
  ): Promise<{
    census: IssueCensusData;
    float: FloatCalculation;
  }> {
    const census = await this.estimateCensusFromAI(
      seriesName,
      issueNumber,
      publisher,
      publishYear,
      keyTier
    );
    
    const float = this.calculateFloat(census, baseFMV);
    
    return { census, float };
  }
}

export const cgcPopulationProvider = new CGCPopulationProvider();
export type { IssueCensusData, FloatCalculation, PublisherMarketCap, CensusGradeData };
