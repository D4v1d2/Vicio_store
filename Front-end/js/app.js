const state = {
  activeCategory: 'all',
  favoriteIds: new Set(),
  merchandising: {
    bestSellers: [],
    topRated: []
  },
  products: [],
  searchTerm: '',
  selectedDrawerImage: null,
  selectedProductId: null,
  sortBy: 'featured',
  user: null,
  filters: {
    availability: 'all',
    color: '',
    maxPrice: '',
    minPrice: '',
    size: ''
  }
};

const elements = {
  accountLink: document.getElementById('account-link'),
  accountStatus: document.getElementById('account-status'),
  adminLink: document.getElementById('admin-link'),
  bestSellersGrid: document.getElementById('best-sellers-grid'),
  cartCount: document.getElementById('cart-count'),
  catalogAvailability: document.getElementById('catalog-availability'),
  catalogColor: document.getElementById('catalog-color'),
  catalogContext: document.getElementById('catalog-context'),
  catalogCount: document.getElementById('catalog-count'),
  catalogDrawer: document.getElementById('catalog-drawer'),
  catalogDrawerBackdrop: document.getElementById('catalog-drawer-backdrop'),
  catalogDrawerClose: document.getElementById('catalog-drawer-close'),
  catalogDrawerContent: document.getElementById('catalog-drawer-content'),
  catalogMaxPrice: document.getElementById('catalog-price-max'),
  catalogMinPrice: document.getElementById('catalog-price-min'),
  catalogReset: document.getElementById('catalog-reset'),
  catalogSearch: document.getElementById('catalog-search'),
  catalogSize: document.getElementById('catalog-size'),
  catalogSort: document.getElementById('catalog-sort'),
  categoryPills: document.getElementById('category-pills'),
  favoritesCount: document.getElementById('favorites-count'),
  favoritesLink: document.getElementById('favorites-link'),
  heroDescription: document.getElementById('hero-description'),
  heroEyebrow: document.getElementById('hero-eyebrow'),
  heroPrimary: document.getElementById('hero-primary'),
  heroSecondary: document.getElementById('hero-secondary'),
  heroTitle: document.getElementById('hero-title'),
  loginLink: document.getElementById('login-link'),
  logoutButton: document.getElementById('logout-button'),
  productGrid: document.getElementById('product-grid'),
  promoCode: document.getElementById('promo-code'),
  promoMessage: document.getElementById('promo-message'),
  promoTitle: document.getElementById('promo-title'),
  registerLink: document.getElementById('register-link'),
  topRatedGrid: document.getElementById('top-rated-grid')
};

function formatCurrency(amount) {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    maximumFractionDigits: 0
  }).format(Number(amount || 0));
}

function formatDateTime(value) {
  if (!value) return 'Ahora mismo';

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return 'Reciente';
  }

  return new Intl.DateTimeFormat('es-MX', {
    dateStyle: 'medium'
  }).format(parsed);
}

function renderStars(value = 0) {
  const safeValue = Math.max(0, Math.min(5, Number(value) || 0));
  const rounded = Math.round(safeValue);
  return `${'★'.repeat(rounded)}${'☆'.repeat(5 - rounded)}`;
}

async function fetchJson(url, options) {
  const response = await fetch(url, options);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || data.message || 'No se pudo completar la solicitud.');
  }

  return data;
}

function updateCartBadge() {
  if (!elements.cartCount || !window.vicioCart) return;
  elements.cartCount.textContent = String(window.vicioCart.getCount());
}

function updateFavoritesBadge() {
  if (!elements.favoritesCount) return;
  elements.favoritesCount.textContent = String(state.favoriteIds.size);
}

function createCategoryPill(category) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'category-pill';
  button.textContent = category.name;
  button.dataset.category = String(category.id);

  if (state.activeCategory === String(category.id)) {
    button.classList.add('active');
  }

  button.addEventListener('click', () => {
    state.activeCategory = String(category.id);
    updateCategoryState();
    renderProducts();
  });

  return button;
}

function createAllPill() {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'category-pill';
  button.dataset.category = 'all';
  button.textContent = 'Todo el drop';

  if (state.activeCategory === 'all') {
    button.classList.add('active');
  }

  button.addEventListener('click', () => {
    state.activeCategory = 'all';
    updateCategoryState();
    renderProducts();
  });

  return button;
}

function updateCategoryState() {
  const pills = elements.categoryPills.querySelectorAll('.category-pill');
  pills.forEach((pill) => {
    pill.classList.toggle('active', pill.dataset.category === state.activeCategory);
  });
}

function getTotalStock(product) {
  return (product.variants || []).reduce((total, variant) => total + Number(variant.stock || 0), 0);
}

function getUniqueVariantValues(property) {
  const values = new Set();
  state.products.forEach((product) => {
    (product.variants || []).forEach((variant) => {
      const value = String(variant[property] || '').trim();
      if (value) {
        values.add(value);
      }
    });
  });

  return [...values].sort((a, b) => a.localeCompare(b, 'es'));
}

function renderFilterSelectOptions() {
  if (elements.catalogSize) {
    const options = getUniqueVariantValues('size')
      .map((size) => `<option value="${size}">${size}</option>`)
      .join('');
    elements.catalogSize.innerHTML = `<option value="">Todas</option>${options}`;
    elements.catalogSize.value = state.filters.size;
  }

  if (elements.catalogColor) {
    const options = getUniqueVariantValues('color')
      .map((color) => `<option value="${color}">${color}</option>`)
      .join('');
    elements.catalogColor.innerHTML = `<option value="">Todos</option>${options}`;
    elements.catalogColor.value = state.filters.color;
  }
}

function getMerchandisingCollections() {
  const rehydrateProducts = (items = []) =>
    items
      .map((item) => getProductById(item.productId) || item)
      .filter(Boolean);

  const fallbackBestSellers = [...state.products]
    .sort((a, b) => Number(b.unitsSold || 0) - Number(a.unitsSold || 0) || Number(b.commentsCount || 0) - Number(a.commentsCount || 0))
    .slice(0, 4);
  const fallbackTopRated = [...state.products]
    .sort((a, b) => Number(b.averageRating || 0) - Number(a.averageRating || 0) || Number(b.commentsCount || 0) - Number(a.commentsCount || 0))
    .slice(0, 4);

  return {
    bestSellers: (state.merchandising.bestSellers || []).length
      ? rehydrateProducts(state.merchandising.bestSellers)
      : fallbackBestSellers,
    topRated: (state.merchandising.topRated || []).length ? rehydrateProducts(state.merchandising.topRated) : fallbackTopRated
  };
}

function matchesVariantFilter(product, matcher) {
  if (!product.variants?.length) return false;
  return product.variants.some(matcher);
}

function getFilteredProducts() {
  const normalizedQuery = state.searchTerm.trim().toLowerCase();
  const minPrice = Number(state.filters.minPrice);
  const maxPrice = Number(state.filters.maxPrice);

  const filtered = state.products.filter((product) => {
    const matchesCategory =
      state.activeCategory === 'all' || String(product.categoryId) === state.activeCategory;
    if (!matchesCategory) return false;

    if (normalizedQuery) {
      const searchableText = [
        product.name,
        product.category,
        product.description,
        product.material,
        product.mood,
        ...(product.variants || []).map((variant) => `${variant.color} ${variant.size} ${variant.sku}`)
      ]
        .join(' ')
        .toLowerCase();

      if (!searchableText.includes(normalizedQuery)) {
        return false;
      }
    }

    if (state.filters.size && !matchesVariantFilter(product, (variant) => String(variant.size) === state.filters.size)) {
      return false;
    }

    if (state.filters.color && !matchesVariantFilter(product, (variant) => String(variant.color) === state.filters.color)) {
      return false;
    }

    if (Number.isFinite(minPrice) && minPrice > 0 && Number(product.priceFrom) < minPrice) {
      return false;
    }

    if (Number.isFinite(maxPrice) && maxPrice > 0 && Number(product.priceFrom) > maxPrice) {
      return false;
    }

    const totalStock = getTotalStock(product);
    if (state.filters.availability === 'in-stock' && totalStock <= 0) {
      return false;
    }

    if (state.filters.availability === 'ready' && totalStock < 5) {
      return false;
    }

    if (state.filters.availability === 'low' && !(totalStock > 0 && totalStock <= 4)) {
      return false;
    }

    return true;
  });

  const sorted = [...filtered];
  switch (state.sortBy) {
    case 'price-asc':
      sorted.sort((a, b) => Number(a.priceFrom) - Number(b.priceFrom));
      break;
    case 'price-desc':
      sorted.sort((a, b) => Number(b.priceFrom) - Number(a.priceFrom));
      break;
    case 'rating-desc':
      sorted.sort((a, b) => Number(b.averageRating || 0) - Number(a.averageRating || 0) || Number(b.commentsCount || 0) - Number(a.commentsCount || 0));
      break;
    case 'sales-desc':
      sorted.sort((a, b) => Number(b.unitsSold || 0) - Number(a.unitsSold || 0) || Number(b.commentsCount || 0) - Number(a.commentsCount || 0));
      break;
    case 'stock-desc':
      sorted.sort((a, b) => getTotalStock(b) - getTotalStock(a));
      break;
    case 'name-asc':
      sorted.sort((a, b) => a.name.localeCompare(b.name, 'es'));
      break;
    default:
      break;
  }

  return sorted;
}

function getActiveFilterSummary() {
  const summary = [];
  if (state.filters.size) summary.push(`Talla ${state.filters.size}`);
  if (state.filters.color) summary.push(state.filters.color);
  if (state.filters.availability !== 'all') {
    const labels = {
      'in-stock': 'Con existencia',
      ready: 'Listo para vender',
      low: 'Ultimas piezas'
    };
    summary.push(labels[state.filters.availability]);
  }
  if (state.filters.minPrice) summary.push(`Desde ${formatCurrency(state.filters.minPrice)}`);
  if (state.filters.maxPrice) summary.push(`Hasta ${formatCurrency(state.filters.maxPrice)}`);
  if (state.searchTerm.trim()) summary.push(`Busqueda: ${state.searchTerm.trim()}`);
  return summary;
}

function renderCategories(categories) {
  elements.categoryPills.innerHTML = '';
  elements.categoryPills.appendChild(createAllPill());
  categories.forEach((category) => {
    elements.categoryPills.appendChild(createCategoryPill(category));
  });
}

function variantMarkup(variant) {
  const stockClass = Number(variant.stock) <= 4 ? 'stock-low' : 'stock-ok';
  const stockLabel = Number(variant.stock) <= 4 ? 'Ultimas piezas' : 'Stock disponible';

  return `
    <div class="variant-item">
      <div>
        <strong>${variant.size} / ${variant.color}</strong>
        <div>${variant.sku}</div>
      </div>
      <div>
        <strong>${formatCurrency(variant.price)}</strong>
        <div class="${stockClass}">${stockLabel}: ${variant.stock}</div>
      </div>
    </div>
  `;
}

function productMarkup(product) {
  const firstVariant = product.variants[0];
  const detailUrl = `/product.html?id=${encodeURIComponent(product.productId)}`;
  const checkoutUrl = firstVariant
    ? `/checkout.html?product=${encodeURIComponent(product.productId)}&sku=${encodeURIComponent(firstVariant.sku)}`
    : '/login.html';
  const totalStock = getTotalStock(product);
  const stockTone = totalStock <= 4 ? 'stock-low' : 'stock-ok';
  const isFavorite = state.favoriteIds.has(Number(product.productId));

  return `
    <article class="product-card fade-up">
      <div class="product-media">
        <img src="${product.image}" alt="${product.name}" />
        <span class="product-badge">${product.badge}</span>
        <span class="product-category">${product.category}</span>
        <button
          class="favorite-button ${isFavorite ? 'favorite-button-active' : ''}"
          type="button"
          data-action="toggle-favorite"
          data-product-id="${product.productId}"
          aria-label="${isFavorite ? 'Quitar de favoritos' : 'Guardar en favoritos'}"
        >
          ${isFavorite ? '♥' : '♡'}
        </button>
      </div>
      <div class="product-copy">
        <div class="product-head">
          <div>
            <h3>${product.name}</h3>
            <p>${product.description}</p>
          </div>
          <div class="price">${formatCurrency(product.priceFrom)}</div>
        </div>
        <div class="product-meta">
          <strong>Mood:</strong> ${product.mood}<br />
          <strong>Material:</strong> ${product.material}<br />
          <strong>Cuidado:</strong> ${product.care}
        </div>
        <div class="product-info-strip">
          <span class="info-chip">${product.variants.length} variantes</span>
          <span class="info-chip ${stockTone}">Stock total: ${totalStock}</span>
          <span class="info-chip">${Number(product.commentsCount || 0)} comentarios</span>
          <span class="info-chip">${product.averageRating ? `${product.averageRating} ★` : 'Sin estrellas aun'}</span>
          <span class="info-chip">${Number(product.unitsSold || 0)} ventas</span>
        </div>
        <div class="variant-list">
          ${product.variants.map(variantMarkup).join('')}
        </div>
        <div class="product-actions">
          <button class="button button-secondary product-quickview-button" type="button" data-product-id="${product.productId}">
            Vista rapida
          </button>
          <a class="button button-secondary product-detail-button" href="${detailUrl}">Ficha completa</a>
          ${
            firstVariant
              ? `
                <button
                  class="button button-secondary product-cart-button"
                  type="button"
                  data-product-id="${product.productId}"
                  data-sku="${firstVariant.sku}"
                >
                  Agregar al carrito
                </button>
              `
              : ''
          }
          <a class="button button-primary product-buy" href="${checkoutUrl}">
            ${state.user ? 'Comprar ahora' : 'Entrar para comprar'}
          </a>
        </div>
      </div>
    </article>
  `;
}

function spotlightCardMarkup(product, tone) {
  const label = tone === 'sales' ? `${Number(product.unitsSold || 0)} ventas` : `${product.averageRating || '0.0'} ★`;
  const detail = tone === 'sales' ? 'Movimiento comercial' : `${Number(product.commentsCount || 0)} comentarios`;
  const detailUrl = `/product.html?id=${encodeURIComponent(product.productId)}`;

  return `
    <article class="spotlight-card">
      <div class="spotlight-media">
        <img src="${product.image}" alt="${product.name}" />
      </div>
      <div class="spotlight-copy">
        <div class="spotlight-metrics">
          <span class="info-chip">${product.category}</span>
          <span class="info-chip">${label}</span>
        </div>
        <h3>${product.name}</h3>
        <p>${product.description}</p>
        <div class="spotlight-footer">
          <span>${detail}</span>
          <a class="button button-secondary spotlight-detail-button" href="${detailUrl}">Ver ficha</a>
        </div>
      </div>
    </article>
  `;
}

function renderMerchandising() {
  const collections = getMerchandisingCollections();

  if (elements.bestSellersGrid) {
    elements.bestSellersGrid.innerHTML = collections.bestSellers.length
      ? collections.bestSellers.map((product) => spotlightCardMarkup(product, 'sales')).join('')
      : '<article class="catalog-empty"><p>Aun no hay suficiente informacion de ventas.</p></article>';
  }

  if (elements.topRatedGrid) {
    elements.topRatedGrid.innerHTML = collections.topRated.length
      ? collections.topRated.map((product) => spotlightCardMarkup(product, 'rating')).join('')
      : '<article class="catalog-empty"><p>Aun no hay suficientes valoraciones publicadas.</p></article>';
  }
}

function renderProducts() {
  const visibleProducts = getFilteredProducts();
  const activeCategoryLabel =
    state.activeCategory === 'all'
      ? 'Explora todo el drop'
      : elements.categoryPills.querySelector(`.category-pill[data-category="${state.activeCategory}"]`)?.textContent ||
        'Catalogo filtrado';
  const filterSummary = getActiveFilterSummary();

  elements.catalogCount.textContent = `${visibleProducts.length} pieza${visibleProducts.length === 1 ? '' : 's'}`;
  elements.catalogContext.textContent = [activeCategoryLabel, ...filterSummary].join(' · ');

  if (!visibleProducts.length) {
    elements.productGrid.innerHTML = `
      <article class="catalog-empty">
        <h3>No encontramos piezas con ese filtro</h3>
        <p>Prueba otro termino, ajusta color, talla o limpia los filtros para volver a ver todo el drop.</p>
      </article>
    `;
    return;
  }

  elements.productGrid.innerHTML = visibleProducts.map(productMarkup).join('');
}

function hydrateHero(hero) {
  elements.heroEyebrow.textContent = hero.eyebrow;
  elements.heroTitle.textContent = hero.title;
  elements.heroDescription.textContent = hero.description;
  elements.heroPrimary.textContent = hero.primaryCta;
  elements.heroSecondary.textContent = hero.secondaryCta;
}

function hydratePromotion(promotion) {
  elements.promoTitle.textContent = promotion.title;
  elements.promoMessage.textContent = promotion.message;
  elements.promoCode.textContent = promotion.code;
}

function hydrateAccount() {
  if (!elements.accountStatus) return;

  if (state.user) {
    const label = state.user.nombre || state.user.email;
    const roleLabel = state.user.isAdmin ? 'Admin' : 'Cliente';
    elements.accountStatus.textContent = `Sesion activa: ${label} · ${roleLabel}`;
    elements.accountLink.classList.remove('account-button-hidden');
    elements.favoritesLink.classList.remove('account-button-hidden');
    elements.adminLink.classList.toggle('account-button-hidden', !state.user.isAdmin);
    elements.loginLink.classList.add('account-button-hidden');
    elements.registerLink.classList.add('account-button-hidden');
    elements.logoutButton.classList.remove('account-button-hidden');
    return;
  }

  elements.accountStatus.textContent = 'Invitada';
  elements.accountLink.classList.add('account-button-hidden');
  elements.favoritesLink.classList.add('account-button-hidden');
  elements.adminLink.classList.add('account-button-hidden');
  elements.loginLink.classList.remove('account-button-hidden');
  elements.registerLink.classList.remove('account-button-hidden');
  elements.logoutButton.classList.add('account-button-hidden');
}

function variantTileMarkup(product) {
  return product.variants
    .map((variant) => {
      const checkoutUrl = `/checkout.html?product=${encodeURIComponent(product.productId)}&sku=${encodeURIComponent(variant.sku)}`;
      const stockTone = Number(variant.stock) <= 4 ? 'stock-low' : 'stock-ok';
      return `
        <article class="drawer-variant">
          <div>
            <strong>${variant.size} / ${variant.color}</strong>
            <p>${variant.sku}</p>
          </div>
          <div class="drawer-variant-meta">
            <strong>${formatCurrency(variant.price)}</strong>
            <span class="${stockTone}">Stock: ${variant.stock}</span>
            <button
              class="button button-secondary drawer-cart-button"
              type="button"
              data-product-id="${product.productId}"
              data-sku="${variant.sku}"
            >
              Agregar al carrito
            </button>
            <a class="button button-primary drawer-buy" href="${checkoutUrl}">
              ${state.user ? 'Comprar esta variante' : 'Entrar para comprar'}
            </a>
          </div>
        </article>
      `;
    })
    .join('');
}

function commentItemMarkup(comment) {
  return `
    <article class="comment-card">
      <div class="comment-head">
        <div>
          <strong>${comment.author}</strong>
          <div class="comment-rating">${renderStars(comment.rating)} <span>${Number(comment.rating || 0).toFixed(1)}</span></div>
        </div>
        <span>${formatDateTime(comment.createdAt)}</span>
      </div>
      <p>${comment.comment}</p>
    </article>
  `;
}

function getProductById(productId) {
  return state.products.find((item) => String(item.productId) === String(productId)) || null;
}

function getVariantBySku(product, sku) {
  return product?.variants.find((variant) => String(variant.sku) === String(sku)) || null;
}

function getRecommendedProducts(product) {
  return state.products
    .filter((candidate) => String(candidate.productId) !== String(product.productId))
    .sort((a, b) => {
      const sameCategoryA = a.category === product.category ? 1 : 0;
      const sameCategoryB = b.category === product.category ? 1 : 0;
      return (
        sameCategoryB - sameCategoryA ||
        Number(b.averageRating || 0) - Number(a.averageRating || 0) ||
        Number(b.unitsSold || 0) - Number(a.unitsSold || 0)
      );
    })
    .slice(0, 3);
}

function recommendationMarkup(product) {
  const detailUrl = `/product.html?id=${encodeURIComponent(product.productId)}`;
  return `
    <article class="drawer-recommendation-card">
      <img src="${product.image}" alt="${product.name}" />
      <div>
        <span class="info-chip">${product.category}</span>
        <h4>${product.name}</h4>
        <p>${formatCurrency(product.priceFrom)} · ${product.averageRating ? `${product.averageRating} ★` : 'Sin estrellas aun'}</p>
        <a class="button button-secondary drawer-recommendation-button" href="${detailUrl}">Ver esta pieza</a>
      </div>
    </article>
  `;
}

function addProductVariantToCart(productId, sku) {
  const product = getProductById(productId);
  const variant = getVariantBySku(product, sku);
  if (!product || !variant || !window.vicioCart) {
    return;
  }

  window.vicioCart.addItem({
    productId: product.productId,
    sku: variant.sku,
    product: product.name,
    image: product.image,
    category: product.category,
    size: variant.size,
    color: variant.color,
    price: variant.price,
    quantity: 1
  });

  updateCartBadge();
}

async function loadFavorites() {
  if (!state.user) {
    state.favoriteIds = new Set();
    updateFavoritesBadge();
    return;
  }

  try {
    const data = await fetchJson('/api/favorites');
    state.favoriteIds = new Set((data.productIds || []).map(Number));
  } catch {
    state.favoriteIds = new Set();
  }

  updateFavoritesBadge();
}

async function toggleFavorite(productId) {
  if (!state.user) {
    const redirect = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.href = `/login.html?redirect=${redirect}`;
    return;
  }

  const safeProductId = Number(productId);
  const isFavorite = state.favoriteIds.has(safeProductId);

  try {
    if (isFavorite) {
      await fetchJson(`/api/favorites/${encodeURIComponent(safeProductId)}`, {
        method: 'DELETE'
      });
      state.favoriteIds.delete(safeProductId);
    } else {
      await fetchJson(`/api/favorites/${encodeURIComponent(safeProductId)}`, {
        method: 'POST'
      });
      state.favoriteIds.add(safeProductId);
    }

    updateFavoritesBadge();
    renderProducts();
    renderMerchandising();

    if (state.selectedProductId !== null && String(state.selectedProductId) === String(safeProductId)) {
      openProductDrawer(safeProductId);
    }
  } catch (error) {
    console.error(error.message);
  }
}

function syncCommentsSummary(productId, count, averageRating) {
  const product = getProductById(productId);
  if (!product) return;
  product.commentsCount = count;
  product.averageRating = averageRating;
  renderProducts();
  renderMerchandising();
}

function renderCommentsState(message) {
  const commentsList = document.getElementById('drawer-comments-list');
  if (!commentsList) return;

  commentsList.innerHTML = `
    <article class="comment-empty">
      <p>${message}</p>
    </article>
  `;
}

async function loadProductComments(productId) {
  renderCommentsState('Cargando comentarios...');

  try {
    const data = await fetchJson(`/api/products/${encodeURIComponent(productId)}/comments`);
    if (String(state.selectedProductId) !== String(productId)) {
      return;
    }

    const commentsList = document.getElementById('drawer-comments-list');
    const commentsCount = document.getElementById('drawer-comments-count');
    const commentsRating = document.getElementById('drawer-comments-rating');
    if (!commentsList || !commentsCount || !commentsRating) {
      return;
    }

    commentsCount.textContent = `${data.summary.count} comentario${data.summary.count === 1 ? '' : 's'}`;
    commentsRating.textContent = data.summary.averageRating
      ? `${data.summary.averageRating} ★ promedio`
      : 'Sin calificacion aun';
    syncCommentsSummary(productId, data.summary.count, data.summary.averageRating);

    if (!data.comments.length) {
      commentsList.innerHTML = `
        <article class="comment-empty">
          <p>Aun no hay comentarios para esta pieza. Se la primera persona en opinar.</p>
        </article>
      `;
      return;
    }

    commentsList.innerHTML = data.comments.map(commentItemMarkup).join('');
  } catch (error) {
    renderCommentsState(error.message);
  }
}

function renderDrawerGallery(product) {
  const images = Array.isArray(product.images) && product.images.length ? product.images : [product.image];
  const activeImage = state.selectedDrawerImage || images[0];

  return `
    <div class="drawer-gallery">
      <div class="drawer-media">
        <img id="drawer-main-image" src="${activeImage}" alt="${product.name}" />
      </div>
      <div class="drawer-thumbs">
        ${images
          .map(
            (image) => `
              <button
                class="drawer-thumb ${image === activeImage ? 'drawer-thumb-active' : ''}"
                type="button"
                data-drawer-image="${image}"
                aria-label="Ver imagen de ${product.name}"
              >
                <img src="${image}" alt="${product.name}" />
              </button>
            `
          )
          .join('')}
      </div>
    </div>
  `;
}

function renderDrawerFitGuide(product) {
  const sizes = [...new Set((product.variants || []).map((variant) => variant.size).filter(Boolean))];
  const colors = [...new Set((product.variants || []).map((variant) => variant.color).filter(Boolean))];

  return `
    <div class="drawer-fit-grid">
      <article class="drawer-fit-card">
        <span>Guia de tallas</span>
        <strong>${sizes.join(' · ') || 'Consulta disponible'}</strong>
        <p>Fit pensado para lectura rapida: usa tu talla usual si buscas ajuste sexy y definido.</p>
      </article>
      <article class="drawer-fit-card">
        <span>Paleta</span>
        <strong>${colors.slice(0, 3).join(' · ') || 'Tonos por confirmar'}</strong>
        <p>Cada tono mantiene el mismo mood visual y se apoya en stock real por variante.</p>
      </article>
      <article class="drawer-fit-card">
        <span>Prueba social</span>
        <strong>${product.averageRating ? `${product.averageRating} ★ promedio` : 'Nuevo en tienda'}</strong>
        <p>${Number(product.commentsCount || 0)} comentario${Number(product.commentsCount || 0) === 1 ? '' : 's'} y ${Number(product.unitsSold || 0)} venta${Number(product.unitsSold || 0) === 1 ? '' : 's'} registradas.</p>
      </article>
    </div>
  `;
}

function openProductDrawer(productId) {
  const product = getProductById(productId);
  if (!product || !elements.catalogDrawerContent || !elements.catalogDrawer) {
    return;
  }

  const totalStock = getTotalStock(product);
  const isFavorite = state.favoriteIds.has(Number(product.productId));
  const recommendations = getRecommendedProducts(product);

  state.selectedProductId = product.productId;
  state.selectedDrawerImage = (product.images && product.images[0]) || product.image;

  elements.catalogDrawerContent.innerHTML = `
    ${renderDrawerGallery(product)}
    <div class="drawer-copy">
      <p class="section-kicker">${product.category}</p>
      <h2>${product.name}</h2>
      <p class="drawer-description">${product.description}</p>
      <div class="drawer-summary">
        <div class="drawer-price">${formatCurrency(product.priceFrom)}</div>
        <div class="drawer-stock">Stock total: ${totalStock}</div>
      </div>
      <div class="drawer-highlights">
        <span class="info-chip">${product.badge}</span>
        <span class="info-chip">${product.mood}</span>
        <span class="info-chip">${product.material}</span>
        <span class="info-chip">${Number(product.unitsSold || 0)} ventas</span>
        <button
          class="favorite-button favorite-button-inline ${isFavorite ? 'favorite-button-active' : ''}"
          type="button"
          data-action="toggle-favorite"
          data-product-id="${product.productId}"
          aria-label="${isFavorite ? 'Quitar de favoritos' : 'Guardar en favoritos'}"
        >
          ${isFavorite ? '♥ Guardado' : '♡ Guardar'}
        </button>
      </div>
      ${renderDrawerFitGuide(product)}
      <div class="drawer-care">
        <strong>Cuidado</strong>
        <p>${product.care}</p>
      </div>
      <div class="drawer-variants">
        <h3>Variantes disponibles</h3>
        ${variantTileMarkup(product)}
      </div>
      ${
        recommendations.length
          ? `
            <div class="drawer-recommendations">
              <div class="drawer-recommendations-head">
                <h3>Te puede gustar tambien</h3>
                <span class="info-chip">Misma vibra, distinto mood</span>
              </div>
              <div class="drawer-recommendations-grid">
                ${recommendations.map(recommendationMarkup).join('')}
              </div>
            </div>
          `
          : ''
      }
      <div class="drawer-comments">
        <div class="drawer-comments-head">
          <h3>Comentarios</h3>
          <div class="drawer-comments-summary">
            <span class="info-chip" id="drawer-comments-count">${Number(product.commentsCount || 0)} comentarios</span>
            <span class="info-chip" id="drawer-comments-rating">${product.averageRating ? `${product.averageRating} ★ promedio` : 'Sin calificacion aun'}</span>
          </div>
        </div>
        ${
          state.user
            ? `
              <form class="drawer-comment-form" id="drawer-comment-form">
                <label class="field">
                  <span>Calificacion</span>
                  <select id="drawer-comment-rating" required>
                    <option value="5">5 estrellas</option>
                    <option value="4">4 estrellas</option>
                    <option value="3">3 estrellas</option>
                    <option value="2">2 estrellas</option>
                    <option value="1">1 estrella</option>
                  </select>
                </label>
                <label class="field">
                  <span>Comparte tu opinion sobre esta pieza</span>
                  <textarea id="drawer-comment-input" rows="4" maxlength="420" placeholder="Fit, tela, calidad, sensacion al usarla..." required></textarea>
                </label>
                <div class="drawer-comment-actions">
                  <button class="button button-primary" type="submit">Publicar comentario</button>
                  <p class="drawer-comment-feedback" id="drawer-comment-feedback"></p>
                </div>
              </form>
            `
            : `
              <article class="comment-empty">
                <p>Inicia sesion para comentar esta pieza y compartir tu experiencia.</p>
              </article>
            `
        }
        <div class="drawer-comments-list" id="drawer-comments-list"></div>
      </div>
    </div>
  `;

  elements.catalogDrawer.classList.add('catalog-drawer-open');
  elements.catalogDrawer.setAttribute('aria-hidden', 'false');
  document.body.classList.add('drawer-open');
  loadProductComments(product.productId);
}

function closeProductDrawer() {
  state.selectedProductId = null;
  state.selectedDrawerImage = null;

  if (!elements.catalogDrawer) {
    return;
  }

  elements.catalogDrawer.classList.remove('catalog-drawer-open');
  elements.catalogDrawer.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('drawer-open');
}

function updateDrawerImage(imageUrl) {
  const mainImage = document.getElementById('drawer-main-image');
  if (!mainImage) return;

  state.selectedDrawerImage = imageUrl;
  mainImage.src = imageUrl;

  elements.catalogDrawerContent.querySelectorAll('.drawer-thumb').forEach((thumb) => {
    thumb.classList.toggle('drawer-thumb-active', thumb.dataset.drawerImage === imageUrl);
  });
}

async function loadSession() {
  try {
    const response = await fetch('/api/auth/me');
    if (!response.ok) {
      throw new Error('No se pudo leer la sesion.');
    }

    const data = await response.json();
    state.user = data.authenticated ? data.user : null;
  } catch {
    state.user = null;
  }

  hydrateAccount();
}

async function loadStorefront() {
  try {
    const response = await fetch('/api/storefront');
    if (!response.ok) {
      throw new Error('No se pudo cargar el storefront.');
    }

    const data = await response.json();
    state.products = data.products || [];
    state.merchandising = data.merchandising || state.merchandising;

    hydrateHero(data.hero);
    hydratePromotion(data.promotions);
    renderCategories(data.categories || []);
    renderFilterSelectOptions();
    renderMerchandising();
    renderProducts();
  } catch (error) {
    elements.heroDescription.textContent =
      'No se pudo cargar la experiencia desde la API. Revisa el servidor y vuelve a intentar.';
    elements.productGrid.innerHTML = `
      <article class="product-card">
        <div class="product-copy">
          <h3>Error de carga</h3>
          <p>La API no respondio. En cuanto el backend este arriba, el catalogo aparecera aqui.</p>
        </div>
      </article>
    `;
  }
}

function resetCatalogFilters() {
  state.searchTerm = '';
  state.sortBy = 'featured';
  state.filters = {
    availability: 'all',
    color: '',
    maxPrice: '',
    minPrice: '',
    size: ''
  };

  if (elements.catalogSearch) elements.catalogSearch.value = '';
  if (elements.catalogSort) elements.catalogSort.value = 'featured';
  if (elements.catalogSize) elements.catalogSize.value = '';
  if (elements.catalogColor) elements.catalogColor.value = '';
  if (elements.catalogAvailability) elements.catalogAvailability.value = 'all';
  if (elements.catalogMinPrice) elements.catalogMinPrice.value = '';
  if (elements.catalogMaxPrice) elements.catalogMaxPrice.value = '';

  renderProducts();
}

if (elements.logoutButton) {
  elements.logoutButton.addEventListener('click', async () => {
    await fetch('/api/auth/logout', {
      method: 'POST'
    });

    state.user = null;
    hydrateAccount();
    renderProducts();
  });
}

if (elements.catalogSearch) {
  elements.catalogSearch.addEventListener('input', (event) => {
    state.searchTerm = event.target.value;
    renderProducts();
  });
}

if (elements.catalogSort) {
  elements.catalogSort.addEventListener('change', (event) => {
    state.sortBy = event.target.value;
    renderProducts();
  });
}

if (elements.catalogSize) {
  elements.catalogSize.addEventListener('change', (event) => {
    state.filters.size = event.target.value;
    renderProducts();
  });
}

if (elements.catalogColor) {
  elements.catalogColor.addEventListener('change', (event) => {
    state.filters.color = event.target.value;
    renderProducts();
  });
}

if (elements.catalogAvailability) {
  elements.catalogAvailability.addEventListener('change', (event) => {
    state.filters.availability = event.target.value;
    renderProducts();
  });
}

if (elements.catalogMinPrice) {
  elements.catalogMinPrice.addEventListener('input', (event) => {
    state.filters.minPrice = event.target.value;
    renderProducts();
  });
}

if (elements.catalogMaxPrice) {
  elements.catalogMaxPrice.addEventListener('input', (event) => {
    state.filters.maxPrice = event.target.value;
    renderProducts();
  });
}

if (elements.catalogReset) {
  elements.catalogReset.addEventListener('click', resetCatalogFilters);
}

if (elements.productGrid) {
  elements.productGrid.addEventListener('click', (event) => {
    const favoriteButton = event.target.closest('[data-action="toggle-favorite"]');
    if (favoriteButton) {
      toggleFavorite(favoriteButton.dataset.productId);
      return;
    }

    const detailButton = event.target.closest('.product-detail-button');
    const quickViewButton = event.target.closest('.product-quickview-button');
    if (quickViewButton) {
      openProductDrawer(quickViewButton.dataset.productId);
      return;
    }

    if (detailButton) {
      return;
    }

    const cartButton = event.target.closest('.product-cart-button');
    if (cartButton) {
      addProductVariantToCart(cartButton.dataset.productId, cartButton.dataset.sku);
    }
  });
}

if (elements.catalogDrawerClose) {
  elements.catalogDrawerClose.addEventListener('click', closeProductDrawer);
}

if (elements.catalogDrawerBackdrop) {
  elements.catalogDrawerBackdrop.addEventListener('click', closeProductDrawer);
}

if (elements.catalogDrawerContent) {
  elements.catalogDrawerContent.addEventListener('click', (event) => {
    const favoriteButton = event.target.closest('[data-action="toggle-favorite"]');
    if (favoriteButton) {
      toggleFavorite(favoriteButton.dataset.productId);
      return;
    }

    const thumbButton = event.target.closest('.drawer-thumb');
    if (thumbButton) {
      updateDrawerImage(thumbButton.dataset.drawerImage);
      return;
    }

    const cartButton = event.target.closest('.drawer-cart-button');
    if (cartButton) {
      addProductVariantToCart(cartButton.dataset.productId, cartButton.dataset.sku);
    }
  });

  elements.catalogDrawerContent.addEventListener('submit', async (event) => {
    const commentForm = event.target.closest('#drawer-comment-form');
    if (!commentForm || state.selectedProductId === null) {
      return;
    }

    event.preventDefault();

    const commentInput = document.getElementById('drawer-comment-input');
    const commentRating = document.getElementById('drawer-comment-rating');
    const feedback = document.getElementById('drawer-comment-feedback');
    if (!commentInput || !commentRating || !feedback) {
      return;
    }

    feedback.textContent = 'Publicando...';

    try {
      const data = await fetchJson(`/api/products/${encodeURIComponent(state.selectedProductId)}/comments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          rating: commentRating.value,
          comment: commentInput.value
        })
      });

      commentInput.value = '';
      commentRating.value = '5';
      feedback.textContent = data.message;
      await loadProductComments(state.selectedProductId);
    } catch (error) {
      feedback.textContent = error.message;
    }
  });
}

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && state.selectedProductId !== null) {
    closeProductDrawer();
  }
});

window.addEventListener('vicio-cart-updated', updateCartBadge);

async function bootstrap() {
  await loadSession();
  await loadFavorites();
  await loadStorefront();
  updateCartBadge();
}

bootstrap();
