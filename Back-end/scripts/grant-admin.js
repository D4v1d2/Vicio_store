require('../config/env');

const { closePool, query } = require('../db/client');

async function main() {
  const email = String(process.argv[2] || '').trim().toLowerCase();

  if (!email) {
    throw new Error('Uso: node Back-end/scripts/grant-admin.js correo@dominio.com');
  }

  const roleResult = await query(
    `
      INSERT INTO roles (nombre_rol)
      VALUES ('admin')
      ON CONFLICT (nombre_rol) DO UPDATE SET nombre_rol = EXCLUDED.nombre_rol
      RETURNING rol_id
    `
  );

  const adminRoleId = roleResult.rows[0].rol_id;

  const userResult = await query(
    `
      UPDATE usuarios
      SET rol_id = $2
      WHERE LOWER(email) = LOWER($1)
      RETURNING usuario_id AS id, email
    `,
    [email, adminRoleId]
  );

  if (!userResult.rows[0]) {
    throw new Error(`No encontre un usuario con el email ${email}.`);
  }

  console.log(`Usuario ${userResult.rows[0].email} promovido a admin.`);
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
