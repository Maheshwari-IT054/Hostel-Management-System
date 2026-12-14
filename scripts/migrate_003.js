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
      '../../database/migrations/003_fixed_facilities_and_bathrooms.sql'
    );
    const sql = fs.readFileSync(sqlPath, 'utf8');
    await client.query(sql);

    const bRes = await client.query(
      `SELECT building_number, name, default_capacity, supports_ac,
              attached_bathrooms_count, base_yearly_fee, non_ac_yearly_fee, ac_yearly_fee
       FROM buildings ORDER BY building_number`
    );
    const sRes = await client.query('SELECT COUNT(*)::int AS students FROM students');
    console.log('Migration 003 applied successfully.');
    console.table(bRes.rows);
    console.log('Existing students preserved:', sRes.rows[0].students);
  } finally {
    await client.end().catch(() => {});
  }
}

runMigration().catch((err) => {
  console.error(`Migration 003 failed [${err.code || 'ERR'}]:`, err.message);
  process.exit(1);
});
