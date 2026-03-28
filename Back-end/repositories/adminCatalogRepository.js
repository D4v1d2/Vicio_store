const { getPool, query } = require('../db/client');

async function getAdminCatalogSnapshot() {
  const [categoriesResult, productsResult, warehousesResult] = await Promise.all([
    query(
      `
        SELECT
          categoria_id AS id,
          nombre,
          COALESCE(descripcion, '') AS descripcion
        FROM categorias
        ORDER BY nombre ASC
      `
    ),
    query(
      `
        SELECT
          p.producto_id AS id,
          p.categoria_id AS categoria_id,
          p.nombre,
          COALESCE(c.nombre, 'Sin categoria') AS categoria,
          COALESCE(p.descripcion_larga, '') AS descripcion,
          COALESCE(p.material, '') AS material,
          COALESCE(p.cuidado_prenda, '') AS cuidado,
          COALESCE(
            (
              SELECT pi.url_imagen
              FROM producto_imagenes pi
              WHERE pi.producto_id = p.producto_id
              ORDER BY pi.es_portada DESC, pi.imagen_id ASC
              LIMIT 1
            ),
            ''
          ) AS imagen,
          COALESCE(
            (
              SELECT JSON_AGG(
                JSON_BUILD_OBJECT(
                  'id', v.variante_id,
                  'sku', v.sku,
                  'size', COALESCE(v.talla, ''),
                  'color', COALESCE(v.color, ''),
                  'price', v.precio_actual,
                  'stockMinimum', COALESCE(v.stock_minimo, 5),
                  'stock', COALESCE(inv.stock_total, 0)
                )
                ORDER BY v.variante_id
              )
              FROM variantes v
              LEFT JOIN (
                SELECT
                  variante_id,
                  SUM(cantidad_disponible)::int AS stock_total
                FROM inventario
                GROUP BY variante_id
              ) inv ON inv.variante_id = v.variante_id
              WHERE v.producto_id = p.producto_id
            ),
            '[]'::json
          ) AS variants,
          COALESCE(
            (
              SELECT COUNT(*)
              FROM variantes v
              WHERE v.producto_id = p.producto_id
            ),
            0
          )::int AS variantes,
          COALESCE(
            (
              SELECT SUM(inv.cantidad_disponible)
              FROM variantes v
              INNER JOIN inventario inv ON inv.variante_id = v.variante_id
              WHERE v.producto_id = p.producto_id
            ),
            0
          )::int AS stock_total,
          COALESCE(
            (
              SELECT MIN(v.precio_actual)
              FROM variantes v
              WHERE v.producto_id = p.producto_id
            ),
            0
          ) AS precio_desde,
          COALESCE(MAX(pc.comments_count), 0)::int AS comentarios,
          ROUND(MAX(pc.average_rating), 1) AS rating_promedio
        FROM productos p
        LEFT JOIN categorias c ON c.categoria_id = p.categoria_id
        LEFT JOIN (
          SELECT
            producto_id,
            COUNT(*)::int AS comments_count,
            AVG(calificacion)::numeric AS average_rating
          FROM producto_comentarios
          GROUP BY producto_id
        ) pc ON pc.producto_id = p.producto_id
        GROUP BY p.producto_id, c.nombre, p.descripcion_larga, p.material, p.cuidado_prenda
        ORDER BY p.fecha_creacion DESC, p.producto_id DESC
      `
    ),
    query(
      `
        SELECT
          almacen_id AS id,
          nombre_almacen AS nombre
        FROM almacenes
        ORDER BY almacen_id ASC
      `
    )
  ]);

  return {
    categories: categoriesResult.rows,
    products: productsResult.rows.map((product) => ({
      ...product,
      precio_desde: Number(product.precio_desde),
      rating_promedio: product.rating_promedio === null ? null : Number(product.rating_promedio)
    })),
    warehouses: warehousesResult.rows
  };
}

async function createCategory({ name, description }) {
  const result = await query(
    `
      INSERT INTO categorias (nombre, descripcion)
      VALUES ($1, $2)
      RETURNING categoria_id AS id, nombre, COALESCE(descripcion, '') AS descripcion
    `,
    [name, description]
  );

  return result.rows[0];
}

async function createProductWithVariants({
  categoryId,
  name,
  description,
  care,
  material,
  imageUrl,
  variants,
  warehouseId
}) {
  const pool = getPool();
  if (!pool) {
    const error = new Error('PostgreSQL no esta disponible para guardar el catalogo.');
    error.status = 503;
    throw error;
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const warehouseResult = warehouseId
      ? await client.query(
          `
            SELECT almacen_id AS id
            FROM almacenes
            WHERE almacen_id = $1
            LIMIT 1
          `,
          [warehouseId]
        )
      : await client.query(
          `
            SELECT almacen_id AS id
            FROM almacenes
            ORDER BY almacen_id ASC
            LIMIT 1
          `
        );

    const activeWarehouse = warehouseResult.rows[0];
    if (!activeWarehouse) {
      const warehouseError = new Error('Necesitas al menos un almacen para registrar inventario.');
      warehouseError.status = 422;
      throw warehouseError;
    }

    const productResult = await client.query(
      `
        INSERT INTO productos (categoria_id, nombre, descripcion_larga, cuidado_prenda, material)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING producto_id AS id
      `,
      [categoryId, name, description, care, material]
    );

    const productId = productResult.rows[0].id;

    if (imageUrl) {
      await client.query(
        `
          INSERT INTO producto_imagenes (producto_id, url_imagen, es_portada)
          VALUES ($1, $2, TRUE)
        `,
        [productId, imageUrl]
      );
    }

    const savedVariants = [];

    for (const variant of variants) {
      const variantResult = await client.query(
        `
          INSERT INTO variantes (producto_id, sku, talla, color, precio_actual, stock_minimo)
          VALUES ($1, $2, $3, $4, $5, $6)
          RETURNING variante_id AS id, sku, talla, color, precio_actual AS precio, stock_minimo AS "stockMinimo"
        `,
        [
          productId,
          variant.sku,
          variant.size,
          variant.color,
          variant.price,
          variant.stockMinimum
        ]
      );

      const createdVariant = variantResult.rows[0];

      await client.query(
        `
          INSERT INTO inventario (variante_id, almacen_id, cantidad_disponible)
          VALUES ($1, $2, $3)
        `,
        [createdVariant.id, activeWarehouse.id, variant.stock]
      );

      await client.query(
        `
          INSERT INTO movimientos_inventario (variante_id, tipo_movimiento, cantidad)
          VALUES ($1, 'entrada', $2)
        `,
        [createdVariant.id, variant.stock]
      );

      savedVariants.push({
        id: createdVariant.id,
        sku: createdVariant.sku,
        size: createdVariant.talla,
        color: createdVariant.color,
        price: Number(createdVariant.precio),
        stock: variant.stock,
        stockMinimum: createdVariant.stockMinimo
      });
    }

    await client.query('COMMIT');

    return {
      productId,
      warehouseId: activeWarehouse.id,
      variants: savedVariants
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function updateProduct({
  productId,
  categoryId,
  name,
  description,
  care,
  material,
  imageUrl
}) {
  const pool = getPool();
  if (!pool) {
    const error = new Error('PostgreSQL no esta disponible para actualizar el catalogo.');
    error.status = 503;
    throw error;
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const productResult = await client.query(
      `
        UPDATE productos
        SET
          categoria_id = $2,
          nombre = $3,
          descripcion_larga = $4,
          cuidado_prenda = $5,
          material = $6
        WHERE producto_id = $1
        RETURNING producto_id AS id
      `,
      [productId, categoryId, name, description, care, material]
    );

    if (!productResult.rows[0]) {
      const error = new Error('Producto no encontrado.');
      error.status = 404;
      throw error;
    }

    if (imageUrl !== undefined) {
      if (!String(imageUrl || '').trim()) {
        await client.query(`DELETE FROM producto_imagenes WHERE producto_id = $1`, [productId]);
      } else {
        const currentImage = await client.query(
          `
            SELECT imagen_id AS id
            FROM producto_imagenes
            WHERE producto_id = $1
            ORDER BY es_portada DESC, imagen_id ASC
            LIMIT 1
          `,
          [productId]
        );

        if (currentImage.rows[0]) {
          await client.query(
            `
              UPDATE producto_imagenes
              SET url_imagen = $2, es_portada = TRUE
              WHERE imagen_id = $1
            `,
            [currentImage.rows[0].id, imageUrl]
          );
        } else {
          await client.query(
            `
              INSERT INTO producto_imagenes (producto_id, url_imagen, es_portada)
              VALUES ($1, $2, TRUE)
            `,
            [productId, imageUrl]
          );
        }
      }
    }

    await client.query('COMMIT');
    return { id: productId };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function updateVariant({
  variantId,
  size,
  color,
  price,
  stock,
  stockMinimum
}) {
  const pool = getPool();
  if (!pool) {
    const error = new Error('PostgreSQL no esta disponible para actualizar variantes.');
    error.status = 503;
    throw error;
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const variantResult = await client.query(
      `
        SELECT variante_id AS id, producto_id AS "productId"
        FROM variantes
        WHERE variante_id = $1
        LIMIT 1
      `,
      [variantId]
    );

    const variant = variantResult.rows[0];
    if (!variant) {
      const error = new Error('Variante no encontrada.');
      error.status = 404;
      throw error;
    }

    await client.query(
      `
        UPDATE variantes
        SET
          talla = $2,
          color = $3,
          precio_actual = $4,
          stock_minimo = $5
        WHERE variante_id = $1
      `,
      [variantId, size, color, price, stockMinimum]
    );

    const inventoryResult = await client.query(
      `
        SELECT inventario_id AS id, almacen_id, cantidad_disponible
        FROM inventario
        WHERE variante_id = $1
        ORDER BY inventario_id ASC
      `,
      [variantId]
    );

    const currentStock = inventoryResult.rows.reduce((total, item) => total + Number(item.cantidad_disponible || 0), 0);

    if (inventoryResult.rows.length) {
      const [firstInventory, ...rest] = inventoryResult.rows;
      await client.query(
        `
          UPDATE inventario
          SET cantidad_disponible = $2
          WHERE inventario_id = $1
        `,
        [firstInventory.id, stock]
      );

      for (const inventory of rest) {
        await client.query(
          `
            UPDATE inventario
            SET cantidad_disponible = 0
            WHERE inventario_id = $1
          `,
          [inventory.id]
        );
      }
    } else {
      const warehouseResult = await client.query(
        `
          SELECT almacen_id AS id
          FROM almacenes
          ORDER BY almacen_id ASC
          LIMIT 1
        `
      );

      const warehouse = warehouseResult.rows[0];
      if (!warehouse) {
        const error = new Error('No hay almacenes disponibles para registrar inventario.');
        error.status = 422;
        throw error;
      }

      await client.query(
        `
          INSERT INTO inventario (variante_id, almacen_id, cantidad_disponible)
          VALUES ($1, $2, $3)
        `,
        [variantId, warehouse.id, stock]
      );
    }

    const stockDelta = Number(stock) - currentStock;
    if (stockDelta !== 0) {
      await client.query(
        `
          INSERT INTO movimientos_inventario (variante_id, tipo_movimiento, cantidad)
          VALUES ($1, 'ajuste', $2)
        `,
        [variantId, stockDelta]
      );
    }

    await client.query('COMMIT');

    return {
      id: variantId,
      productId: variant.productId,
      size,
      color,
      price: Number(price),
      stock: Number(stock),
      stockMinimum: Number(stockMinimum)
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function deleteVariant(variantId) {
  const pool = getPool();
  if (!pool) {
    const error = new Error('PostgreSQL no esta disponible para eliminar variantes.');
    error.status = 503;
    throw error;
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const variantResult = await client.query(
      `
        SELECT variante_id AS id, producto_id AS "productId", sku
        FROM variantes
        WHERE variante_id = $1
        LIMIT 1
      `,
      [variantId]
    );

    const variant = variantResult.rows[0];
    if (!variant) {
      const error = new Error('Variante no encontrada.');
      error.status = 404;
      throw error;
    }

    const variantCountResult = await client.query(
      `
        SELECT COUNT(*)::int AS total
        FROM variantes
        WHERE producto_id = $1
      `,
      [variant.productId]
    );

    if (Number(variantCountResult.rows[0].total) <= 1) {
      const error = new Error('El producto debe conservar al menos una variante.');
      error.status = 422;
      throw error;
    }

    const orderUsageResult = await client.query(
      `
        SELECT COUNT(*)::int AS total
        FROM pedido_items
        WHERE variante_id = $1
      `,
      [variantId]
    );

    if (Number(orderUsageResult.rows[0].total) > 0) {
      const error = new Error('No puedes borrar una variante que ya forma parte de pedidos.');
      error.status = 409;
      throw error;
    }

    await client.query(`DELETE FROM inventario WHERE variante_id = $1`, [variantId]);
    await client.query(`DELETE FROM movimientos_inventario WHERE variante_id = $1`, [variantId]);
    await client.query(`DELETE FROM variantes WHERE variante_id = $1`, [variantId]);

    await client.query('COMMIT');

    return {
      id: variant.id,
      productId: variant.productId,
      sku: variant.sku
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function listAdminComments() {
  const result = await query(
    `
      SELECT
        pc.comentario_id AS id,
        pc.producto_id AS "productId",
        p.nombre AS "productName",
        pc.usuario_id AS "userId",
        COALESCE(NULLIF(CONCAT_WS(' ', pf.nombre, pf.apellido), ''), u.email) AS author,
        pc.calificacion AS rating,
        pc.comentario AS comment,
        pc.fecha_creacion AS "createdAt"
      FROM producto_comentarios pc
      INNER JOIN productos p ON p.producto_id = pc.producto_id
      INNER JOIN usuarios u ON u.usuario_id = pc.usuario_id
      LEFT JOIN perfiles pf ON pf.usuario_id = u.usuario_id
      ORDER BY pc.fecha_creacion DESC, pc.comentario_id DESC
      LIMIT 60
    `
  );

  return result.rows;
}

async function deleteComment(commentId) {
  const result = await query(
    `
      DELETE FROM producto_comentarios
      WHERE comentario_id = $1
      RETURNING comentario_id AS id, producto_id AS "productId"
    `,
    [commentId]
  );

  return result.rows[0] || null;
}

module.exports = {
  createCategory,
  createProductWithVariants,
  deleteComment,
  deleteVariant,
  getAdminCatalogSnapshot,
  listAdminComments,
  updateProduct,
  updateVariant
};
