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
      '../../database/migrations/004_block1_to_4_and_room_types.sql'
    );
    const sql = fs.readFileSync(sqlPath, 'utf8');
    await client.query(sql);

    const blocks = await client.query('SELECT DISTINCT hostel_block FROM rooms ORDER BY hostel_block');
    const types = await client.query('SELECT DISTINCT room_type FROM rooms ORDER BY room_type');
    const students = await client.query(`
      SELECT s.id, s.student_name, s.register_number, s.phone_number, r.hostel_block, r.room_number, r.room_type
      FROM students s
      LEFT JOIN rooms r ON s.room_id = r.id
      ORDER BY s.id
    `);
    const roomCount = await client.query('SELECT COUNT(*)::int AS total FROM rooms');

    console.log('Migration 004 applied successfully.');
    console.log('Blocks:', blocks.rows.map((r) => r.hostel_block));
    console.log('Room types:', types.rows.map((r) => r.room_type));
    console.log('Total rooms:', roomCount.rows[0].total);
    console.table(students.rows);
  } finally {
    await client.end().catch(() => {});
  }
}

runMigration().catch((err) => {
  console.error(`Migration 004 failed [${err.code || 'ERR'}]:`, err.message);
  process.exit(1);
});
