const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const { Client } = require('pg');

async function initDatabase() {
  const host = process.env.PGHOST || 'localhost';
  const port = Number(process.env.PGPORT) || 5432;
  const user = process.env.PGUSER || 'postgres';
  const password = String(process.env.PGPASSWORD ?? '');
  const dbName = process.env.PGDATABASE || 'hostel_management';

  const adminClient = new Client({
    host,
    port,
    user,
    password,
    database: 'postgres',
  });

  try {
    await adminClient.connect();
    console.log(`Connected to PostgreSQL server at ${host}:${port} as "${user}".`);

    const dbCheck = await adminClient.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [dbName]
    );

    if (dbCheck.rowCount === 0) {
      if (!/^[A-Za-z0-9_]+$/.test(dbName)) {
        throw new Error(`Invalid database name: ${dbName}`);
      }
      await adminClient.query(`CREATE DATABASE "${dbName}"`);
      console.log(`Created database "${dbName}".`);
    } else {
      console.log(`Database "${dbName}" already exists.`);
    }
  } finally {
    await adminClient.end().catch(() => {});
  }

  const appClient = new Client({
    host,
    port,
    user,
    password,
    database: dbName,
  });

  try {
    await appClient.connect();
    const schemaPath = path.resolve(__dirname, '../../database/schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');
    await appClient.query(schemaSql);
    console.log('Applied database/schema.sql successfully.');

    const tablesRes = await appClient.query(
      `SELECT table_name
       FROM information_schema.tables
       WHERE table_schema = 'public'
       ORDER BY table_name`
    );
    const roomsCount = await appClient.query('SELECT COUNT(*)::int AS count FROM rooms');
    const studentsCount = await appClient.query('SELECT COUNT(*)::int AS count FROM students');

    console.log('Tables:', tablesRes.rows.map((r) => r.table_name).join(', '));
    console.log(`Rooms count: ${roomsCount.rows[0].count}, Students count: ${studentsCount.rows[0].count}`);
  } finally {
    await appClient.end().catch(() => {});
  }
}

initDatabase().catch((err) => {
  console.error(`Database initialization failed [${err.code || 'ERR'}]:`, err.message);
  process.exit(1);
});
