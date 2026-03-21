'use strict';

const { resolveProductionAge } = require('../../../canonical/era_definitions_cjs.cjs');

function cleanSeriesName(productName) {
  return productName
    .replace(/#\d+[A-Z]?/gi, '')
    .replace(/\(.*?\)/g, '')
    .replace(/\[.*?\]/g, '')
    .trim();
}

function extractIssueNumber(productName) {
  const match = productName.match(/#(\d+[A-Z]?)/i);
  return match ? match[1] : null;
}

const CULTURAL_ERA_NUMERIC = {
  'platinum': 1, 'golden': 2, 'atomic': 3, 'silver': 4,
  'bronze': 5, 'copper': 6, 'modern': 7, 'independent': 8, 'postmodern': 9,
};

function mapEra(year) {
  const productionAge = resolveProductionAge(year);
  return {
    name: productionAge.charAt(0).toUpperCase() + productionAge.slice(1),
    numeric: CULTURAL_ERA_NUMERIC[productionAge] ?? 7,
  };
}

function translateProduct(raw) {
  const releaseYear = raw['release-date']
    ? new Date(raw['release-date']).getFullYear()
    : null;

  const era = releaseYear ? mapEra(releaseYear) : null;

  const decode = v => (v ? Math.round(v) / 100 : 0);

  const ungraded     = decode(raw['loose-price']);
  const graded_mid   = decode(raw['graded-price']);
  const graded_high  = decode(raw['condition-17-price']);
  const graded_elite = decode(raw['condition-18-price']);

  const normalized = {
    ungraded,
    cgc_90_equiv: graded_mid,
    cgc_94_equiv: graded_high,
    cgc_98_equiv: graded_elite,
  };

  return {
    instrumentId: raw.id,

    identity: {
      productName: raw['product-name'],
      seriesName: cleanSeriesName(raw['product-name']),
      issueNumber: extractIssueNumber(raw['product-name']),
      publisherContext: raw['console-name'],
      releaseDate: raw['release-date'],
      releaseYear,
      era,
    },

    market: {
      salesVolume: parseInt(raw['sales-volume'] || 0, 10),
      liquidityBase: Math.log10((parseInt(raw['sales-volume'] || 0, 10)) + 1),
    },

    ladder: {
      raw: {
        ungraded,
        graded_mid,
        graded_high,
        graded_elite,
      },
      normalized,
    },

    retail: {
      looseBuy:  raw['retail-loose-buy']  || 0,
      looseSell: raw['retail-loose-sell'] || 0,
      newBuy:    raw['retail-new-buy']    || 0,
      newSell:   raw['retail-new-sell']   || 0,
    },

    classification: {
      mediaType: raw.genre === 'Comic Book' ? 'Comic Book' : 'Other',
      format: 'Single Issue',
    },

    anchor:   null,
    sovereign: null,
  };
}

module.exports = { translateProduct, cleanSeriesName, mapEra };
