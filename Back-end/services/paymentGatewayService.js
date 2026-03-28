const { getEnv } = require('../config/env');

function getPayPalBaseUrl() {
  return String(getEnv('PAYPAL_ENV', 'sandbox')).toLowerCase() === 'live'
    ? 'https://api-m.paypal.com'
    : 'https://api-m.sandbox.paypal.com';
}

function getEnabledPaymentGateways() {
  const gateways = [];

  if (String(getEnv('MERCADOPAGO_ACCESS_TOKEN', '')).trim()) {
    gateways.push({
      code: 'mercado_pago',
      name: 'Mercado Pago',
      regions: ['mx'],
      methodCodes: ['tarjeta'],
      summary: 'Ideal para Mexico con tarjetas, transferencias y metodos locales.',
      instructions: 'Te redirigiremos a Mercado Pago Checkout Pro para completar el pago de forma segura.'
    });
  }

  if (String(getEnv('STRIPE_SECRET_KEY', '')).trim()) {
    gateways.push({
      code: 'stripe',
      name: 'Stripe',
      regions: ['international'],
      methodCodes: ['tarjeta'],
      summary: 'Tarjetas internacionales y wallets sobre un checkout hospedado.',
      instructions: 'Abriremos un Checkout Session de Stripe para completar el pago con tarjeta.'
    });
  }

  if (String(getEnv('PAYPAL_CLIENT_ID', '')).trim() && String(getEnv('PAYPAL_CLIENT_SECRET', '')).trim()) {
    gateways.push({
      code: 'paypal_checkout',
      name: 'PayPal',
      regions: ['international'],
      methodCodes: ['paypal'],
      summary: 'Pago internacional con cuenta PayPal y metodos asociados.',
      instructions: 'Seras redirigida a PayPal para aprobar el pedido y regresar a la tienda.'
    });
  }

  return gateways;
}

function findPaymentGatewayByCode(code) {
  return getEnabledPaymentGateways().find((gateway) => gateway.code === code) || null;
}

function buildReturnUrls(origin, order, gateway) {
  const baseReturn = `${origin}/checkout.html`;
  const reference = encodeURIComponent(order.reference);
  const provider = encodeURIComponent(gateway.code);

  return {
    successUrl: `${baseReturn}?external_status=success&reference=${reference}&provider=${provider}`,
    cancelUrl: `${baseReturn}?external_status=cancel&reference=${reference}&provider=${provider}`,
    pendingUrl: `${baseReturn}?external_status=pending&reference=${reference}&provider=${provider}`
  };
}

function buildMercadoPagoItems(order) {
  return (order.items || []).map((item) => ({
    title: item.product,
    description: `${item.size || ''} ${item.color || ''}`.trim(),
    quantity: Number(item.quantity || 1),
    currency_id: 'MXN',
    unit_price: Number(item.unitPrice || 0)
  }));
}

async function createMercadoPagoCheckout({ order, origin, buyer }) {
  const accessToken = String(getEnv('MERCADOPAGO_ACCESS_TOKEN', '')).trim();
  if (!accessToken) {
    throw new Error('Mercado Pago no esta configurado.');
  }

  const returnUrls = buildReturnUrls(origin, order, { code: 'mercado_pago' });
  const response = await fetch('https://api.mercadopago.com/checkout/preferences', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      items: buildMercadoPagoItems(order),
      payer: buyer?.email ? { email: buyer.email } : undefined,
      external_reference: order.reference,
      back_urls: {
        success: returnUrls.successUrl,
        failure: returnUrls.cancelUrl,
        pending: returnUrls.pendingUrl
      },
      auto_return: 'approved'
    })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || data.error || 'No se pudo crear la preferencia de Mercado Pago.');
  }

  return {
    providerCode: 'mercado_pago',
    providerName: 'Mercado Pago',
    externalId: data.id || null,
    redirectUrl: data.sandbox_init_point || data.init_point || null
  };
}

function appendStripeLineItems(formData, order) {
  (order.items || []).forEach((item, index) => {
    formData.append(`line_items[${index}][quantity]`, String(Number(item.quantity || 1)));
    formData.append(`line_items[${index}][price_data][currency]`, 'mxn');
    formData.append(`line_items[${index}][price_data][unit_amount]`, String(Math.round(Number(item.unitPrice || 0) * 100)));
    formData.append(`line_items[${index}][price_data][product_data][name]`, item.product);
    formData.append(`line_items[${index}][price_data][product_data][description]`, `${item.size || ''} ${item.color || ''}`.trim() || item.sku);
  });
}

async function createStripeCheckout({ order, origin, buyer }) {
  const secretKey = String(getEnv('STRIPE_SECRET_KEY', '')).trim();
  if (!secretKey) {
    throw new Error('Stripe no esta configurado.');
  }

  const returnUrls = buildReturnUrls(origin, order, { code: 'stripe' });
  const body = new URLSearchParams();
  body.set('mode', 'payment');
  body.set('success_url', returnUrls.successUrl);
  body.set('cancel_url', returnUrls.cancelUrl);
  body.set('client_reference_id', order.reference);
  body.set('billing_address_collection', 'required');
  body.set('submit_type', 'pay');
  if (buyer?.email) {
    body.set('customer_email', buyer.email);
  }
  appendStripeLineItems(body, order);

  const response = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error?.message || 'No se pudo crear la sesion de Stripe.');
  }

  return {
    providerCode: 'stripe',
    providerName: 'Stripe',
    externalId: data.id || null,
    redirectUrl: data.url || null
  };
}

async function getPayPalAccessToken() {
  const clientId = String(getEnv('PAYPAL_CLIENT_ID', '')).trim();
  const clientSecret = String(getEnv('PAYPAL_CLIENT_SECRET', '')).trim();

  if (!clientId || !clientSecret) {
    throw new Error('PayPal no esta configurado.');
  }

  const auth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const response = await fetch(`${getPayPalBaseUrl()}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: new URLSearchParams({ grant_type: 'client_credentials' })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error_description || data.error || 'No se pudo autenticar PayPal.');
  }

  return data.access_token;
}

async function createPayPalCheckout({ order, origin, buyer }) {
  const accessToken = await getPayPalAccessToken();
  const returnUrls = buildReturnUrls(origin, order, { code: 'paypal_checkout' });
  const response = await fetch(`${getPayPalBaseUrl()}/v2/checkout/orders`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      'PayPal-Request-Id': `viciostore-${order.reference}-${Date.now()}`
    },
    body: JSON.stringify({
      intent: 'CAPTURE',
      payment_source: {
        paypal: {
          email_address: buyer?.email || undefined,
          experience_context: {
            brand_name: 'Vicio Store',
            user_action: 'PAY_NOW',
            shipping_preference: 'NO_SHIPPING',
            return_url: returnUrls.successUrl,
            cancel_url: returnUrls.cancelUrl
          }
        }
      },
      purchase_units: [
        {
          reference_id: order.reference,
          custom_id: String(order.id),
          description: `Pedido ${order.reference}`,
          amount: {
            currency_code: 'MXN',
            value: Number(order.total || 0).toFixed(2)
          }
        }
      ]
    })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || data.name || 'No se pudo crear la orden de PayPal.');
  }

  const approveLink = (data.links || []).find((link) => link.rel === 'approve')?.href || null;

  return {
    providerCode: 'paypal_checkout',
    providerName: 'PayPal',
    externalId: data.id || null,
    redirectUrl: approveLink
  };
}

async function createExternalPaymentCheckout({ gatewayCode, order, origin, buyer }) {
  if (gatewayCode === 'mercado_pago') {
    return createMercadoPagoCheckout({ order, origin, buyer });
  }

  if (gatewayCode === 'stripe') {
    return createStripeCheckout({ order, origin, buyer });
  }

  if (gatewayCode === 'paypal_checkout') {
    return createPayPalCheckout({ order, origin, buyer });
  }

  throw new Error('La pasarela de pago seleccionada no es valida o no esta configurada.');
}

module.exports = {
  createExternalPaymentCheckout,
  findPaymentGatewayByCode,
  getEnabledPaymentGateways
};
