const fs = require('fs/promises');
const path = require('path');
const { closePool, isDatabaseConfigured, query } = require('../db/client');

async function runFile(relativePath) {
  const filePath = path.join(__dirname, '..', 'db', relativePath);
  const sql = await fs.readFile(filePath, 'utf8');
  await query(sql);
}

async function main() {
  if (!isDatabaseConfigured()) {
    throw new Error('PostgreSQL no esta configurado. Crea tu archivo .env antes de inicializar la base.');
  }

  await runFile('schema.sql');
  console.log('Esquema PostgreSQL aplicado correctamente.');
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
