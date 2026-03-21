import pkg from "pg";
const { Client } = pkg;

const client = new Client({ connectionString: process.env.DATABASE_URL });

await client.connect();
console.log("=== CONNECTED ===");

const tables = await client.query(`
  SELECT schemaname, tablename
  FROM pg_tables
  WHERE schemaname NOT IN ('pg_catalog','information_schema')
`);

console.log("TABLE COUNT:", tables.rows.length);

for (const t of tables.rows) {
  const q = `SELECT count(*) FROM "${t.schemaname}"."${t.tablename}"`;
  const r = await client.query(q);
  console.log(`${t.schemaname}.${t.tablename}: ${r.rows[0].count}`);
}

await client.end();
console.log("=== DONE ===");
