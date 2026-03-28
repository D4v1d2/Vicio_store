const detailState = {
  comments: [],
  favoriteIds: new Set(),
  product: null,
  related: [],
  selectedImage: '',
  selectedSku: '',
  user: null
};

const detailElements = {
  actionFeedback: document.getElementById('product-action-feedback'),
  addCartButton: document.getElementById('product-add-cart-button'),
  buyLink: document.getElementById('product-buy-link'),
  commentsCount: document.getElementById('product-comments-count'),
  commentsList: document.getElementById('product-comments-list'),
  commentsRating: document.getElementById('product-comments-rating'),
  commentFormShell: document.getElementById('product-comment-form-shell'),
  favoriteButton: document.getElementById('product-favorite-button'),
  gallery: document.getElementById('product-detail-gallery'),
  loading: document.getElementById('product-page-loading'),
  loginLink: document.getElementById('product-login-link'),
  metrics: document.getElementById('product-detail-metrics'),
  price: document.getElementById('product-detail-price'),
  productAccountLink: document.getElementById('product-account-link'),
  productCard: document.getElementById('product-detail-card'),
  relatedGrid: document.getElementById('product-related-grid'),
  sessionStatus: document.getElementById('product-session-status'),
  stock: document.getElementById('product-detail-stock'),
  title: document.getElementById('product-detail-title'),
  variantList: document.getElementById('product-detail-variant-list'),
  variantSelect: document.getElementById('product-variant-select'),
  cartCount: document.getElementById('product-cart-count'),
  category: document.getElementById('product-detail-category'),
  description: document.getElementById('product-detail-description'),
  material: document.getElementById('product-detail-material'),
  care: document.getElementById('product-detail-care'),
  guide: document.getElementById('product-detail-guide')
};

function getProductIdFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return params.get('id');
}

function formatCurrency(amount) {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    maximumFractionDigits: 0
  }).format(Number(amount || 0));
}

function formatDate(value) {
  if (!value) return 'Reciente';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return 'Reciente';
  return new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium' }).format(parsed);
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
  if (!detailElements.cartCount || !window.vicioCart) return;
  detailElements.cartCount.textContent = String(window.vicioCart.getCount());
}

function getSelectedVariant() {
  return detailState.product?.variants.find((variant) => String(variant.sku) === String(detailState.selectedSku)) || null;
}

function updateAccountShell() {
  if (detailState.user) {
    detailElements.sessionStatus.textContent = `Sesion activa: ${detailState.user.nombre || detailState.user.email}`;
    detailElements.productAccountLink.classList.remove('account-button-hidden');
    detailElements.loginLink.classList.add('account-button-hidden');
    return;
  }

  detailElements.sessionStatus.textContent = 'Invitada';
  detailElements.productAccountLink.classList.add('account-button-hidden');
  detailElements.loginLink.classList.remove('account-button-hidden');
}

async function loadSession() {
  try {
    const data = await fetchJson('/api/auth/me');
    detailState.user = data.authenticated ? data.user : null;
  } catch {
    detailState.user = null;
  }

  updateAccountShell();
}

async function loadFavorites() {
  if (!detailState.user) {
    detailState.favoriteIds = new Set();
    return;
  }

  try {
    const data = await fetchJson('/api/favorites');
    detailState.favoriteIds = new Set((data.productIds || []).map(Number));
  } catch {
    detailState.favoriteIds = new Set();
  }
}

function setFavoriteButton() {
  if (!detailElements.favoriteButton || !detailState.product) return;
  const isFavorite = detailState.favoriteIds.has(Number(detailState.product.productId));
  detailElements.favoriteButton.textContent = isFavorite ? '♥ Guardado' : '♡ Guardar';
  detailElements.favoriteButton.classList.toggle('favorite-button-active', isFavorite);
}

function relatedCardMarkup(product) {
  return `
    <article class="product-related-card">
      <img src="${product.image}" alt="${product.name}" />
      <div>
        <span class="info-chip">${product.category}</span>
        <h3>${product.name}</h3>
        <p>${formatCurrency(product.priceFrom)} · ${product.averageRating ? `${product.averageRating} ★` : 'Nuevo'}</p>
        <a class="button button-secondary" href="/product.html?id=${encodeURIComponent(product.productId)}">Ver ficha</a>
      </div>
    </article>
  `;
}

function commentMarkup(comment) {
  return `
    <article class="comment-card">
      <div class="comment-head">
        <div>
          <strong>${comment.author}</strong>
          <div class="comment-rating">${renderStars(comment.rating)} <span>${Number(comment.rating || 0).toFixed(1)}</span></div>
        </div>
        <span>${formatDate(comment.createdAt)}</span>
      </div>
      <p>${comment.comment}</p>
    </article>
  `;
}

function renderCommentForm() {
  if (!detailElements.commentFormShell) return;

  if (!detailState.user) {
    const redirect = encodeURIComponent(window.location.pathname + window.location.search);
    detailElements.commentFormShell.innerHTML = `
      <article class="comment-empty">
        <p>Inicia sesion para comentar esta pieza y guardar favoritos.</p>
        <a class="button button-secondary" href="/login.html?redirect=${redirect}">Entrar para comentar</a>
      </article>
    `;
    return;
  }

  detailElements.commentFormShell.innerHTML = `
    <form class="drawer-comment-form" id="product-comment-form">
      <label class="field">
        <span>Calificacion</span>
        <select id="product-comment-rating" required>
          <option value="5">5 estrellas</option>
          <option value="4">4 estrellas</option>
          <option value="3">3 estrellas</option>
          <option value="2">2 estrellas</option>
          <option value="1">1 estrella</option>
        </select>
      </label>
      <label class="field">
        <span>Comparte tu opinion sobre esta pieza</span>
        <textarea id="product-comment-input" rows="4" maxlength="420" placeholder="Fit, tela, calidad, sensacion al usarla..." required></textarea>
      </label>
      <div class="drawer-comment-actions">
        <button class="button button-primary" type="submit">Publicar comentario</button>
        <p class="drawer-comment-feedback" id="product-comment-feedback"></p>
      </div>
    </form>
  `;
}

function renderGallery() {
  const images = Array.isArray(detailState.product.images) && detailState.product.images.length
    ? detailState.product.images
    : [detailState.product.image];
  const activeImage = detailState.selectedImage || images[0];

  detailElements.gallery.innerHTML = `
    <div class="product-detail-main-media">
      <img src="${activeImage}" alt="${detailState.product.name}" id="product-detail-main-image" />
    </div>
    <div class="product-detail-thumbs">
      ${images
        .map(
          (image) => `
            <button
              class="drawer-thumb ${image === activeImage ? 'drawer-thumb-active' : ''}"
              type="button"
              data-image="${image}"
              aria-label="Ver imagen del producto"
            >
              <img src="${image}" alt="${detailState.product.name}" />
            </button>
          `
        )
        .join('')}
    </div>
  `;
}

function renderVariantList() {
  detailElements.variantList.innerHTML = detailState.product.variants
    .map((variant) => {
      const isActive = String(variant.sku) === String(detailState.selectedSku);
      const stockTone = Number(variant.stock) <= 4 ? 'stock-low' : 'stock-ok';
      return `
        <article class="drawer-variant ${isActive ? 'drawer-variant-active' : ''}">
          <div>
            <strong>${variant.size} / ${variant.color}</strong>
            <p>${variant.sku}</p>
          </div>
          <div class="drawer-variant-meta">
            <strong>${formatCurrency(variant.price)}</strong>
            <span class="${stockTone}">Stock: ${variant.stock}</span>
            <button class="button button-secondary" type="button" data-select-sku="${variant.sku}">
              ${isActive ? 'Variante activa' : 'Elegir variante'}
            </button>
          </div>
        </article>
      `;
    })
    .join('');
}

function updateSelectedVariantUI() {
  const variant = getSelectedVariant();
  if (!variant) return;

  detailElements.variantSelect.value = variant.sku;
  detailElements.price.textContent = formatCurrency(variant.price);
  detailElements.stock.textContent = `Stock disponible para esta variante: ${variant.stock}`;
  detailElements.buyLink.href = `/checkout.html?product=${encodeURIComponent(detailState.product.productId)}&sku=${encodeURIComponent(variant.sku)}`;
  renderVariantList();
}

function renderProduct() {
  detailElements.loading.classList.add('admin-hidden');
  detailElements.productCard.classList.remove('admin-hidden');

  detailElements.category.textContent = detailState.product.category;
  detailElements.title.textContent = detailState.product.name;
  detailElements.description.textContent = detailState.product.description;
  detailElements.material.textContent = detailState.product.material || 'Pendiente';
  detailElements.care.textContent = detailState.product.care || 'Pendiente';

  const sizes = [...new Set(detailState.product.variants.map((variant) => variant.size).filter(Boolean))];
  const colors = [...new Set(detailState.product.variants.map((variant) => variant.color).filter(Boolean))];
  detailElements.guide.textContent = `${sizes.join(' · ') || 'Tallas por confirmar'} / ${colors.join(' · ') || 'Colores por confirmar'}`;

  detailElements.metrics.innerHTML = `
    <span class="info-chip">${detailState.product.averageRating ? `${detailState.product.averageRating} ★ promedio` : 'Sin estrellas aun'}</span>
    <span class="info-chip">${Number(detailState.product.commentsCount || 0)} comentarios</span>
    <span class="info-chip">${Number(detailState.product.unitsSold || 0)} ventas</span>
    <span class="info-chip">${detailState.product.badge}</span>
  `;

  detailElements.variantSelect.innerHTML = detailState.product.variants
    .map(
      (variant) => `
        <option value="${variant.sku}">
          ${variant.size} / ${variant.color} · ${formatCurrency(variant.price)} · Stock ${variant.stock}
        </option>
      `
    )
    .join('');

  renderGallery();
  updateSelectedVariantUI();
  detailElements.relatedGrid.innerHTML = detailState.related.length
    ? detailState.related.map(relatedCardMarkup).join('')
    : '<article class="catalog-empty"><p>No hay mas piezas relacionadas por ahora.</p></article>';
  setFavoriteButton();
  renderCommentForm();
}

async function loadComments() {
  if (!detailState.product) return;

  detailElements.commentsList.innerHTML = `
    <article class="comment-empty">
      <p>Cargando comentarios...</p>
    </article>
  `;

  try {
    const data = await fetchJson(`/api/products/${encodeURIComponent(detailState.product.productId)}/comments`);
    detailState.comments = data.comments || [];
    detailState.product.commentsCount = data.summary.count;
    detailState.product.averageRating = data.summary.averageRating;
    detailElements.commentsCount.textContent = `${data.summary.count} comentario${data.summary.count === 1 ? '' : 's'}`;
    detailElements.commentsRating.textContent = data.summary.averageRating
      ? `${data.summary.averageRating} ★ promedio`
      : 'Sin calificacion aun';

    if (!detailState.comments.length) {
      detailElements.commentsList.innerHTML = `
        <article class="comment-empty">
          <p>Aun no hay comentarios para esta pieza. Se la primera persona en opinar.</p>
        </article>
      `;
      return;
    }

    detailElements.commentsList.innerHTML = detailState.comments.map(commentMarkup).join('');
  } catch (error) {
    detailElements.commentsList.innerHTML = `
      <article class="comment-empty">
        <p>${error.message}</p>
      </article>
    `;
  }
}

async function loadProduct() {
  const productId = getProductIdFromUrl();
  if (!productId) {
    throw new Error('No se encontro el producto solicitado.');
  }

  const data = await fetchJson(`/api/products/${encodeURIComponent(productId)}`);
  detailState.product = data.product;
  detailState.related = data.related || [];
  detailState.selectedImage = (detailState.product.images && detailState.product.images[0]) || detailState.product.image;
  detailState.selectedSku = detailState.product.variants[0]?.sku || '';
  renderProduct();
  await loadComments();
}

async function toggleFavorite() {
  if (!detailState.user) {
    const redirect = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.href = `/login.html?redirect=${redirect}`;
    return;
  }

  const productId = Number(detailState.product.productId);
  const isFavorite = detailState.favoriteIds.has(productId);

  if (isFavorite) {
    await fetchJson(`/api/favorites/${encodeURIComponent(productId)}`, { method: 'DELETE' });
    detailState.favoriteIds.delete(productId);
  } else {
    await fetchJson(`/api/favorites/${encodeURIComponent(productId)}`, { method: 'POST' });
    detailState.favoriteIds.add(productId);
  }

  setFavoriteButton();
}

function addCurrentVariantToCart() {
  const variant = getSelectedVariant();
  if (!variant || !window.vicioCart) return;

  window.vicioCart.addItem({
    productId: detailState.product.productId,
    sku: variant.sku,
    product: detailState.product.name,
    image: detailState.product.image,
    category: detailState.product.category,
    size: variant.size,
    color: variant.color,
    price: variant.price,
    quantity: 1
  });

  updateCartBadge();
  detailElements.actionFeedback.textContent = 'La variante se agrego al carrito.';
}

if (detailElements.variantSelect) {
  detailElements.variantSelect.addEventListener('change', (event) => {
    detailState.selectedSku = event.target.value;
    updateSelectedVariantUI();
  });
}

if (detailElements.gallery) {
  detailElements.gallery.addEventListener('click', (event) => {
    const thumb = event.target.closest('[data-image]');
    if (!thumb) return;

    detailState.selectedImage = thumb.dataset.image;
    renderGallery();
  });
}

if (detailElements.variantList) {
  detailElements.variantList.addEventListener('click', (event) => {
    const button = event.target.closest('[data-select-sku]');
    if (!button) return;

    detailState.selectedSku = button.dataset.selectSku;
    updateSelectedVariantUI();
  });
}

if (detailElements.favoriteButton) {
  detailElements.favoriteButton.addEventListener('click', async () => {
    try {
      await toggleFavorite();
    } catch (error) {
      detailElements.actionFeedback.textContent = error.message;
    }
  });
}

if (detailElements.addCartButton) {
  detailElements.addCartButton.addEventListener('click', addCurrentVariantToCart);
}

if (detailElements.commentFormShell) {
  detailElements.commentFormShell.addEventListener('submit', async (event) => {
    const form = event.target.closest('#product-comment-form');
    if (!form || !detailState.product) return;

    event.preventDefault();

    const feedback = document.getElementById('product-comment-feedback');
    const rating = document.getElementById('product-comment-rating');
    const comment = document.getElementById('product-comment-input');
    if (!feedback || !rating || !comment) return;

    feedback.textContent = 'Publicando...';

    try {
      const data = await fetchJson(`/api/products/${encodeURIComponent(detailState.product.productId)}/comments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          rating: rating.value,
          comment: comment.value
        })
      });

      comment.value = '';
      rating.value = '5';
      feedback.textContent = data.message;
      await loadComments();
      renderProduct();
    } catch (error) {
      feedback.textContent = error.message;
    }
  });
}

window.addEventListener('vicio-cart-updated', updateCartBadge);

async function bootstrapProductDetail() {
  try {
    await loadSession();
    await loadFavorites();
    await loadProduct();
    updateCartBadge();
  } catch (error) {
    detailElements.loading.classList.remove('admin-hidden');
    detailElements.loading.innerHTML = `
      <h1>No se pudo abrir esta pieza</h1>
      <p>${error.message}</p>
    `;
    detailElements.productCard.classList.add('admin-hidden');
  }
}

bootstrapProductDetail();
