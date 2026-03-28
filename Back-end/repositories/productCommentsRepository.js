const { query } = require('../db/client');

let commentsTableReadyPromise = null;

function ensureCommentsTable() {
  if (!commentsTableReadyPromise) {
    commentsTableReadyPromise = query(
      `
        CREATE TABLE IF NOT EXISTS producto_comentarios (
          comentario_id SERIAL PRIMARY KEY,
          producto_id INTEGER REFERENCES productos(producto_id) ON DELETE CASCADE,
          usuario_id INTEGER REFERENCES usuarios(usuario_id) ON DELETE CASCADE,
          calificacion INTEGER NOT NULL DEFAULT 5 CHECK (calificacion BETWEEN 1 AND 5),
          comentario TEXT NOT NULL,
          fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `
    )
      .then(() =>
        query(
          `
            ALTER TABLE producto_comentarios
            ADD COLUMN IF NOT EXISTS calificacion INTEGER
          `
        )
      )
      .then(() =>
        query(
          `
            ALTER TABLE producto_comentarios
            ALTER COLUMN calificacion SET DEFAULT 5
          `
        )
      )
      .then(() =>
        query(
          `
            UPDATE producto_comentarios
            SET calificacion = 5
            WHERE calificacion IS NULL
          `
        )
      )
      .catch((error) => {
      commentsTableReadyPromise = null;
      throw error;
    });
  }

  return commentsTableReadyPromise;
}

async function findProductById(productId) {
  await ensureCommentsTable();

  const result = await query(
    `
      SELECT producto_id AS id, nombre
      FROM productos
      WHERE producto_id = $1
      LIMIT 1
    `,
    [productId]
  );

  return result.rows[0] || null;
}

async function listCommentsByProduct(productId) {
  await ensureCommentsTable();

  const result = await query(
    `
      SELECT
        pc.comentario_id AS id,
        pc.producto_id AS "productId",
        pc.calificacion AS rating,
        pc.comentario AS comment,
        pc.fecha_creacion AS "createdAt",
        u.usuario_id AS "userId",
        COALESCE(NULLIF(CONCAT_WS(' ', p.nombre, p.apellido), ''), u.email) AS author
      FROM producto_comentarios pc
      INNER JOIN usuarios u ON u.usuario_id = pc.usuario_id
      LEFT JOIN perfiles p ON p.usuario_id = u.usuario_id
      WHERE pc.producto_id = $1
      ORDER BY pc.fecha_creacion DESC, pc.comentario_id DESC
      LIMIT 30
    `,
    [productId]
  );

  return result.rows;
}

async function createComment({ productId, userId, rating, comment }) {
  await ensureCommentsTable();

  const result = await query(
    `
      INSERT INTO producto_comentarios (producto_id, usuario_id, calificacion, comentario)
      VALUES ($1, $2, $3, $4)
      RETURNING comentario_id AS id, producto_id AS "productId", calificacion AS rating, comentario AS comment, fecha_creacion AS "createdAt"
    `,
    [productId, userId, rating, comment]
  );

  return result.rows[0];
}

module.exports = {
  createComment,
  ensureCommentsTable,
  findProductById,
  listCommentsByProduct
};
