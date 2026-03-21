const RATES_TO_USD: Record<string, number> = {
  USD: 1.0,
  EUR: 1.08,
  GBP: 1.26,
  JPY: 0.0067,
  CAD: 0.74,
  AUD: 0.65,
  BRL: 0.18,
  MXN: 0.058,
  CHF: 1.12,
  SEK: 0.096,
  NOK: 0.094,
  DKK: 0.145,
  PLN: 0.25,
  CZK: 0.044,
  HUF: 0.0027,
  INR: 0.012,
  KRW: 0.00075,
  CNY: 0.14,
  TWD: 0.031,
  HKD: 0.128,
  SGD: 0.74,
  THB: 0.028,
  PHP: 0.018,
  IDR: 0.000063,
  MYR: 0.22,
  ZAR: 0.055,
  TRY: 0.031,
  RUB: 0.011,
  ARS: 0.0011,
  CLP: 0.0011,
  COP: 0.00025,
  PEN: 0.27,
  ILS: 0.27,
  AED: 0.27,
  SAR: 0.27,
  EGP: 0.021,
  NGN: 0.00065,
  KES: 0.0078,
};

let lastRatesUpdate = 0;

export function convertToUSD(amount: number, currency: string): number {
  const code = currency.toUpperCase();
  const rate = RATES_TO_USD[code];
  if (!rate) return amount;
  return Math.round(amount * rate * 100) / 100;
}

export function detectCurrency(priceText: string): { amount: number; currency: string } | null {
  const patterns: [RegExp, string][] = [
    [/\$\s*([\d,]+\.?\d{0,2})/, 'USD'],
    [/USD\s*([\d,]+\.?\d{0,2})/, 'USD'],
    [/€\s*([\d,]+\.?\d{0,2})/, 'EUR'],
    [/EUR\s*([\d,]+\.?\d{0,2})/, 'EUR'],
    [/£\s*([\d,]+\.?\d{0,2})/, 'GBP'],
    [/GBP\s*([\d,]+\.?\d{0,2})/, 'GBP'],
    [/¥\s*([\d,]+)/, 'JPY'],
    [/JPY\s*([\d,]+)/, 'JPY'],
    [/CA\$\s*([\d,]+\.?\d{0,2})/, 'CAD'],
    [/CAD\s*([\d,]+\.?\d{0,2})/, 'CAD'],
    [/A\$\s*([\d,]+\.?\d{0,2})/, 'AUD'],
    [/AUD\s*([\d,]+\.?\d{0,2})/, 'AUD'],
    [/R\$\s*([\d,]+\.?\d{0,2})/, 'BRL'],
    [/BRL\s*([\d,]+\.?\d{0,2})/, 'BRL'],
    [/MX\$\s*([\d,]+\.?\d{0,2})/, 'MXN'],
    [/MXN\s*([\d,]+\.?\d{0,2})/, 'MXN'],
    [/₩\s*([\d,]+)/, 'KRW'],
    [/KRW\s*([\d,]+)/, 'KRW'],
    [/₹\s*([\d,]+\.?\d{0,2})/, 'INR'],
    [/INR\s*([\d,]+\.?\d{0,2})/, 'INR'],
    [/CHF\s*([\d,]+\.?\d{0,2})/, 'CHF'],
    [/SEK\s*([\d,]+\.?\d{0,2})/, 'SEK'],
    [/NOK\s*([\d,]+\.?\d{0,2})/, 'NOK'],
    [/DKK\s*([\d,]+\.?\d{0,2})/, 'DKK'],
    [/PLN\s*([\d,]+\.?\d{0,2})/, 'PLN'],
    [/₺\s*([\d,]+\.?\d{0,2})/, 'TRY'],
    [/ZAR\s*([\d,]+\.?\d{0,2})/, 'ZAR'],
  ];

  for (const [pattern, currency] of patterns) {
    const match = priceText.match(pattern);
    if (match) {
      return {
        amount: parseFloat(match[1].replace(/,/g, '')),
        currency,
      };
    }
  }
  return null;
}

export async function refreshRates(): Promise<void> {
  if (Date.now() - lastRatesUpdate < 24 * 60 * 60 * 1000) return;

  try {
    const response = await fetch('https://open.er-api.com/v6/latest/USD', {
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) return;

    const data = await response.json();
    if (data.rates) {
      for (const [code, rate] of Object.entries(data.rates)) {
        if (typeof rate === 'number' && rate > 0) {
          RATES_TO_USD[code] = 1 / rate;
        }
      }
      lastRatesUpdate = Date.now();
      console.log('[CURRENCY] Exchange rates refreshed');
    }
  } catch {
  }
}

export function getSupportedCurrencies(): string[] {
  return Object.keys(RATES_TO_USD);
}
