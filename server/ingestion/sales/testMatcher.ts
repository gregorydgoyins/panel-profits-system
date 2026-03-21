import { testMatcher } from './variantMatcher';

const cases = [
  // ─── 5 expected matches (real product_names from comic_instrument_market_artifacts) ───────────────
  {
    title: 'Amazing Spider-Man #300 CGC 9.8 White Pages (1988)',
    expectedVariantId: 'e5798738-4e21-4a95-a8bf-e29a42ff1d4a',
  },
  {
    title: 'Amazing Spider-Man [Newsstand] #300 CGC 9.6 1988 Marvel',
    expectedVariantId: 'f3917b25-2ce2-4bbf-ad14-f5b53a55ee70',
  },
  {
    title: 'Amazing Spider-Man [Jewelers] #129 CGC 9.4 First Punisher',
    expectedVariantId: 'c816d4dc-0982-4e04-9e38-d5aef421c076',
  },
  {
    title: 'Star Wars [35 Cent] #4 CGC 9.8 (1977) Marvel',
    expectedVariantId: 'e2204db7-4c23-4222-880c-91fab5e98332',
  },
  {
    title: 'Captain America [Newsstand] #269 CGC 9.6 Marvel 1982',
    expectedVariantId: '409320f5-07da-4c42-94d3-2db588757dbe',
  },

  // ─── 2 null rejects (no # / no match) ────────────────────────────────────────
  {
    title: 'CGC 9.8 Graded Comic Book Lot Mixed Keys Silver Age',
    expectNull: true,
  },
  {
    title: 'Batman CGC 9.8 Golden Age Key 1940 DC Comics',
    expectNull: true,
  },

  // ─── ASM #129 standard (no bracket indicator → standard) ─────────────────────
  {
    title: 'Amazing Spider-Man #129 CGC 9.4 1974 First Punisher',
    expectedVariantId: '6dc1d86c-9e39-4b4a-90f4-15eba21d13d0',
  },
  {
    title: 'The Incredible Hulk [2nd Print] #393 CGC 9.8 1992',
    expectedVariantId: 'd5d0fab0-c2ca-4dc2-8a83-8e2500a42a6a',
  },
];

testMatcher(cases).catch((err) => {
  console.error('[TEST-MATCHER] Fatal:', err.message);
  process.exit(1);
});
