const checkoutState = {
  addresses: [],
  appliedCoupon: null,
  discountAmount: 0,
  instantItem: null,
  mode: 'cart',
  paymentMethods: [],
  quoteTotal: 0,
  user: null
};

const checkoutElements = {
  addressFeedback: document.getElementById('checkout-address-feedback'),
  addressSelect: document.getElementById('checkout-address-select'),
  button: document.getElementById('checkout-button'),
  cartList: document.getElementById('checkout-cart-list'),
  copy: document.getElementById('checkout-copy'),
  couponButton: document.getElementById('checkout-coupon-button'),
  couponFeedback: document.getElementById('checkout-coupon-feedback'),
  couponInput: document.getElementById('checkout-coupon-input'),
  feedback: document.getElementById('checkout-feedback'),
  gatewayBox: document.getElementById('checkout-gateway-box'),
  gatewayCard: document.getElementById('checkout-gateway-card'),
  gatewayFeedback: document.getElementById('checkout-gateway-feedback'),
  gatewaySelect: document.getElementById('checkout-payment-gateway-select'),
  paymentCard: document.getElementById('checkout-payment-card'),
  paymentFeedback: document.getElementById('checkout-payment-feedback'),
  paymentSelect: document.getElementById('checkout-payment-method-select'),
  summary: document.getElementById('checkout-summary')
};

function formatCurrency(amount) {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    maximumFractionDigits: 0
  }).format(amount);
}

async function fetchJson(url, options) {
  const response = await fetch(url, options);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || data.message || 'No se pudo completar la solicitud.');
  }

  return data;
}

function getCartItems() {
  if (checkoutState.mode === 'instant' && checkoutState.instantItem) {
    return [checkoutState.instantItem];
  }

  return window.vicioCart ? window.vicioCart.getItems() : [];
}

function getCartSubtotal() {
  return getCartItems().reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 0), 0);
}

function getSelectedPaymentMethod() {
  return (
    checkoutState.paymentMethods.find((method) => String(method.id) === String(checkoutElements.paymentSelect?.value || '')) || null
  );
}

function getSelectedGateway() {
  const paymentMethod = getSelectedPaymentMethod();
  if (!paymentMethod) {
    return null;
  }

  return (
    (paymentMethod.gateways || []).find((gateway) => gateway.code === String(checkoutElements.gatewaySelect?.value || '')) || null
  );
}

function updateCouponFeedback(message, isError = false) {
  if (!checkoutElements.couponFeedback) return;
  checkoutElements.couponFeedback.textContent = message;
  checkoutElements.couponFeedback.className = `auth-feedback ${isError ? 'auth-feedback-error' : 'auth-feedback-success'}`;
}

function setCheckoutFeedback(message, isError = false) {
  if (!checkoutElements.feedback) return;
  checkoutElements.feedback.innerHTML = message;
  checkoutElements.feedback.className = `auth-feedback ${isError ? 'auth-feedback-error' : 'auth-feedback-success'}`;
}

function setOrderButtonState() {
  const hasItems = getCartItems().length > 0;
  const hasAddresses = checkoutState.addresses.length > 0 && Boolean(checkoutElements.addressSelect?.value);
  const selectedMethod = getSelectedPaymentMethod();
  const requiresGateway = Boolean(selectedMethod && !selectedMethod.supportsDirectOrder && (selectedMethod.gateways || []).length);
  const hasPaymentMethod = Boolean(selectedMethod && selectedMethod.isEnabledForCheckout);
  const hasGateway = !requiresGateway || Boolean(getSelectedGateway());

  checkoutElements.button.disabled = !hasItems || !hasAddresses || !hasPaymentMethod || !hasGateway;
}

function updateOrderButtonLabel() {
  const gateway = getSelectedGateway();
  checkoutElements.button.textContent = gateway ? `Continuar con ${gateway.name}` : 'Confirmar pedido';
}

function renderAddressOptions() {
  if (!checkoutElements.addressSelect) return;

  if (!checkoutState.addresses.length) {
    checkoutElements.addressSelect.innerHTML = '<option value="">Primero guarda una direccion en Mi cuenta</option>';
    if (checkoutElements.addressFeedback) {
      checkoutElements.addressFeedback.textContent = 'Necesitas una direccion guardada antes de confirmar la compra.';
    }
    setOrderButtonState();
    return;
  }

  checkoutElements.addressSelect.innerHTML = checkoutState.addresses
    .map(
      (address) =>
        `<option value="${address.id}">${address.streetLine} · ${address.city}, ${address.postalCode}</option>`
    )
    .join('');

  if (checkoutElements.addressFeedback) {
    checkoutElements.addressFeedback.textContent = '';
  }

  setOrderButtonState();
}

function renderPaymentMethods() {
  if (!checkoutElements.paymentSelect || !checkoutElements.paymentCard) return;

  if (!checkoutState.paymentMethods.length) {
    checkoutElements.paymentSelect.innerHTML = '<option value="">No hay metodos de pago disponibles</option>';
    checkoutElements.paymentCard.innerHTML = `
      <div class="checkout-payment-copy">
        <strong>Sin metodos configurados</strong>
        <p>Activa al menos un metodo de pago para continuar con la compra.</p>
      </div>
    `;
    if (checkoutElements.paymentFeedback) {
      checkoutElements.paymentFeedback.textContent = 'No hay metodos de pago disponibles por ahora.';
    }
    renderGatewayOptions();
    setOrderButtonState();
    updateOrderButtonLabel();
    return;
  }

  checkoutElements.paymentSelect.innerHTML = checkoutState.paymentMethods
    .map((method) => {
      const suffix = method.isEnabledForCheckout ? '' : ' · No disponible';
      const disabled = method.isEnabledForCheckout ? '' : ' disabled';
      return `<option value="${method.id}"${disabled}>${method.name}${suffix}</option>`;
    })
    .join('');

  const currentValue = String(checkoutElements.paymentSelect.value || '');
  const currentMethod = checkoutState.paymentMethods.find((method) => String(method.id) === currentValue);
  const fallbackMethod = checkoutState.paymentMethods.find((method) => method.isEnabledForCheckout) || null;

  if (!currentMethod?.isEnabledForCheckout && fallbackMethod) {
    checkoutElements.paymentSelect.value = String(fallbackMethod.id);
  }

  if (checkoutElements.paymentFeedback) {
    checkoutElements.paymentFeedback.textContent = '';
  }

  renderPaymentDetails();
  renderGatewayOptions();
  setOrderButtonState();
  updateOrderButtonLabel();
}

function renderPaymentDetails() {
  if (!checkoutElements.paymentCard) return;

  const selectedMethod = getSelectedPaymentMethod();

  if (!selectedMethod) {
    checkoutElements.paymentCard.innerHTML = '';
    return;
  }

  const extraNote = selectedMethod.supportsDirectOrder
    ? 'Formato sugerido: transferencia SPEI con referencia del pedido.'
    : (selectedMethod.gateways || []).length > 1
      ? 'Puedes elegir la pasarela que mejor te funcione para Mexico o compras internacionales.'
      : 'Al continuar te llevaremos al proveedor externo para autorizar el pago de forma segura.';

  checkoutElements.paymentCard.innerHTML = `
    <div class="checkout-payment-copy">
      <span class="checkout-payment-pill">${selectedMethod.name}</span>
      <strong>${selectedMethod.summary}</strong>
      <p>${selectedMethod.instructions}</p>
      <small>${extraNote}</small>
    </div>
  `;
}

function renderGatewayOptions() {
  if (!checkoutElements.gatewayBox || !checkoutElements.gatewaySelect || !checkoutElements.gatewayCard) {
    return;
  }

  const selectedMethod = getSelectedPaymentMethod();
  const gateways = selectedMethod?.gateways || [];

  if (!selectedMethod || !gateways.length) {
    checkoutElements.gatewayBox.hidden = true;
    checkoutElements.gatewaySelect.innerHTML = '';
    checkoutElements.gatewayCard.innerHTML = '';
    if (checkoutElements.gatewayFeedback) {
      checkoutElements.gatewayFeedback.textContent = '';
    }
    updateOrderButtonLabel();
    setOrderButtonState();
    return;
  }

  checkoutElements.gatewayBox.hidden = false;
  checkoutElements.gatewaySelect.innerHTML = gateways
    .map((gateway) => `<option value="${gateway.code}">${gateway.name}</option>`)
    .join('');

  const currentGateway = gateways.find((gateway) => gateway.code === checkoutElements.gatewaySelect.value) || null;
  const defaultGateway = gateways.find((gateway) => gateway.code === 'mercado_pago') || gateways[0];

  if (!currentGateway && defaultGateway) {
    checkoutElements.gatewaySelect.value = defaultGateway.code;
  }

  if (checkoutElements.gatewayFeedback) {
    checkoutElements.gatewayFeedback.textContent =
      gateways.length > 1
        ? 'Elige la pasarela para completar tu pago con el proveedor externo.'
        : '';
  }

  renderGatewayDetails();
  updateOrderButtonLabel();
  setOrderButtonState();
}

function renderGatewayDetails() {
  if (!checkoutElements.gatewayCard) return;

  const selectedGateway = getSelectedGateway();
  if (!selectedGateway) {
    checkoutElements.gatewayCard.innerHTML = '';
    return;
  }

  const regionCopy = Array.isArray(selectedGateway.regions) && selectedGateway.regions.length
    ? selectedGateway.regions.includes('mx')
      ? 'Recomendado para Mexico.'
      : 'Pensado para compras internacionales.'
    : 'Proveedor externo disponible.';

  checkoutElements.gatewayCard.innerHTML = `
    <div class="checkout-payment-copy">
      <span class="checkout-payment-pill">${selectedGateway.name}</span>
      <strong>${selectedGateway.summary}</strong>
      <p>${selectedGateway.instructions}</p>
      <small>${regionCopy}</small>
    </div>
  `;
}

async function refreshQuote() {
  const items = getCartItems();

  if (!items.length) {
    checkoutState.discountAmount = 0;
    checkoutState.quoteTotal = 0;
    checkoutState.appliedCoupon = null;
    renderSummary();
    return;
  }

  try {
    const result = await fetchJson('/api/orders/quote', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        couponCode: checkoutElements.couponInput?.value || '',
        addressId: checkoutElements.addressSelect?.value || '',
        paymentMethodId: checkoutElements.paymentSelect?.value || '',
        items: items.map((item) => ({
          productId: item.productId,
          sku: item.sku,
          quantity: item.quantity
        }))
      })
    });

    checkoutState.discountAmount = Number(result.quote.discountAmount || 0);
    checkoutState.quoteTotal = Number(result.quote.total || 0);
    checkoutState.appliedCoupon = result.quote.coupon || null;
    renderSummary();

    if (checkoutElements.couponInput?.value.trim()) {
      updateCouponFeedback(
        checkoutState.appliedCoupon
          ? `Cupon aplicado: ${checkoutState.appliedCoupon.code} (-${checkoutState.appliedCoupon.discountPercentage}%)`
          : 'Sin descuento aplicado.',
        false
      );
    } else {
      updateCouponFeedback('', false);
    }
  } catch (error) {
    checkoutState.discountAmount = 0;
    checkoutState.quoteTotal = getCartSubtotal();
    checkoutState.appliedCoupon = null;
    renderSummary();
    updateCouponFeedback(error.message, true);
  }
}

function renderSummary() {
  const items = getCartItems();
  const subtotal = getCartSubtotal();
  const pieces = items.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
  const total = checkoutState.quoteTotal || subtotal;
  const selectedMethod = getSelectedPaymentMethod();
  const selectedGateway = getSelectedGateway();

  checkoutElements.summary.innerHTML = `
    <div class="checkout-row"><span>Piezas</span><strong>${pieces}</strong></div>
    <div class="checkout-row"><span>Lineas del carrito</span><strong>${items.length}</strong></div>
    <div class="checkout-row"><span>Subtotal</span><strong>${formatCurrency(subtotal)}</strong></div>
    <div class="checkout-row"><span>Descuento</span><strong>${checkoutState.discountAmount ? `-${formatCurrency(checkoutState.discountAmount)}` : formatCurrency(0)}</strong></div>
    <div class="checkout-row"><span>Envio</span><strong>Gratis</strong></div>
    <div class="checkout-row"><span>Total</span><strong>${formatCurrency(total)}</strong></div>
    ${
      selectedMethod
        ? `<div class="checkout-row"><span>Pago</span><strong>${selectedMethod.name}</strong></div>`
        : ''
    }
    ${
      selectedGateway
        ? `<div class="checkout-row"><span>Proveedor</span><strong>${selectedGateway.name}</strong></div>`
        : ''
    }
    ${
      checkoutState.appliedCoupon
        ? `<div class="checkout-row"><span>Cupon activo</span><strong>${checkoutState.appliedCoupon.code}</strong></div>`
        : ''
    }
  `;
}

function cartItemMarkup(item) {
  return `
    <article class="checkout-cart-item">
      <div class="checkout-cart-media">
        ${item.image ? `<img src="${item.image}" alt="${item.product}" />` : '<div class="checkout-cart-placeholder">Sin imagen</div>'}
      </div>
      <div class="checkout-cart-copy">
        <div class="checkout-cart-head">
          <div>
            <h3>${item.product}</h3>
            <p>${item.category || 'Pieza del catalogo'} · ${item.sku}</p>
          </div>
          <strong>${formatCurrency(Number(item.price || 0) * Number(item.quantity || 0))}</strong>
        </div>
        <div class="order-meta">
          <span>${item.size} / ${item.color}</span>
          <span>${formatCurrency(item.price)} c/u</span>
        </div>
        <div class="checkout-cart-controls">
          ${
            checkoutState.mode === 'cart'
              ? `
                <button class="quantity-button" type="button" data-action="decrease" data-product-id="${item.productId}" data-sku="${item.sku}">-</button>
                <span class="quantity-value">${item.quantity}</span>
                <button class="quantity-button" type="button" data-action="increase" data-product-id="${item.productId}" data-sku="${item.sku}">+</button>
                <button class="remove-button" type="button" data-action="remove" data-product-id="${item.productId}" data-sku="${item.sku}">Quitar</button>
              `
              : `
                <span class="quantity-value">Cantidad: ${item.quantity}</span>
                <a class="account-link" href="/">Volver al catalogo</a>
              `
          }
        </div>
      </div>
    </article>
  `;
}

function renderCart() {
  const items = getCartItems();

  if (!items.length) {
    renderSummary();
    checkoutElements.cartList.innerHTML = `
      <article class="catalog-empty">
        <h3>Tu carrito esta vacio</h3>
        <p>Explora el catalogo, agrega piezas y vuelve aqui para confirmar tu compra.</p>
      </article>
    `;
    setOrderButtonState();
    updateOrderButtonLabel();
    return;
  }

  checkoutElements.cartList.innerHTML = items.map(cartItemMarkup).join('');
  renderSummary();
  setOrderButtonState();
  updateOrderButtonLabel();
}

async function resolveInstantCheckout() {
  const params = new URLSearchParams(window.location.search);
  const productId = params.get('product');
  const sku = params.get('sku');

  if (!productId || !sku) {
    checkoutState.mode = 'cart';
    return;
  }

  const storefront = await fetchJson('/api/storefront');
  const product = storefront.products.find((item) => String(item.productId) === String(productId));

  if (!product) {
    throw new Error('No se encontro el producto seleccionado.');
  }

  const variant = product.variants.find((item) => item.sku === sku) || product.variants[0];
  if (!variant) {
    throw new Error('No se encontro una variante disponible.');
  }

  checkoutState.mode = 'instant';
  checkoutState.instantItem = {
    productId: product.productId,
    sku: variant.sku,
    product: product.name,
    image: product.image,
    category: product.category,
    size: variant.size,
    color: variant.color,
    price: Number(variant.price),
    quantity: 1
  };
}

function syncCartQuantity(productId, sku, action) {
  if (!window.vicioCart) return;

  const currentItem = window.vicioCart
    .getItems()
    .find((item) => String(item.productId) === String(productId) && String(item.sku) === String(sku));

  if (!currentItem) {
    return;
  }

  if (action === 'remove') {
    window.vicioCart.removeItem(productId, sku);
    renderCart();
    refreshQuote();
    return;
  }

  const nextQuantity =
    action === 'increase'
      ? Number(currentItem.quantity || 0) + 1
      : Math.max(1, Number(currentItem.quantity || 0) - 1);

  window.vicioCart.setQuantity(productId, sku, nextQuantity);
  renderCart();
  refreshQuote();
}

function handleExternalStatusReturn() {
  const params = new URLSearchParams(window.location.search);
  const externalStatus = params.get('external_status');
  const reference = params.get('reference');
  const provider = params.get('provider');

  if (!externalStatus) {
    return false;
  }

  const providerNames = {
    mercado_pago: 'Mercado Pago',
    paypal_checkout: 'PayPal',
    stripe: 'Stripe'
  };
  const providerName = providerNames[provider] || 'el proveedor de pago';

  if (externalStatus === 'success') {
    if (window.vicioCart) {
      window.vicioCart.clear();
    }
    setCheckoutFeedback(
      `Pago autorizado con ${providerName}. Referencia: ${reference || 'pendiente'}. <a href="/account.html">Ver mi cuenta</a>`,
      false
    );
    return true;
  }

  if (externalStatus === 'pending') {
    setCheckoutFeedback(
      `Tu pago con ${providerName} quedo en revision. Referencia: ${reference || 'pendiente'}. <a href="/account.html">Ver mi cuenta</a>`,
      false
    );
    return false;
  }

  setCheckoutFeedback(
    `El pago con ${providerName} no se completo. Puedes intentarlo de nuevo o cambiar de metodo.`,
    true
  );
  return false;
}

if (checkoutElements.cartList) {
  checkoutElements.cartList.addEventListener('click', (event) => {
    const control = event.target.closest('[data-action]');
    if (!control || checkoutState.mode !== 'cart') {
      return;
    }

    syncCartQuantity(control.dataset.productId, control.dataset.sku, control.dataset.action);
  });
}

if (checkoutElements.couponButton) {
  checkoutElements.couponButton.addEventListener('click', async () => {
    await refreshQuote();
  });
}

async function submitLocalOrder(items) {
  const result = await fetchJson('/api/orders', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      items: items.map((item) => ({
        productId: item.productId,
        sku: item.sku,
        quantity: item.quantity
      })),
      addressId: checkoutElements.addressSelect?.value || '',
      paymentMethodId: checkoutElements.paymentSelect?.value || '',
      couponCode: checkoutElements.couponInput?.value || ''
    })
  });

  if (checkoutState.mode === 'cart' && window.vicioCart) {
    window.vicioCart.clear();
  }

  checkoutState.discountAmount = 0;
  checkoutState.quoteTotal = 0;
  checkoutState.appliedCoupon = null;
  if (checkoutElements.couponInput) {
    checkoutElements.couponInput.value = '';
  }
  updateCouponFeedback('', false);
  setCheckoutFeedback(
    `${result.message} Referencia: ${result.order.reference}. Pago: ${result.order.paymentMethod?.name || 'Pendiente'}. <a href="/account.html">Ver mi cuenta</a>`,
    false
  );
  renderCart();
}

async function submitExternalOrder(items, gateway) {
  const result = await fetchJson('/api/orders/external-checkout', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      items: items.map((item) => ({
        productId: item.productId,
        sku: item.sku,
        quantity: item.quantity
      })),
      addressId: checkoutElements.addressSelect?.value || '',
      paymentMethodId: checkoutElements.paymentSelect?.value || '',
      gatewayCode: gateway.code,
      couponCode: checkoutElements.couponInput?.value || ''
    })
  });

  if (!result.checkout?.redirectUrl) {
    throw new Error(`No se recibio una URL valida para continuar con ${gateway.name}.`);
  }

  setCheckoutFeedback(`Redirigiendo tu pedido ${result.order.reference} hacia ${gateway.name}...`, false);
  window.location.href = result.checkout.redirectUrl;
}

async function submitOrder() {
  const items = getCartItems();
  if (!items.length) {
    return;
  }

  const selectedMethod = getSelectedPaymentMethod();
  const selectedGateway = getSelectedGateway();

  checkoutElements.button.disabled = true;

  try {
    if (selectedMethod && !selectedMethod.supportsDirectOrder && selectedGateway) {
      await submitExternalOrder(items, selectedGateway);
      return;
    }

    await submitLocalOrder(items);
  } catch (error) {
    setCheckoutFeedback(error.message, true);
  } finally {
    setOrderButtonState();
    updateOrderButtonLabel();
  }
}

async function loadCheckout() {
  try {
    const session = await fetchJson('/api/auth/me');
    if (!session.authenticated) {
      const redirect = encodeURIComponent(window.location.pathname + window.location.search);
      window.location.href = `/login.html?redirect=${redirect}`;
      return;
    }

    checkoutState.user = session.user;
    await resolveInstantCheckout();
    const [addressesResponse, paymentMethodsResponse] = await Promise.all([
      fetchJson('/api/addresses'),
      fetchJson('/api/orders/payment-methods')
    ]);
    checkoutState.addresses = addressesResponse.addresses || [];
    checkoutState.paymentMethods = paymentMethodsResponse.paymentMethods || [];

    checkoutElements.copy.textContent =
      checkoutState.mode === 'instant'
        ? `Compra inmediata para ${session.user.nombre || session.user.email}.`
        : `Estas comprando como ${session.user.nombre || session.user.email}. Ajusta cantidades antes de confirmar.`;

    renderAddressOptions();
    renderPaymentMethods();
    renderCart();
    const cartWasCleared = handleExternalStatusReturn();
    if (cartWasCleared) {
      renderCart();
    }
    await refreshQuote();

    checkoutElements.button.addEventListener('click', submitOrder);
  } catch (error) {
    checkoutElements.copy.textContent = error.message;
    checkoutElements.button.disabled = true;
  }
}

if (checkoutElements.addressSelect) {
  checkoutElements.addressSelect.addEventListener('change', async () => {
    setOrderButtonState();
    await refreshQuote();
  });
}

if (checkoutElements.paymentSelect) {
  checkoutElements.paymentSelect.addEventListener('change', async () => {
    renderPaymentDetails();
    renderGatewayOptions();
    renderSummary();
    setOrderButtonState();
    updateOrderButtonLabel();
    await refreshQuote();
  });
}

if (checkoutElements.gatewaySelect) {
  checkoutElements.gatewaySelect.addEventListener('change', () => {
    renderGatewayDetails();
    renderSummary();
    setOrderButtonState();
    updateOrderButtonLabel();
  });
}

loadCheckout();
