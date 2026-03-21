import { ingestPublisher, ingestCopperAge, ingestModernAge, ingestAllIndependent, ingestPostModern } from './services/targetedBulkIngest.js';

const era = process.argv[2] || 'copper';
const publisher = process.argv[3] || 'Image Comics';

if (era === 'copper-all') {
  console.log('🔶 Starting FULL Copper Age ingest...');
  ingestCopperAge().then(() => console.log('✅ Copper Age complete')).catch(console.error);
} else if (era === 'modern-all') {
  console.log('🔵 Starting FULL Modern Age ingest...');
  ingestModernAge().then(() => console.log('✅ Modern Age complete')).catch(console.error);
} else if (era === 'independent-all') {
  console.log('🟣 Starting FULL Independent Era ingest...');
  ingestAllIndependent().then(() => console.log('✅ Independent Era complete')).catch(console.error);
} else if (era === 'postmodern-all') {
  console.log('🟢 Starting FULL Post-Modern ingest...');
  ingestPostModern().then(() => console.log('✅ Post-Modern complete')).catch(console.error);
} else {
  console.log(`📚 Ingesting ${publisher} for ${era}...`);
  ingestPublisher(era, publisher).then(r => console.log('Result:', r)).catch(console.error);
}
