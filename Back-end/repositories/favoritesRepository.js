const { query } = require('../db/client');

let favoritesTableReadyPromise = null;

function ensureFavoritesTable() {
  if (!favoritesTableReadyPromise) {
    favoritesTableReadyPromise = query(
      `
        CREATE TABLE IF NOT EXISTS favoritos (
          favorito_id SERIAL PRIMARY KEY,
          usuario_id INTEGER REFERENCES usuarios(usuario_id) ON DELETE CASCADE,
          producto_id INTEGER REFERENCES productos(producto_id) ON DELETE CASCADE,
          fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          UNIQUE (usuario_id, producto_id)
        )
      `
    ).catch((error) => {
      favoritesTableReadyPromise = null;
      throw error;
    });
  }

  return favoritesTableReadyPromise;
}

async function listFavoriteProductIdsByUser(userId) {
  await ensureFavoritesTable();

  const result = await query(
    `
      SELECT producto_id AS "productId"
      FROM favoritos
      WHERE usuario_id = $1
      ORDER BY fecha_creacion DESC, favorito_id DESC
    `,
    [userId]
  );

  return result.rows.map((row) => Number(row.productId));
}

async function addFavorite(userId, productId) {
  await ensureFavoritesTable();

  await query(
    `
      INSERT INTO favoritos (usuario_id, producto_id)
      VALUES ($1, $2)
      ON CONFLICT (usuario_id, producto_id) DO NOTHING
    `,
    [userId, productId]
  );
}

async function removeFavorite(userId, productId) {
  await ensureFavoritesTable();

  await query(
    `
      DELETE FROM favoritos
      WHERE usuario_id = $1
        AND producto_id = $2
    `,
    [userId, productId]
  );
}

module.exports = {
  addFavorite,
  ensureFavoritesTable,
  listFavoriteProductIdsByUser,
  removeFavorite
};
