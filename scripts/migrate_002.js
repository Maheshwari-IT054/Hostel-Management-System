const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const { Client } = require('pg');

async function runMigration() {
  const client = new Client({
    host: process.env.PGHOST || 'localhost',
    port: Number(process.env.PGPORT) || 5432,
    database: process.env.PGDATABASE || 'hostel_management',
    user: process.env.PGUSER || 'postgres',
    password: String(process.env.PGPASSWORD ?? ''),
  });

  try {
    await client.connect();
    const sqlPath = path.resolve(
      __dirname,
      '../../database/migrations/002_buildings_floors_fees_allocations.sql'
    );
    const sql = fs.readFileSync(sqlPath, 'utf8');
    await client.query(sql);

    const summary = await client.query(`
      SELECT
        (SELECT COUNT(*)::int FROM buildings) AS buildings,
        (SELECT COUNT(*)::int FROM floors) AS floors,
        (SELECT COUNT(*)::int FROM rooms WHERE is_legacy = FALSE) AS building_rooms,
        (SELECT COUNT(*)::int FROM rooms WHERE is_legacy = TRUE) AS legacy_rooms,
        (SELECT COUNT(*)::int FROM students) AS students,
        (SELECT COUNT(*)::int FROM room_allocations WHERE status = 'Active') AS active_allocations
    `);

    console.log('Migration 002 completed successfully:');
    console.log(summary.rows[0]);
  } finally {
    await client.end().catch(() => {});
  }
}

runMigration().catch((err) => {
  console.error(`Migration failed [${err.code || 'ERR'}]:`, err.message);
  process.exit(1);
});
