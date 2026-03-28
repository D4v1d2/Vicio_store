require('../config/env');

const { Pool } = require('pg');

function isDatabaseRequired() {
  const value = String(process.env.REQUIRE_DATABASE || 'true').toLowerCase();
  return value !== 'false';
}

function isDatabaseConfigured() {
  return Boolean(
    process.env.DATABASE_URL ||
      (process.env.PGHOST &&
        process.env.PGDATABASE &&
        process.env.PGUSER)
  );
}

let pool = null;

function getPool() {
  if (!isDatabaseConfigured()) {
    return null;
  }

  if (!pool) {
    const config = process.env.DATABASE_URL
      ? {
          connectionString: process.env.DATABASE_URL
        }
      : {
          host: process.env.PGHOST,
          port: process.env.PGPORT ? Number(process.env.PGPORT) : 5432,
          database: process.env.PGDATABASE,
          user: process.env.PGUSER,
          password: process.env.PGPASSWORD
        };

    pool = new Pool(config);
  }

  return pool;
}

async function query(text, params = []) {
  const activePool = getPool();
  if (!activePool) {
    throw new Error('Database is not configured.');
  }

  return activePool.query(text, params);
}

async function testConnection() {
  const activePool = getPool();
  if (!activePool) {
    return {
      configured: false,
      connected: false
    };
  }

  const result = await activePool.query('SELECT current_database() AS database, current_user AS user');
  return {
    configured: true,
    connected: true,
    database: result.rows[0].database,
    user: result.rows[0].user
  };
}

async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

module.exports = {
  closePool,
  getPool,
  isDatabaseConfigured,
  isDatabaseRequired,
  query,
  testConnection
};
