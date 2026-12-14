const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.PGHOST || process.env.DB_HOST || 'localhost',
  port: Number(process.env.PGPORT || process.env.DB_PORT) || 5432,
  database: process.env.PGDATABASE || process.env.DB_NAME || 'hostel_management',
  user: process.env.PGUSER || process.env.DB_USER || 'postgres',
  password: String(process.env.PGPASSWORD ?? process.env.DB_PASSWORD ?? ''),
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err);
});

async function testConnection() {
  const result = await pool.query(
    'SELECT current_database() AS database, current_user AS "user", NOW() AS server_time'
  );
  return result.rows[0];
}

module.exports = {
  pool,
  query: (text, params) => pool.query(text, params),
  testConnection,
};
