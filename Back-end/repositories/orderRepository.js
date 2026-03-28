const fs = require('fs/promises');
const path = require('path');
const { isDatabaseConfigured, isDatabaseRequired, query } = require('../db/client');

const STORAGE_DIR = path.join(__dirname, '..', 'storage');
const ORDERS_FILE = path.join(STORAGE_DIR, 'orders.json');

async function ensureOrdersFile() {
  await fs.mkdir(STORAGE_DIR, { recursive: true });

  try {
    await fs.access(ORDERS_FILE);
  } catch {
    await fs.writeFile(ORDERS_FILE, JSON.stringify({ orders: [] }, null, 2));
  }
}

async function readOrdersFile() {
  await ensureOrdersFile();
  const raw = await fs.readFile(ORDERS_FILE, 'utf8');
  const parsed = JSON.parse(raw || '{"orders":[]}');
  return Array.isArray(parsed.orders) ? parsed.orders : [];
}

async function writeOrdersFile(orders) {
  await ensureOrdersFile();
  await fs.writeFile(ORDERS_FILE, JSON.stringify({ orders }, null, 2));
}

async function findVariantRecord(productId, sku) {
  const result = await query(
    `
      SELECT
        v.variante_id AS "variantId",
        v.sku,
        COALESCE(v.talla, '') AS size,
        COALESCE(v.color, '') AS color,
        v.precio_actual AS price,
        p.producto_id AS "productId",
        p.nombre AS product
      FROM variantes v
      INNER JOIN productos p ON p.producto_id = v.producto_id
      WHERE p.producto_id = $1
        AND v.sku = $2
      LIMIT 1
    `,
    [productId, sku]
  );

  return result.rows[0] || null;
}

async function createDatabaseOrder({
  userId,
  addressId,
  paymentMethodId,
  paymentMethod,
  items,
  subtotal,
  total,
  coupon,
  discountAmount,
  status = 'pendiente'
}) {
  const resolvedItems = [];

  for (const item of items) {
    const variant = await findVariantRecord(item.productId, item.sku);
    if (!variant) {
      const error = new Error('No se encontro una variante seleccionada en la base de datos.');
      error.status = 404;
      throw error;
    }

    resolvedItems.push({
      ...item,
      variantId: variant.variantId,
      product: variant.product,
      size: variant.size,
      color: variant.color
    });
  }

  const insertedOrder = await query(
    `
      INSERT INTO pedidos (usuario_id, direccion_id, metodo_pago_id, subtotal, costo_envio, total, estado_pedido)
      VALUES ($1, $2, $3, $4, 0, $5, $6)
      RETURNING pedido_id AS id, fecha_pedido AS "createdAt", estado_pedido AS status
    `,
    [userId, addressId, paymentMethodId, subtotal, total, status]
  );

  const order = insertedOrder.rows[0];

  if (coupon?.id) {
    await query(
      `
        INSERT INTO pedido_promociones (pedido_id, cupon_id)
        VALUES ($1, $2)
        ON CONFLICT (pedido_id, cupon_id) DO NOTHING
      `,
      [order.id, coupon.id]
    );
  }

  for (const item of resolvedItems) {
    await query(
      `
        INSERT INTO pedido_items (pedido_id, variante_id, cantidad, precio_unitario_momento)
        VALUES ($1, $2, $3, $4)
      `,
      [order.id, item.variantId, item.quantity, item.unitPrice]
    );
  }

  return {
    id: order.id,
    reference: `VC-${order.id}`,
    createdAt: order.createdAt,
    status: order.status,
    itemCount: resolvedItems.length,
    subtotal: Number(subtotal),
    discountAmount: Number(discountAmount || 0),
    total: Number(total),
    paymentMethod,
    coupon: coupon
      ? {
          code: coupon.code,
          discountPercentage: Number(coupon.discountPercentage || 0)
        }
      : null,
    items: resolvedItems.map((item) => ({
      productId: item.productId,
      product: item.product,
      sku: item.sku,
      size: item.size,
      color: item.color,
      quantity: item.quantity,
      unitPrice: Number(item.unitPrice),
      total: Number(item.total)
    }))
  };
}

async function listDatabaseOrdersByUser(userId) {
  const result = await query(
    `
      SELECT
        p.pedido_id AS id,
        CONCAT('VC-', p.pedido_id) AS reference,
        p.fecha_pedido AS "createdAt",
        p.estado_pedido AS status,
        COALESCE(mp.nombre_metodo, 'Pendiente') AS "paymentMethod",
        pr.producto_id AS "productId",
        pr.nombre AS product,
        v.sku,
        COALESCE(v.talla, '') AS size,
        COALESCE(v.color, '') AS color,
        pi.cantidad AS quantity,
        (pi.cantidad * pi.precio_unitario_momento)::numeric AS total
      FROM pedidos p
      INNER JOIN pedido_items pi ON pi.pedido_id = p.pedido_id
      INNER JOIN variantes v ON v.variante_id = pi.variante_id
      INNER JOIN productos pr ON pr.producto_id = v.producto_id
      LEFT JOIN metodos_pago mp ON mp.metodo_id = p.metodo_pago_id
      WHERE p.usuario_id = $1
      ORDER BY p.fecha_pedido DESC, p.pedido_id DESC
    `,
    [userId]
  );

  return result.rows.map((row) => ({
    ...row,
    total: Number(row.total)
  }));
}

async function createFallbackOrder({
  userId,
  addressId,
  paymentMethodId,
  paymentMethod,
  items,
  subtotal,
  total,
  coupon,
  discountAmount,
  status = 'pendiente'
}) {
  const orders = await readOrdersFile();
  const nextId = orders.length ? Math.max(...orders.map((order) => Number(order.id))) + 1 : 1;
  const order = {
    id: nextId,
    reference: `VC-${nextId}`,
    userId,
    addressId: addressId || null,
    paymentMethodId: paymentMethodId || null,
    paymentMethod: paymentMethod
      ? {
          id: paymentMethod.id,
          code: paymentMethod.code,
          name: paymentMethod.name
        }
      : null,
    items: items.map((item) => ({
      productId: item.productId,
      product: item.product,
      sku: item.sku,
      size: item.size,
      color: item.color,
      quantity: item.quantity,
      unitPrice: Number(item.unitPrice),
      total: Number(item.total)
    })),
    itemCount: items.length,
    subtotal,
    discountAmount: Number(discountAmount || 0),
    total,
    coupon: coupon
      ? {
          code: coupon.code,
          discountPercentage: Number(coupon.discountPercentage || 0)
        }
      : null,
    status,
    createdAt: new Date().toISOString()
  };

  orders.push(order);
  await writeOrdersFile(orders);
  return order;
}

async function listFallbackOrdersByUser(userId) {
  const orders = await readOrdersFile();
  return orders
    .filter((order) => String(order.userId) === String(userId))
    .flatMap((order) =>
      (order.items || []).map((item) => ({
        id: order.id,
        reference: order.reference,
        createdAt: order.createdAt,
        status: order.status,
        paymentMethod: order.paymentMethod?.name || order.paymentMethod || 'Pendiente',
        productId: item.productId,
        product: item.product,
        sku: item.sku,
        size: item.size,
        color: item.color,
        quantity: item.quantity,
        total: Number(item.total)
      }))
    )
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

async function createOrder(payload) {
  if (isDatabaseConfigured()) {
    return createDatabaseOrder(payload);
  }

  if (isDatabaseRequired()) {
    const error = new Error('PostgreSQL es obligatorio para pedidos, pero no esta configurado.');
    error.status = 503;
    throw error;
  }

  return createFallbackOrder(payload);
}

async function updateDatabaseOrderStatus(orderId, status) {
  await query(
    `
      UPDATE pedidos
      SET estado_pedido = $2
      WHERE pedido_id = $1
    `,
    [orderId, status]
  );
}

async function updateFallbackOrderStatus(orderId, status) {
  const orders = await readOrdersFile();
  const nextOrders = orders.map((order) =>
    String(order.id) === String(orderId)
      ? {
          ...order,
          status
        }
      : order
  );
  await writeOrdersFile(nextOrders);
}

async function updateOrderStatus(orderId, status) {
  if (!orderId || !status) {
    return;
  }

  if (isDatabaseConfigured()) {
    await updateDatabaseOrderStatus(orderId, status);
    return;
  }

  if (isDatabaseRequired()) {
    const error = new Error('PostgreSQL es obligatorio para actualizar pedidos, pero no esta configurado.');
    error.status = 503;
    throw error;
  }

  await updateFallbackOrderStatus(orderId, status);
}

async function listOrdersByUser(userId) {
  if (isDatabaseConfigured()) {
    return listDatabaseOrdersByUser(userId);
  }

  if (isDatabaseRequired()) {
    const error = new Error('PostgreSQL es obligatorio para pedidos, pero no esta configurado.');
    error.status = 503;
    throw error;
  }

  return listFallbackOrdersByUser(userId);
}

module.exports = {
  createOrder,
  listOrdersByUser,
  updateOrderStatus
};
