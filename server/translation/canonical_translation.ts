/* =========================================================
   PANEL PROFITS — CANONICAL TRANSLATION LAYER
   ---------------------------------------------------------
   Converts raw PriceCharting API product object
   into normalized Panel Profits instrument object.

   RULES:
   - Pennies → USD conversion happens here.
   - No raw ladder fields leak past this layer.
   - Hardcover / TPB / Omnibus flagged as NON_ASSET.
   - Single issues (incl. reprints + variants) = EQUITY.
   - Print iteration and cover variant preserved.
   ========================================================= */

export type RawProduct = {
  id: string;
  "product-name": string;
  genre?: string;
  "console-name"?: string;
  "release-date"?: string;
  "sales-volume"?: number;
  "loose-price"?: number;
  "graded-price"?: number;
  "condition-17-price"?: number;
  "condition-18-price"?: number;
  "bgs-10-price"?: number;
  "retail-loose-buy"?: number;
  "retail-loose-sell"?: number;
  "retail-new-buy"?: number;
  "retail-new-sell"?: number;
};

export type CanonicalInstrument = {
  instrumentId: string;
  identity: {
    productName: string;
    seriesName: string;
    issueNumber: string | null;
    printIteration: string | null;
    variantDescriptor: string | null;
    releaseDate: string | null;
    releaseYear: number | null;
    era: { name: string; numeric: number } | null;
  };
  classification: {
    assetClass: "SINGLE_ISSUE_EQUITY" | "FORMAT_PACKAGE" | "OTHER";
  };
  market: {
    salesVolume: number;
    liquidityBase: number;
  };
  ladder: {
    normalized: {
      ungraded: number;
      cgc_90_equiv: number;
      cgc_94_equiv: number;
      cgc_98_equiv: number;
    };
  };
  retail: {
    looseBuy: number;
    looseSell: number;
    newBuy: number;
    newSell: number;
  };
  anchor: string | null;
  sovereign: string | null;
};

function penniesToUSD(p?: number): number {
  if (!p) return 0;
  return Number((p / 100).toFixed(2));
}

function extractIssueNumber(name: string): string | null {
  const match = name.match(/#(\d+[A-Z]?)/i);
  return match ? match[1] : null;
}

function extractPrintIteration(name: string): string | null {
  const match = name.match(/(\d+(st|nd|rd|th)\s+Printing)/i);
  return match ? match[1] : null;
}

function extractVariantDescriptor(name: string): string | null {
  const match = name.match(/\[(.*?)\]/);
  return match ? match[1] : null;
}

function cleanSeriesName(name: string): string {
  return name
    .replace(/#\d+[A-Z]?/gi, "")
    .replace(/\(.*?\)/g, "")
    .replace(/\[.*?\]/g, "")
    .replace(/\d+(st|nd|rd|th)\s+Printing/gi, "")
    .trim();
}

function mapEra(year: number | null) {
  if (!year) return null;
  if (year < 1938) return { name: "Platinum", numeric: 1 };
  if (year <= 1945) return { name: "Golden", numeric: 2 };
  if (year <= 1955) return { name: "Atomic", numeric: 3 };
  if (year <= 1969) return { name: "Silver", numeric: 4 };
  if (year <= 1984) return { name: "Bronze", numeric: 5 };
  if (year <= 1991) return { name: "Copper", numeric: 6 };
  if (year <= 2004) return { name: "Modern", numeric: 7 };
  if (year <= 2016) return { name: "Independent", numeric: 8 };
  return { name: "Post-Modern", numeric: 9 };
}

function classifyAsset(name: string): "SINGLE_ISSUE_EQUITY" | "FORMAT_PACKAGE" | "OTHER" {
  if (/(Hardcover|HC|TPB|Trade Paperback|Omnibus|Box Set|Graphic Novel|Volume|Vol\.)/i.test(name)) {
    return "FORMAT_PACKAGE";
  }
  if (/#\d+/i.test(name)) {
    return "SINGLE_ISSUE_EQUITY";
  }
  return "OTHER";
}

export function translateProduct(raw: RawProduct): CanonicalInstrument {
  const productName = raw["product-name"];
  const releaseYear = raw["release-date"]
    ? new Date(raw["release-date"]).getFullYear()
    : null;

  const assetClass = classifyAsset(productName);

  const normalizedLadder = {
    ungraded: penniesToUSD(raw["loose-price"]),
    cgc_90_equiv: penniesToUSD(raw["graded-price"]),
    cgc_94_equiv: penniesToUSD(raw["condition-17-price"]),
    cgc_98_equiv: penniesToUSD(raw["condition-18-price"]),
  };

  return {
    instrumentId: raw.id,
    identity: {
      productName,
      seriesName: cleanSeriesName(productName),
      issueNumber: extractIssueNumber(productName),
      printIteration: extractPrintIteration(productName),
      variantDescriptor: extractVariantDescriptor(productName),
      releaseDate: raw["release-date"] || null,
      releaseYear,
      era: mapEra(releaseYear),
    },
    classification: { assetClass },
    market: {
      salesVolume: raw["sales-volume"] || 0,
      liquidityBase: Math.log10((raw["sales-volume"] || 0) + 1),
    },
    ladder: { normalized: normalizedLadder },
    retail: {
      looseBuy: penniesToUSD(raw["retail-loose-buy"]),
      looseSell: penniesToUSD(raw["retail-loose-sell"]),
      newBuy: penniesToUSD(raw["retail-new-buy"]),
      newSell: penniesToUSD(raw["retail-new-sell"]),
    },
    anchor: null,
    sovereign: null,
  };
}
