const fs = require('fs/promises');
const path = require('path');
const { closePool, isDatabaseConfigured, query } = require('../db/client');

async function main() {
  if (!isDatabaseConfigured()) {
    throw new Error('PostgreSQL no esta configurado. Crea tu archivo .env antes de cargar datos.');
  }

  const filePath = path.join(__dirname, '..', 'db', 'seed.sql');
  const sql = await fs.readFile(filePath, 'utf8');
  await query(sql);
  console.log('Datos semilla cargados correctamente.');
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
