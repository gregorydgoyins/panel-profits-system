import OpenAI from "openai";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const PROMPT = `Comic book trading simulation "Panel Profits" has these asset types classified:

EQUITY: GRADED_COMIC, RAW_COMIC, SIGNATURE_SERIES, PEDIGREE, NEWSSTAND, DIRECT_EDITION, VARIANT_COVER
COMPOSITE exposures: hero, villain, antihero, henchman, team, villain_team, pet, location, stronghold, artifact, gadget, vehicle, weapon, franchise, creator, event, arc
DERIVATIVES: CALL_OPTION, PUT_OPTION, FUTURE, SWAP, FORWARD
DEBT: BOND, NOTE, ROYALTY
INDEX: ERA_INDEX, VOLATILITY_INDEX, PUBLISHER_INDEX
MODIFIERS: CGC/CBCS/PGX grades, variant types, distribution channels, condition flags

List ALL MISSING asset types that should exist. Use format:
NAME | CATEGORY(EQUITY/COMPOSITE/DERIVATIVE/DEBT/INDEX/MODIFIER) | PRIORITY(H/M/L) | Description

Cover these gaps:
1. Equity: key issues (major/minor), original art, cover art, ashcans, foreign editions, convention exclusives, treasury editions, digests, magazines, animation cels, printing plates, proofs, commissions, polybagged, recalled, error prints, limited editions
2. Composites: story arc baskets, crossover events, publisher baskets, imprints, universes, decade baskets, genre baskets, artist/writer runs, pedigree collections, census composites, movie tie-ins, rogues galleries, origin/death/costume composites
3. Indices: census population, auction trends, speculation heat, grading volume, convention sales, movie impact
4. Derivatives: key issue futures, census options, movie futures, grade upgrade swaps
5. Debt: publisher bonds, IP licensing, adaptation revenue, merchandising rights
6. Modifiers: manufacturing defects, double covers, Mark Jewelers, Whitman, price variants, UPC, recalled/banned, polybagged, raw signed, provenance, color errors

Be exhaustive. Output as structured markdown tables.`;

async function main() {
  console.log("Querying OpenAI...\n");
  
  const response = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [{ role: "user", content: PROMPT }],
    max_tokens: 4000,
  });

  const result = response.choices[0].message.content;
  console.log(result);

  const fs = await import('fs');
  fs.writeFileSync('asset_taxonomy_analysis.md', 
    `# Panel Profits — Missing Asset Types Analysis\n\nGenerated: ${new Date().toISOString()}\n\n${result}`, 
    'utf8'
  );
  console.log("\n\nSaved to: asset_taxonomy_analysis.md");
}

main().catch(console.error);
