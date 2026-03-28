const { createOrder, listOrdersByUser, updateOrderStatus } = require('../repositories/orderRepository');
const { findPaymentMethodById, listPaymentMethods: listRepositoryPaymentMethods } = require('../repositories/paymentMethodRepository');
const { ensureBuyerAddress } = require('./addressService');
const { findActiveCouponByCode } = require('../repositories/couponRepository');
const { getStorefrontData } = require('./storefrontService');
const { createExternalPaymentCheckout, findPaymentGatewayByCode } = require('./paymentGatewayService');

async function buildOrderItemPayload(storefront, { productId, sku, quantity }) {
  const product = storefront.products.find((item) => String(item.productId) === String(productId));

  if (!product) {
    const error = new Error('Producto no encontrado.');
    error.status = 404;
    throw error;
  }

  const variant = product.variants.find((item) => item.sku === sku) || product.variants[0];
  if (!variant) {
    const error = new Error('No hay variantes disponibles para este producto.');
    error.status = 422;
    throw error;
  }

  const safeQuantity = Math.max(1, Number(quantity) || 1);
  const total = Number(variant.price) * safeQuantity;

  return {
    productId: product.productId,
    product: product.name,
    sku: variant.sku,
    size: variant.size,
    color: variant.color,
    quantity: safeQuantity,
    unitPrice: Number(variant.price),
    total
  };
}

async function resolvePaymentMethod(paymentMethodId, { required = false } = {}) {
  const paymentMethod = await findPaymentMethodById(paymentMethodId);

  if (!paymentMethod && required) {
    const error = new Error('Selecciona un metodo de pago valido para continuar.');
    error.status = 422;
    throw error;
  }

  return paymentMethod;
}

function resolvePaymentGatewayForMethod(paymentMethod, gatewayCode) {
  const normalizedGatewayCode = String(gatewayCode || '').trim();
  const gateway = paymentMethod?.gateways?.find((item) => item.code === normalizedGatewayCode) || null;

  if (!gateway || !findPaymentGatewayByCode(normalizedGatewayCode)) {
    const error = new Error('Selecciona una pasarela de pago valida para continuar.');
    error.status = 422;
    throw error;
  }

  return gateway;
}

async function buildOrderPayload({
  userId,
  items,
  productId,
  sku,
  quantity,
  addressId,
  paymentMethodId,
  requireAddress = false,
  requirePaymentMethod = false
}) {
  const storefront = await getStorefrontData();
  const rawItems = Array.isArray(items) && items.length ? items : [{ productId, sku, quantity }];
  const normalizedItems = await Promise.all(
    rawItems.map((item) =>
      buildOrderItemPayload(storefront, {
        productId: item.productId,
        sku: item.sku,
        quantity: item.quantity
      })
    )
  );
  const address = userId ? await ensureBuyerAddress(userId, addressId, { required: requireAddress }) : null;
  const paymentMethod = await resolvePaymentMethod(paymentMethodId, { required: requirePaymentMethod });

  if (paymentMethod && requirePaymentMethod && !paymentMethod.isEnabledForCheckout) {
    const error = new Error('El metodo de pago seleccionado todavia no esta activo.');
    error.status = 422;
    throw error;
  }

  return {
    userId,
    addressId: address?.id || null,
    paymentMethodId: paymentMethod?.id || null,
    paymentMethod: paymentMethod
      ? {
          id: paymentMethod.id,
          code: paymentMethod.code,
          name: paymentMethod.name,
          gateways: paymentMethod.gateways || [],
          supportsDirectOrder: Boolean(paymentMethod.supportsDirectOrder),
          isEnabledForCheckout: Boolean(paymentMethod.isEnabledForCheckout)
        }
      : null,
    items: normalizedItems,
    subtotal: normalizedItems.reduce((sum, item) => sum + Number(item.total), 0),
    total: normalizedItems.reduce((sum, item) => sum + Number(item.total), 0)
  };
}

async function applyCouponToPayload(payload, couponCode) {
  const normalizedCode = String(couponCode || '').trim().toUpperCase();
  if (!normalizedCode) {
    return {
      ...payload,
      coupon: null,
      discountAmount: 0,
      total: payload.subtotal
    };
  }

  const coupon = await findActiveCouponByCode(normalizedCode);
  if (!coupon) {
    const error = new Error('El cupon no existe, ya expiro o no esta activo.');
    error.status = 404;
    throw error;
  }

  const discountAmount = Math.round((payload.subtotal * Number(coupon.discountPercentage || 0))) / 100;
  const total = Math.max(0, payload.subtotal - discountAmount);

  return {
    ...payload,
    coupon: {
      id: coupon.id,
      code: coupon.code,
      discountPercentage: Number(coupon.discountPercentage || 0)
    },
    discountAmount,
    total
  };
}

async function buildOrderQuote({ items, productId, sku, quantity, couponCode, paymentMethodId }) {
  const basePayload = await buildOrderPayload({
    userId: null,
    items,
    productId,
    sku,
    quantity,
    paymentMethodId
  });

  return applyCouponToPayload(basePayload, couponCode);
}

async function createBuyerOrder({ userId, items, productId, sku, quantity, couponCode, addressId, paymentMethodId }) {
  const basePayload = await buildOrderPayload({
    userId,
    items,
    productId,
    sku,
    quantity,
    addressId,
    paymentMethodId,
    requireAddress: true,
    requirePaymentMethod: true
  });

  if (basePayload.paymentMethod?.gateways?.length && !basePayload.paymentMethod.supportsDirectOrder) {
    const error = new Error('Este metodo requiere una pasarela externa. Continua con Mercado Pago, Stripe o PayPal.');
    error.status = 422;
    throw error;
  }

  const payload = await applyCouponToPayload(basePayload, couponCode);
  return createOrder(payload);
}

async function createBuyerExternalCheckout({
  userId,
  items,
  productId,
  sku,
  quantity,
  couponCode,
  addressId,
  paymentMethodId,
  gatewayCode,
  origin,
  buyer
}) {
  const basePayload = await buildOrderPayload({
    userId,
    items,
    productId,
    sku,
    quantity,
    addressId,
    paymentMethodId,
    requireAddress: true,
    requirePaymentMethod: true
  });

  const gateway = resolvePaymentGatewayForMethod(basePayload.paymentMethod, gatewayCode);
  const payload = await applyCouponToPayload(basePayload, couponCode);
  const order = await createOrder({
    ...payload,
    status: 'pago_externo_iniciado'
  });

  try {
    const checkout = await createExternalPaymentCheckout({
      gatewayCode: gateway.code,
      order,
      origin,
      buyer: buyer
        ? {
            email: buyer.email,
            name: [buyer.nombre, buyer.apellido].filter(Boolean).join(' ').trim()
          }
        : null
    });

    return {
      order: {
        ...order,
        paymentGateway: {
          code: gateway.code,
          name: gateway.name
        }
      },
      checkout
    };
  } catch (error) {
    await updateOrderStatus(order.id, 'pago_externo_error').catch(() => null);
    throw error;
  }
}

async function getBuyerOrders(userId) {
  return listOrdersByUser(userId);
}

async function listPaymentMethods() {
  return listRepositoryPaymentMethods();
}

module.exports = {
  buildOrderQuote,
  createBuyerOrder,
  createBuyerExternalCheckout,
  getBuyerOrders,
  listPaymentMethods
};
