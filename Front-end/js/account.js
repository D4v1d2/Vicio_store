const accountState = {
  addresses: [],
  favorites: [],
  googleMaps: {
    apiKey: '',
    enabled: false,
    ready: false
  },
  orders: [],
  user: null
};

const accountElements = {
  addressFeedback: document.getElementById('address-feedback'),
  addressForm: document.getElementById('address-form'),
  addressesGrid: document.getElementById('account-addresses-grid'),
  accountAdminLink: document.getElementById('account-admin-link'),
  accountAdminShortcut: document.getElementById('account-admin-shortcut'),
  accountAvatar: document.getElementById('account-avatar'),
  accountCopy: document.getElementById('account-copy'),
  accountName: document.getElementById('account-name'),
  accountQuickMeta: document.getElementById('account-quick-meta'),
  accountRoleBadge: document.getElementById('account-role-badge'),
  accountStatGrid: document.getElementById('account-stat-grid'),
  accountStatusBadge: document.getElementById('account-status-badge'),
  addressCity: document.getElementById('address-city'),
  addressPostalCode: document.getElementById('address-postal-code'),
  addressReferences: document.getElementById('address-references'),
  addressStreetLine: document.getElementById('address-street-line'),
  favoritesGrid: document.getElementById('account-favorites-grid'),
  googleMapsAddressCopy: document.getElementById('google-maps-address-copy'),
  googleMapsAddressFeedback: document.getElementById('google-maps-address-feedback'),
  googleMapsAddressShell: document.getElementById('google-maps-address-shell'),
  ordersList: document.getElementById('orders-list'),
  profileApellido: document.getElementById('profile-apellido'),
  profileEmail: document.getElementById('profile-email'),
  profileFeedback: document.getElementById('profile-feedback'),
  profileFechaNacimiento: document.getElementById('profile-fecha-nacimiento'),
  profileForm: document.getElementById('profile-form'),
  profileNombre: document.getElementById('profile-nombre'),
  profileTelefono: document.getElementById('profile-telefono'),
  summary: document.getElementById('account-summary')
};

function formatCurrency(amount) {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    maximumFractionDigits: 0
  }).format(amount);
}

function parseDisplayDate(value) {
  if (!value) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split('-').map(Number);
    return new Date(year, month - 1, day, 12, 0, 0);
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return parsed;
}

function formatDate(value) {
  if (!value) return 'Pendiente';

  const parsed = parseDisplayDate(value);
  if (!parsed) {
    return 'Pendiente';
  }

  return new Intl.DateTimeFormat('es-MX', {
    dateStyle: 'medium'
  }).format(parsed);
}

function getInitials(user) {
  const fullName = [user.nombre, user.apellido].filter(Boolean).join(' ').trim();
  if (!fullName) {
    return String(user.email || 'VS')
      .slice(0, 2)
      .toUpperCase();
  }

  return fullName
    .split(' ')
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

async function fetchJson(url, options) {
  const response = await fetch(url, options);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || data.message || 'No se pudo completar la solicitud.');
  }

  return data;
}

function toggleFavoriteInState(productId) {
  accountState.favorites = accountState.favorites.filter((item) => String(item.productId) !== String(productId));
  renderFavorites();
}

function setFeedback(element, message, isError = false) {
  element.textContent = message;
  element.classList.toggle('auth-feedback-error', isError);
  element.classList.toggle('auth-feedback-success', !isError);
}

function setGoogleMapsFeedback(message, isError = false) {
  if (!accountElements.googleMapsAddressFeedback) return;
  accountElements.googleMapsAddressFeedback.textContent = message;
  accountElements.googleMapsAddressFeedback.className = `auth-feedback ${isError ? 'auth-feedback-error' : 'auth-feedback-success'}`;
}

function getGoogleAddressComponentText(component, preferShort = false) {
  if (!component) return '';
  return String(
    preferShort ? component.shortText || component.short_name || component.longText || component.long_name || '' : component.longText || component.long_name || component.shortText || component.short_name || ''
  ).trim();
}

function mapGoogleAddressComponents(addressComponents = []) {
  return addressComponents.reduce((accumulator, component) => {
    const types = Array.isArray(component.types) ? component.types : [];
    types.forEach((type) => {
      if (!accumulator[type]) {
        accumulator[type] = component;
      }
    });
    return accumulator;
  }, {});
}

function populateAddressFieldsFromPlace(place) {
  const componentMap = mapGoogleAddressComponents(place.addressComponents || []);
  const streetNumber = getGoogleAddressComponentText(componentMap.street_number);
  const route = getGoogleAddressComponentText(componentMap.route);
  const locality =
    getGoogleAddressComponentText(componentMap.locality) ||
    getGoogleAddressComponentText(componentMap.sublocality_level_1) ||
    getGoogleAddressComponentText(componentMap.administrative_area_level_2);
  const postalCode = getGoogleAddressComponentText(componentMap.postal_code, true);

  const streetLine = [route, streetNumber].filter(Boolean).join(' ').trim() || String(place.formattedAddress || '').split(',')[0]?.trim() || '';

  if (streetLine && accountElements.addressStreetLine) {
    accountElements.addressStreetLine.value = streetLine;
  }

  if (locality && accountElements.addressCity) {
    accountElements.addressCity.value = locality;
  }

  if (postalCode && accountElements.addressPostalCode) {
    accountElements.addressPostalCode.value = postalCode;
  }
}

let googleMapsScriptPromise = null;

function loadGoogleMapsScript(config) {
  if (window.google?.maps?.places) {
    return Promise.resolve();
  }

  if (googleMapsScriptPromise) {
    return googleMapsScriptPromise;
  }

  googleMapsScriptPromise = new Promise((resolve, reject) => {
    const existingScript = document.getElementById('google-maps-script');
    if (existingScript) {
      existingScript.addEventListener('load', () => resolve(), { once: true });
      existingScript.addEventListener('error', () => reject(new Error('No se pudo cargar Google Maps.')), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.id = 'google-maps-script';
    script.async = true;
    script.src =
      `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(config.apiKey)}` +
      `&loading=async&libraries=places,addressValidation&v=${encodeURIComponent(config.version || 'beta')}` +
      `&language=${encodeURIComponent(config.requestedLanguage || 'es')}&region=${encodeURIComponent(config.requestedRegion || 'mx')}`;

    script.addEventListener('load', () => resolve(), { once: true });
    script.addEventListener('error', () => reject(new Error('No se pudo cargar Google Maps.')), { once: true });
    document.head.appendChild(script);
  });

  return googleMapsScriptPromise;
}

async function validateAddressWithGoogleMaps(payload) {
  if (!accountState.googleMaps.ready || !window.google?.maps?.importLibrary) {
    return { ok: true };
  }

  try {
    const { AddressValidation } = await window.google.maps.importLibrary('addressValidation');
    if (!AddressValidation?.fetchAddressValidation) {
      return { ok: true };
    }

    const result = await AddressValidation.fetchAddressValidation({
      address: {
        regionCode: 'MX',
        locality: payload.city,
        postalCode: payload.postalCode,
        addressLines: [payload.streetLine]
      }
    });

    const verdict = result?.verdict || {};
    const addressComplete = verdict.addressComplete !== false;

    if (!addressComplete) {
      return {
        ok: false,
        message: 'Google Maps no pudo confirmar esa direccion. Revisa calle, ciudad y codigo postal antes de guardarla.'
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: true,
      message: 'No pudimos validar la direccion con Google Maps, pero puedes guardarla manualmente.'
    };
  }
}

async function initGoogleMapsAddressAutocomplete() {
  if (!accountElements.googleMapsAddressShell || !accountElements.googleMapsAddressCopy) {
    return;
  }

  try {
    const configResponse = await fetchJson('/api/integrations/google-maps');
    const config = configResponse.googleMaps || {};
    accountState.googleMaps.enabled = Boolean(config.enabled && config.apiKey);
    accountState.googleMaps.apiKey = config.apiKey || '';

    if (!accountState.googleMaps.enabled) {
      accountElements.googleMapsAddressCopy.textContent =
        'Google Maps aun no esta configurado. Puedes seguir guardando direcciones manualmente.';
      return;
    }

    await loadGoogleMapsScript(config);

    const autocompleteElement = document.createElement('gmp-place-autocomplete');
    autocompleteElement.setAttribute('included-region-codes', (config.includedRegionCodes || ['mx']).join(','));
    autocompleteElement.setAttribute('placeholder', 'Busca tu direccion con Google Maps');

    autocompleteElement.addEventListener('gmp-select', async (event) => {
      try {
        const placePrediction = event.placePrediction || event.detail?.placePrediction;
        if (!placePrediction?.toPlace) {
          return;
        }

        const place = placePrediction.toPlace();
        await place.fetchFields({
          fields: ['formattedAddress', 'addressComponents']
        });

        populateAddressFieldsFromPlace(place);
        setGoogleMapsFeedback('Direccion detectada. Revisa los campos antes de guardar.', false);
      } catch (error) {
        setGoogleMapsFeedback(error.message || 'No pudimos obtener los datos de esa direccion.', true);
      }
    });

    autocompleteElement.addEventListener('gmp-requesterror', () => {
      setGoogleMapsFeedback('Google Maps rechazo la busqueda. Revisa la API key o las restricciones del dominio.', true);
    });

    accountElements.googleMapsAddressShell.innerHTML = '';
    accountElements.googleMapsAddressShell.classList.remove('account-button-hidden');
    accountElements.googleMapsAddressShell.classList.add('google-maps-address-shell-visible');
    accountElements.googleMapsAddressShell.appendChild(autocompleteElement);
    accountElements.googleMapsAddressCopy.textContent =
      'Busca tu direccion y completa calle, ciudad y codigo postal con ayuda de Google Maps.';
    accountState.googleMaps.ready = true;
  } catch (error) {
    accountElements.googleMapsAddressCopy.textContent =
      'No pudimos activar Google Maps en este momento. Puedes seguir guardando direcciones manualmente.';
    setGoogleMapsFeedback(error.message, true);
  }
}

function buildStats(orders) {
  const totalSpent = orders.reduce((sum, order) => sum + Number(order.total || 0), 0);
  const totalPieces = orders.reduce((sum, order) => sum + Number(order.quantity || 0), 0);
  const latestOrder = orders[0] || null;

  return [
    { value: `${orders.length}`, label: 'pedidos registrados' },
    { value: `${accountState.addresses.length}`, label: 'direcciones guardadas' },
    { value: `${accountState.favorites.length}`, label: 'favoritos guardados' },
    { value: `${totalPieces}`, label: 'piezas compradas' },
    { value: formatCurrency(totalSpent), label: 'inversion total' },
    { value: latestOrder ? latestOrder.status : 'Sin compras', label: 'estado mas reciente' }
  ];
}

function renderStats(orders) {
  const stats = buildStats(orders);
  accountElements.accountStatGrid.innerHTML = stats
    .map(
      (stat) => `
        <article class="stat-card fade-up">
          <strong>${stat.value}</strong>
          <span>${stat.label}</span>
        </article>
      `
    )
    .join('');
}

function renderSummaryCards(user, orders) {
  const totalSpent = orders.reduce((sum, order) => sum + Number(order.total || 0), 0);
  const latestOrder = orders[0] || null;

  accountElements.summary.innerHTML = `
    <article class="account-summary-card">
      <span>Nombre completo</span>
      <strong>${[user.nombre, user.apellido].filter(Boolean).join(' ') || 'Pendiente'}</strong>
      <p>Este nombre se usa para tu experiencia dentro de la tienda.</p>
    </article>
    <article class="account-summary-card">
      <span>Telefono</span>
      <strong>${user.telefono || 'Pendiente'}</strong>
      <p>Ideal para soporte, entrega y seguimiento de compra.</p>
    </article>
    <article class="account-summary-card">
      <span>Nacimiento</span>
      <strong>${formatDate(user.fechaNacimiento)}</strong>
      <p>Dato opcional para completar tu perfil y futuras campañas.</p>
    </article>
    <article class="account-summary-card">
      <span>Ticket acumulado</span>
      <strong>${formatCurrency(totalSpent)}</strong>
      <p>${latestOrder ? `Ultimo pedido ${latestOrder.reference}` : 'Aun no has hecho tu primera compra.'}</p>
    </article>
    <article class="account-summary-card">
      <span>Favoritos</span>
      <strong>${accountState.favorites.length}</strong>
      <p>${accountState.favorites.length ? 'Tus piezas guardadas siguen listas para volver a verlas.' : 'Aun no has guardado piezas del catalogo.'}</p>
    </article>
    <article class="account-summary-card">
      <span>Direcciones</span>
      <strong>${accountState.addresses.length}</strong>
      <p>${accountState.addresses.length ? 'Ya tienes direcciones listas para checkout.' : 'Agrega una direccion para comprar mas rapido.'}</p>
    </article>
  `;
}

function fillProfileForm(user) {
  accountElements.profileNombre.value = user.nombre || '';
  accountElements.profileApellido.value = user.apellido || '';
  accountElements.profileTelefono.value = user.telefono || '';
  accountElements.profileFechaNacimiento.value = user.fechaNacimiento || '';
  accountElements.profileEmail.value = user.email || '';
}

function renderUser(user) {
  accountState.user = user;

  const displayName = [user.nombre, user.apellido].filter(Boolean).join(' ').trim() || user.email;
  accountElements.accountAvatar.textContent = getInitials(user);
  accountElements.accountName.textContent = displayName;
  accountElements.accountCopy.textContent = `Hola ${user.nombre || user.email}, desde aqui puedes editar tu perfil y revisar tu historial de compras.`;
  accountElements.accountRoleBadge.textContent = user.isAdmin ? 'Admin' : 'Cliente';
  accountElements.accountStatusBadge.textContent = user.isAdmin ? 'Acceso avanzado' : 'Cuenta compradora';
  accountElements.accountQuickMeta.innerHTML = `
    <span class="info-chip">${user.email}</span>
    <span class="info-chip">${user.telefono || 'Telefono pendiente'}</span>
    <span class="info-chip">${user.fechaNacimiento ? `Nacimiento: ${formatDate(user.fechaNacimiento)}` : 'Fecha de nacimiento pendiente'}</span>
  `;

  accountElements.accountAdminLink.innerHTML = user.isAdmin
    ? '<a class="button button-secondary" href="/admin.html">Ir al panel admin</a>'
    : '';
  accountElements.accountAdminShortcut.classList.toggle('account-button-hidden', !user.isAdmin);

  fillProfileForm(user);
}

function renderOrders(orders) {
  accountState.orders = orders;
  renderStats(orders);

  if (!orders.length) {
    accountElements.ordersList.innerHTML = `
      <article class="order-card">
        <h3>Aun no tienes pedidos</h3>
        <p>En cuanto compres una pieza, aparecera aqui con referencia, fecha, total y estado.</p>
      </article>
    `;
    return;
  }

  accountElements.ordersList.innerHTML = orders
    .map(
      (order) => `
        <article class="order-card">
          <div class="order-head">
            <div>
              <h3>${order.product}</h3>
              <p>${order.reference} · ${formatDate(order.createdAt)}</p>
            </div>
            <strong>${formatCurrency(order.total)}</strong>
          </div>
          <div class="order-meta">
            <span>${order.sku}</span>
            <span>${order.size} / ${order.color}</span>
            <span>Cantidad: ${order.quantity}</span>
            <span>Pago: ${order.paymentMethod || 'Pendiente'}</span>
            <span>Estado: ${order.status}</span>
          </div>
        </article>
      `
    )
    .join('');
}

function renderFavorites() {
  if (!accountElements.favoritesGrid) return;

  if (!accountState.favorites.length) {
    accountElements.favoritesGrid.innerHTML = `
      <article class="catalog-empty">
        <h3>Aun no tienes favoritos</h3>
        <p>Guarda piezas desde el catalogo con el icono de corazon y apareceran aqui.</p>
      </article>
    `;
    renderStats(accountState.orders);
    refreshAccountPanels();
    return;
  }

  accountElements.favoritesGrid.innerHTML = accountState.favorites
    .map(
      (product) => `
        <article class="account-favorite-card">
          <div class="account-favorite-media">
            <img src="${product.image}" alt="${product.name}" />
          </div>
          <div class="account-favorite-copy">
            <div class="product-info-strip">
              <span class="info-chip">${product.category}</span>
              <span class="info-chip">${product.averageRating ? `${product.averageRating} ★` : 'Sin estrellas'}</span>
            </div>
            <h3>${product.name}</h3>
            <p>${product.description}</p>
            <div class="checkout-cart-controls">
              <a class="button button-primary" href="/checkout.html?product=${encodeURIComponent(product.productId)}&sku=${encodeURIComponent(product.variants?.[0]?.sku || '')}">
                Comprar
              </a>
              <button class="remove-button" type="button" data-action="remove-favorite" data-product-id="${product.productId}">
                Quitar
              </button>
            </div>
          </div>
        </article>
      `
    )
    .join('');

  renderStats(accountState.orders);
  refreshAccountPanels();
}

function renderAddresses() {
  if (!accountElements.addressesGrid) return;

  if (!accountState.addresses.length) {
    accountElements.addressesGrid.innerHTML = `
      <article class="catalog-empty">
        <h3>Aun no tienes direcciones</h3>
        <p>Guarda tu primera direccion y aparecera aqui para usarla luego en checkout.</p>
      </article>
    `;
    renderStats(accountState.orders);
    refreshAccountPanels();
    return;
  }

  accountElements.addressesGrid.innerHTML = accountState.addresses
    .map(
      (address) => `
        <article class="account-address-card">
          <h3>${address.streetLine}</h3>
          <p>${address.city}, ${address.postalCode}</p>
          <p>${address.references || 'Sin referencias adicionales.'}</p>
          <div class="checkout-cart-controls">
            <button class="remove-button" type="button" data-action="remove-address" data-address-id="${address.id}">
              Eliminar
            </button>
          </div>
        </article>
      `
    )
    .join('');

  renderStats(accountState.orders);
  refreshAccountPanels();
}

function refreshAccountPanels() {
  if (!accountState.user) return;
  renderSummaryCards(accountState.user, accountState.orders);
}

if (accountElements.favoritesGrid) {
  accountElements.favoritesGrid.addEventListener('click', async (event) => {
    const removeButton = event.target.closest('[data-action="remove-favorite"]');
    if (!removeButton) {
      return;
    }

    try {
      await fetchJson(`/api/favorites/${encodeURIComponent(removeButton.dataset.productId)}`, {
        method: 'DELETE'
      });
      toggleFavoriteInState(removeButton.dataset.productId);
    } catch (error) {
      accountElements.accountCopy.textContent = error.message;
    }
  });
}

if (accountElements.addressesGrid) {
  accountElements.addressesGrid.addEventListener('click', async (event) => {
    const removeButton = event.target.closest('[data-action="remove-address"]');
    if (!removeButton) {
      return;
    }

    try {
      await fetchJson(`/api/addresses/${encodeURIComponent(removeButton.dataset.addressId)}`, {
        method: 'DELETE'
      });
      accountState.addresses = accountState.addresses.filter(
        (address) => String(address.id) !== String(removeButton.dataset.addressId)
      );
      renderAddresses();
    } catch (error) {
      accountElements.accountCopy.textContent = error.message;
    }
  });
}

if (accountElements.addressForm) {
  accountElements.addressForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const formData = new FormData(accountElements.addressForm);
    const payload = {
      streetLine: String(formData.get('streetLine') || '').trim(),
      city: String(formData.get('city') || '').trim(),
      postalCode: String(formData.get('postalCode') || '').trim(),
      references: String(formData.get('references') || '').trim()
    };

    try {
      const validation = await validateAddressWithGoogleMaps(payload);
      if (!validation.ok) {
        setFeedback(accountElements.addressFeedback, validation.message, true);
        setGoogleMapsFeedback(validation.message, true);
        return;
      }

      if (validation.message) {
        setGoogleMapsFeedback(validation.message, false);
      }

      const result = await fetchJson('/api/addresses', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      accountState.addresses.unshift(result.address);
      accountElements.addressForm.reset();
      renderAddresses();
      setFeedback(accountElements.addressFeedback, result.message, false);
    } catch (error) {
      setFeedback(accountElements.addressFeedback, error.message, true);
    }
  });
}

if (accountElements.profileForm) {
  accountElements.profileForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const formData = new FormData(accountElements.profileForm);

    try {
      const result = await fetchJson('/api/auth/profile', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          nombre: formData.get('nombre'),
          apellido: formData.get('apellido'),
          telefono: formData.get('telefono'),
          fechaNacimiento: formData.get('fechaNacimiento')
        })
      });

      renderUser(result.user);
      refreshAccountPanels();
      setFeedback(accountElements.profileFeedback, result.message, false);
    } catch (error) {
      setFeedback(accountElements.profileFeedback, error.message, true);
    }
  });
}

async function loadAccount() {
  try {
    const session = await fetchJson('/api/auth/me');
    if (!session.authenticated) {
      const redirect = encodeURIComponent(window.location.pathname);
      window.location.href = `/login.html?redirect=${redirect}`;
      return;
    }

    renderUser(session.user);

    const [ordersResponse, favoritesResponse, storefront, addressesResponse] = await Promise.all([
      fetchJson('/api/orders/my'),
      fetchJson('/api/favorites'),
      fetchJson('/api/storefront'),
      fetchJson('/api/addresses')
    ]);

    const favoriteIds = new Set((favoritesResponse.productIds || []).map(Number));
    accountState.favorites = (storefront.products || []).filter((product) => favoriteIds.has(Number(product.productId)));
    accountState.addresses = addressesResponse.addresses || [];

    renderOrders(ordersResponse.orders || []);
    renderFavorites();
    renderAddresses();
    refreshAccountPanels();
    await initGoogleMapsAddressAutocomplete();
  } catch (error) {
    accountElements.accountCopy.textContent = error.message;
    accountElements.ordersList.innerHTML = `
      <article class="order-card">
        <h3>No pudimos cargar tu cuenta</h3>
        <p>${error.message}</p>
      </article>
    `;
  }
}

loadAccount();
