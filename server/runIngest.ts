import { ingestPublisher, ingestCopperAge, ingestModernAge, ingestAllIndependent, ingestPostModern } from './services/targetedBulkIngest.js';

const era = process.argv[2] || 'copper';
const publisher = process.argv[3] || 'Image Comics';

async function main() {
  if (era === 'copper-all') {
    console.log('🔶 Starting FULL Copper Age ingest...');
    await ingestCopperAge();
    console.log('✅ Copper Age complete');
  } else if (era === 'modern-all') {
    console.log('🔵 Starting FULL Modern Age ingest...');
    await ingestModernAge();
    console.log('✅ Modern Age complete');
  } else if (era === 'independent-all') {
    console.log('🟣 Starting FULL Independent Era ingest...');
    await ingestAllIndependent();
    console.log('✅ Independent Era complete');
  } else if (era === 'postmodern-all') {
    console.log('🟢 Starting FULL Post-Modern ingest...');
    await ingestPostModern();
    console.log('✅ Post-Modern complete');
  } else {
    console.log(`📚 Ingesting ${publisher} for ${era}...`);
    const result = await ingestPublisher(era, publisher);
    console.log('Result:', result);
  }
}

main().catch(console.error);
