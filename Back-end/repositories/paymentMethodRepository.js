const { isDatabaseConfigured, isDatabaseRequired, query } = require('../db/client');
const { getEnabledPaymentGateways } = require('../services/paymentGatewayService');

const FALLBACK_PAYMENT_METHODS = [
  {
    id: 1,
    code: 'tarjeta',
    name: 'Tarjeta',
    summary: 'Paga al instante con debito o credito.',
    instructions: 'Captura los datos de tu tarjeta para autorizar el cargo de forma inmediata.'
  },
  {
    id: 2,
    code: 'paypal',
    name: 'PayPal',
    summary: 'Usa tu cuenta PayPal para pagar con un click.',
    instructions: 'Seras redirigida a PayPal para iniciar sesion, autorizar el pago y volver a la tienda.'
  },
  {
    id: 3,
    code: 'transferencia',
    name: 'Transferencia',
    summary: 'Recibe una referencia bancaria para completar el pedido.',
    instructions: 'Te mostraremos los datos de transferencia al confirmar. Tu pedido quedara pendiente hasta validar el deposito.'
  }
];

function enrichPaymentMethod(method = {}) {
  const normalizedName = String(method.name || '').trim();
  const code = normalizedName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  const fallback = FALLBACK_PAYMENT_METHODS.find((item) => item.code === code);

  return {
    id: Number(method.id),
    code,
    name: normalizedName,
    summary: fallback?.summary || 'Metodo disponible para completar tu pedido.',
    instructions: fallback?.instructions || 'Sigue las instrucciones mostradas al confirmar tu compra.'
  };
}

function hydratePaymentMethod(method = {}, enabledGateways = []) {
  const gateways = enabledGateways
    .filter((gateway) => Array.isArray(gateway.methodCodes) && gateway.methodCodes.includes(method.code))
    .map((gateway) => ({
      code: gateway.code,
      name: gateway.name,
      regions: gateway.regions || [],
      summary: gateway.summary,
      instructions: gateway.instructions
    }));

  const supportsDirectOrder = method.code === 'transferencia';

  return {
    ...method,
    gateways,
    supportsDirectOrder,
    isEnabledForCheckout: supportsDirectOrder || gateways.length > 0
  };
}

async function listDatabasePaymentMethods() {
  const result = await query(
    `
      SELECT
        metodo_id AS id,
        nombre_metodo AS name
      FROM metodos_pago
      ORDER BY metodo_id ASC
    `
  );

  return result.rows.map(enrichPaymentMethod);
}

async function findDatabasePaymentMethodById(paymentMethodId) {
  const result = await query(
    `
      SELECT
        metodo_id AS id,
        nombre_metodo AS name
      FROM metodos_pago
      WHERE metodo_id = $1
      LIMIT 1
    `,
    [paymentMethodId]
  );

  return result.rows[0] ? enrichPaymentMethod(result.rows[0]) : null;
}

async function listPaymentMethods() {
  const enabledGateways = getEnabledPaymentGateways();

  if (isDatabaseConfigured()) {
    const methods = await listDatabasePaymentMethods();
    return methods.map((method) => hydratePaymentMethod(method, enabledGateways));
  }

  if (isDatabaseRequired()) {
    const error = new Error('PostgreSQL es obligatorio para consultar metodos de pago, pero no esta configurado.');
    error.status = 503;
    throw error;
  }

  return FALLBACK_PAYMENT_METHODS.map((method) => hydratePaymentMethod(method, enabledGateways));
}

async function findPaymentMethodById(paymentMethodId) {
  const normalizedId = Number(paymentMethodId);
  const enabledGateways = getEnabledPaymentGateways();
  if (!normalizedId) {
    return null;
  }

  if (isDatabaseConfigured()) {
    const method = await findDatabasePaymentMethodById(normalizedId);
    return method ? hydratePaymentMethod(method, enabledGateways) : null;
  }

  if (isDatabaseRequired()) {
    const error = new Error('PostgreSQL es obligatorio para consultar metodos de pago, pero no esta configurado.');
    error.status = 503;
    throw error;
  }

  const method = FALLBACK_PAYMENT_METHODS.find((item) => item.id === normalizedId) || null;
  return method ? hydratePaymentMethod(method, enabledGateways) : null;
}

module.exports = {
  listPaymentMethods,
  findPaymentMethodById
};
