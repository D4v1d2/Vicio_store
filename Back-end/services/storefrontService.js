const { storefront: fallbackStorefront } = require('../data/storefront');
const { isDatabaseConfigured, query } = require('../db/client');
const { ensureCommentsTable } = require('../repositories/productCommentsRepository');

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1200&q=80';

const DEFAULT_COLLECTION_LIMIT = 4;

function enrichProduct(row = {}) {
  const images = Array.isArray(row.images) ? row.images.filter(Boolean) : [];
  const image = row.image || images[0] || FALLBACK_IMAGE;
  const variants = Array.isArray(row.variants) ? row.variants : [];
  const totalStock = Number(row.total_stock || row.totalStock || 0);
  const commentsCount = Number(row.commentsCount || 0);
  const averageRating = row.averageRating === null || row.averageRating === undefined ? null : Number(row.averageRating);
  const unitsSold = Number(row.unitsSold || 0);

  return {
    ...row,
    image,
    images: images.length ? images : [image],
    variants,
    total_stock: totalStock,
    priceFrom: Number(row.priceFrom || 0),
    commentsCount,
    averageRating,
    unitsSold,
    badge: totalStock <= 4 ? 'Ultimas piezas' : totalStock <= 10 ? 'Stock limitado' : 'Disponible',
    mood:
      row.category === 'Corseteria'
        ? 'Estructura y poder'
        : row.category === 'Nightwear'
          ? 'After dark'
          : 'Sensual statement'
  };
}

function buildCollectionsFromProducts(products = []) {
  const safeProducts = products.map(enrichProduct);
  const bestSellers = [...safeProducts]
    .sort((a, b) => Number(b.unitsSold || 0) - Number(a.unitsSold || 0) || Number(b.commentsCount || 0) - Number(a.commentsCount || 0))
    .slice(0, DEFAULT_COLLECTION_LIMIT);
  const topRated = [...safeProducts]
    .sort((a, b) => (Number(b.averageRating || 0) - Number(a.averageRating || 0)) || Number(b.commentsCount || 0) - Number(a.commentsCount || 0))
    .slice(0, DEFAULT_COLLECTION_LIMIT);

  return {
    bestSellers,
    topRated
  };
}

async function getCategories() {
  const result = await query(
    `
      SELECT
        categoria_id AS id,
        nombre AS name,
        COALESCE(descripcion, '') AS description
      FROM categorias
      ORDER BY categoria_id ASC
    `
  );

  return result.rows;
}

function buildProductsQuery(orderByClause = 'p.fecha_creacion DESC, p.producto_id DESC', limit = null) {
  const baseQuery = `
    SELECT
      p.producto_id AS "productId",
      p.categoria_id AS "categoryId",
      c.nombre AS category,
      p.nombre AS name,
      COALESCE(p.descripcion_larga, '') AS description,
      COALESCE(p.material, '') AS material,
      COALESCE(p.cuidado_prenda, '') AS care,
      p.fecha_creacion AS "createdAt",
      COALESCE(MIN(v.precio_actual), 0) AS "priceFrom",
      COALESCE(
        (
          SELECT pi.url_imagen
          FROM producto_imagenes pi
          WHERE pi.producto_id = p.producto_id
          ORDER BY pi.es_portada DESC, pi.imagen_id ASC
          LIMIT 1
        ),
        $1
      ) AS image,
      COALESCE(
        (
          SELECT JSON_AGG(pi.url_imagen ORDER BY pi.es_portada DESC, pi.imagen_id ASC)
          FROM producto_imagenes pi
          WHERE pi.producto_id = p.producto_id
        ),
        '[]'::json
      ) AS images,
      COALESCE(
        JSON_AGG(
          JSON_BUILD_OBJECT(
            'variantId', v.variante_id,
            'sku', v.sku,
            'size', COALESCE(v.talla, ''),
            'color', COALESCE(v.color, ''),
            'price', v.precio_actual,
            'stock', COALESCE(inv.stock_total, 0),
            'stockMinimum', COALESCE(v.stock_minimo, 5)
          )
          ORDER BY v.variante_id
        ) FILTER (WHERE v.variante_id IS NOT NULL),
        '[]'::json
      ) AS variants,
      COALESCE(SUM(COALESCE(inv.stock_total, 0)), 0)::int AS total_stock,
      COALESCE(MAX(pc.comments_count), 0)::int AS "commentsCount",
      ROUND(MAX(pc.average_rating), 1) AS "averageRating",
      COALESCE(MAX(sales.units_sold), 0)::int AS "unitsSold"
    FROM productos p
    LEFT JOIN categorias c ON c.categoria_id = p.categoria_id
    LEFT JOIN variantes v ON v.producto_id = p.producto_id
    LEFT JOIN (
      SELECT
        variante_id,
        SUM(cantidad_disponible) AS stock_total
      FROM inventario
      GROUP BY variante_id
    ) inv ON inv.variante_id = v.variante_id
    LEFT JOIN (
      SELECT
        producto_id,
        COUNT(*)::int AS comments_count,
        AVG(calificacion)::numeric AS average_rating
      FROM producto_comentarios
      GROUP BY producto_id
    ) pc ON pc.producto_id = p.producto_id
    LEFT JOIN (
      SELECT
        v.producto_id,
        SUM(pi.cantidad)::int AS units_sold
      FROM pedido_items pi
      INNER JOIN variantes v ON v.variante_id = pi.variante_id
      GROUP BY v.producto_id
    ) sales ON sales.producto_id = p.producto_id
    GROUP BY
      p.producto_id,
      p.categoria_id,
      c.nombre,
      p.nombre,
      p.descripcion_larga,
      p.material,
      p.cuidado_prenda,
      p.fecha_creacion
    ORDER BY ${orderByClause}
  `;

  if (!limit) {
    return {
      sql: baseQuery,
      params: [FALLBACK_IMAGE]
    };
  }

  return {
    sql: `${baseQuery} LIMIT $2`,
    params: [FALLBACK_IMAGE, limit]
  };
}

async function getProducts({ orderByClause, limit } = {}) {
  await ensureCommentsTable();

  const { sql, params } = buildProductsQuery(orderByClause, limit);
  const result = await query(sql, params);

  return result.rows.map(enrichProduct);
}

async function getPromotion() {
  const result = await query(
    `
      SELECT
        codigo AS code,
        CONCAT(COALESCE(descuento_porcentaje, 0), '% off en tu siguiente compra') AS title,
        'Aprovecha esta promo activa antes de que termine y sumala a tu siguiente compra.' AS message
      FROM cupones
      WHERE activo = TRUE
        AND (fecha_expiracion IS NULL OR fecha_expiracion > CURRENT_TIMESTAMP)
      ORDER BY fecha_expiracion ASC NULLS LAST, cupon_id ASC
      LIMIT 1
    `
  );

  return result.rows[0] || fallbackStorefront.promotions;
}

async function buildDatabaseStorefront() {
  const [categories, products, promotions, bestSellers, topRated] = await Promise.all([
    getCategories(),
    getProducts(),
    getPromotion(),
    getProducts({
      orderByClause: `"unitsSold" DESC, "commentsCount" DESC, p.fecha_creacion DESC, p.producto_id DESC`,
      limit: DEFAULT_COLLECTION_LIMIT
    }),
    getProducts({
      orderByClause: `"averageRating" DESC NULLS LAST, "commentsCount" DESC, p.fecha_creacion DESC, p.producto_id DESC`,
      limit: DEFAULT_COLLECTION_LIMIT
    })
  ]);

  return {
    ...fallbackStorefront,
    categories: categories.length ? categories : fallbackStorefront.categories,
    products: products.length ? products : fallbackStorefront.products.map(enrichProduct),
    promotions,
    merchandising: {
      bestSellers: bestSellers.length ? bestSellers : buildCollectionsFromProducts(products).bestSellers,
      topRated: topRated.length ? topRated : buildCollectionsFromProducts(products).topRated
    },
    meta: {
      source: 'database'
    }
  };
}

function buildFallbackStorefront() {
  const products = (fallbackStorefront.products || []).map(enrichProduct);
  return {
    ...fallbackStorefront,
    products,
    merchandising: buildCollectionsFromProducts(products),
    meta: {
      source: 'fallback'
    }
  };
}

async function getStorefrontData() {
  if (!isDatabaseConfigured()) {
    return buildFallbackStorefront();
  }

  try {
    return await buildDatabaseStorefront();
  } catch (error) {
    return {
      ...buildFallbackStorefront(),
      meta: {
        source: 'fallback',
        warning: 'Database configured but unavailable. Using fallback catalog.'
      }
    };
  }
}

async function getStorefrontProductDetail(productId) {
  const safeProductId = Number(productId);
  if (!Number.isInteger(safeProductId) || safeProductId <= 0) {
    const error = new Error('Producto invalido.');
    error.status = 422;
    throw error;
  }

  const storefront = await getStorefrontData();
  const products = Array.isArray(storefront.products) ? storefront.products : [];
  const product = products.find((item) => Number(item.productId) === safeProductId);

  if (!product) {
    const error = new Error('Producto no encontrado.');
    error.status = 404;
    throw error;
  }

  const related = products
    .filter((candidate) => Number(candidate.productId) !== safeProductId)
    .sort((a, b) => {
      const sameCategoryA = a.category === product.category ? 1 : 0;
      const sameCategoryB = b.category === product.category ? 1 : 0;
      return (
        sameCategoryB - sameCategoryA ||
        Number(b.averageRating || 0) - Number(a.averageRating || 0) ||
        Number(b.unitsSold || 0) - Number(a.unitsSold || 0)
      );
    })
    .slice(0, 4);

  return {
    product,
    related,
    meta: storefront.meta || null
  };
}

module.exports = {
  getStorefrontData,
  getStorefrontProductDetail
};
