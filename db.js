// Database connection (pg). Every router uses this one pool:
//   const { pool } = require("../db");
// In the course each router did `new Pool({ user, host, database, ... })`.
// Here it is written once, and the connection info comes from DATABASE_URL (.env),
// so the same code works both locally and on Render.
const { Pool } = require("pg");
const fs = require("fs");
const path = require("path");

const pool = new Pool({
  connectionString: process.env.DATABASE_URL, // e.g. postgresql://localhost:5432/qa_app
  // Some hosted databases require SSL. Set DB_SSL=true in that case.
  ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: false } : false,
});

// Create the tables (if they don't exist yet) by running schema.sql.
async function initDb() {
  const sql = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8");
  await pool.query(sql);
}

module.exports = { pool, initDb };
