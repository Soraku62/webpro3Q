// Database connection. Every file that needs the DB does: const { pool } = require('./db');
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

// A "pool" keeps several DB connections open and reuses them.
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // Some hosted databases require SSL. Set DB_SSL=true in that case.
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
});

// Create the tables (if they don't exist yet) by running schema.sql.
async function initDb() {
  const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(sql);
}

module.exports = { pool, initDb };
