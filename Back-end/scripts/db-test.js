const { closePool, testConnection } = require('../db/client');

async function main() {
  const result = await testConnection();

  if (!result.configured) {
    throw new Error('PostgreSQL no esta configurado. Crea tu archivo .env primero.');
  }

  console.log(`Conexion OK a PostgreSQL: db=${result.database} user=${result.user}`);
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
