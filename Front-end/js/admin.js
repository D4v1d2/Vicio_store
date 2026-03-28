const adminState = {
  categories: [],
  comments: [],
  products: [],
  selectedProductId: null,
  user: null,
  warehouses: []
};

const adminElements = {
  addVariantButton: document.getElementById('add-variant'),
  adminCategoryList: document.getElementById('admin-category-list'),
  adminCommentsList: document.getElementById('admin-comments-list'),
  adminCopy: document.getElementById('admin-copy'),
  adminEditorEmpty: document.getElementById('admin-editor-empty'),
  adminEditorShell: document.getElementById('admin-editor-shell'),
  adminProductGrid: document.getElementById('admin-product-grid'),
  adminSessionStatus: document.getElementById('admin-session-status'),
  adminStatGrid: document.getElementById('admin-stat-grid'),
  adminVariantEditor: document.getElementById('admin-variant-editor'),
  categoryFeedback: document.getElementById('category-feedback'),
  categoryForm: document.getElementById('category-form'),
  commentsFeedback: document.getElementById('comments-feedback'),
  editProductCare: document.getElementById('edit-product-care'),
  editProductCategory: document.getElementById('edit-product-category'),
  editProductDescription: document.getElementById('edit-product-description'),
  editProductImage: document.getElementById('edit-product-image'),
  editProductMaterial: document.getElementById('edit-product-material'),
  editProductName: document.getElementById('edit-product-name'),
  productCategory: document.getElementById('product-category'),
  productEditFeedback: document.getElementById('product-edit-feedback'),
  productEditForm: document.getElementById('product-edit-form'),
  productFeedback: document.getElementById('product-feedback'),
  productForm: document.getElementById('product-form'),
  productWarehouse: document.getElementById('product-warehouse'),
  variantEditorCount: document.getElementById('variant-editor-count'),
  variantEditFeedback: document.getElementById('variant-edit-feedback'),
  variantStack: document.getElementById('variant-stack')
};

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

async function fetchJson(url, options) {
  const response = await fetch(url, options);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || data.message || 'No se pudo completar la solicitud.');
  }

  return data;
}

function setFeedback(element, message, isError = false) {
  if (!element) return;
  element.textContent = message;
  element.classList.toggle('auth-feedback-error', Boolean(message) && isError);
  element.classList.toggle('auth-feedback-success', Boolean(message) && !isError);
}

function createVariantRow(values = {}) {
  const item = document.createElement('article');
  item.className = 'variant-row';
  item.innerHTML = `
    <label class="field">
      <span>SKU</span>
      <input name="sku" type="text" placeholder="MLC-BLK-S" value="${values.sku || ''}" required />
    </label>
    <label class="field">
      <span>Talla</span>
      <input name="size" type="text" placeholder="S" value="${values.size || ''}" required />
    </label>
    <label class="field">
      <span>Color</span>
      <input name="color" type="text" placeholder="Obsidian" value="${values.color || ''}" required />
    </label>
    <label class="field">
      <span>Precio</span>
      <input name="price" type="number" min="1" step="0.01" placeholder="1499" value="${values.price || ''}" required />
    </label>
    <label class="field">
      <span>Stock</span>
      <input name="stock" type="number" min="0" step="1" placeholder="8" value="${values.stock || ''}" required />
    </label>
    <label class="field">
      <span>Stock minimo</span>
      <input name="stockMinimum" type="number" min="0" step="1" placeholder="5" value="${values.stockMinimum || '5'}" required />
    </label>
    <button class="variant-remove" type="button">Quitar</button>
  `;

  const removeButton = item.querySelector('.variant-remove');
  removeButton.addEventListener('click', () => {
    if (adminElements.variantStack.children.length === 1) {
      setFeedback(adminElements.productFeedback, 'Debes dejar al menos una variante.', true);
      return;
    }

    item.remove();
  });

  adminElements.variantStack.appendChild(item);
}

function renderStats(stats) {
  adminElements.adminStatGrid.innerHTML = `
    <article class="stat-card fade-up">
      <strong>${stats.categories}</strong>
      <span>categorias activas</span>
    </article>
    <article class="stat-card fade-up">
      <strong>${stats.products}</strong>
      <span>productos cargados</span>
    </article>
    <article class="stat-card fade-up">
      <strong>${stats.variants}</strong>
      <span>variantes registradas</span>
    </article>
    <article class="stat-card fade-up">
      <strong>${stats.comments || 0}</strong>
      <span>comentarios moderables</span>
    </article>
  `;
}

function renderCategoryChips() {
  adminElements.adminCategoryList.innerHTML = adminState.categories
    .map((category) => `<span class="info-chip">${category.nombre}</span>`)
    .join('');
}

function renderSelectOptions() {
  const categoryOptions = adminState.categories.length
    ? adminState.categories.map((category) => `<option value="${category.id}">${category.nombre}</option>`).join('')
    : '<option value="">Primero crea una categoria</option>';

  adminElements.productCategory.innerHTML = categoryOptions;
  adminElements.editProductCategory.innerHTML = categoryOptions;

  adminElements.productWarehouse.innerHTML = adminState.warehouses.length
    ? adminState.warehouses.map((warehouse) => `<option value="${warehouse.id}">${warehouse.nombre}</option>`).join('')
    : '<option value="">Sin almacen</option>';
}

function renderProducts() {
  if (!adminState.products.length) {
    adminElements.adminProductGrid.innerHTML = `
      <article class="catalog-empty">
        <h3>Aun no hay productos</h3>
        <p>En cuanto publiques el primero, lo veras aqui junto con su stock base.</p>
      </article>
    `;
    return;
  }

  adminElements.adminProductGrid.innerHTML = adminState.products
    .map(
      (product) => `
        <article class="admin-product-card ${Number(adminState.selectedProductId) === Number(product.id) ? 'admin-product-card-active' : ''}">
          <div class="admin-product-media">
            ${
              product.imagen
                ? `<img src="${product.imagen}" alt="${product.nombre}" />`
                : '<div class="admin-product-placeholder">Sin imagen</div>'
            }
          </div>
          <div class="admin-product-copy">
            <div class="product-info-strip">
              <span class="info-chip">${product.categoria}</span>
              <span class="info-chip">Variantes: ${product.variantes}</span>
              <span class="info-chip">${product.rating_promedio ? `${product.rating_promedio} ★` : 'Sin rating'}</span>
            </div>
            <h3>${product.nombre}</h3>
            <p>Material: ${product.material || 'Pendiente'}</p>
            <div class="admin-product-meta">
              <strong>${formatCurrency(product.precio_desde)}</strong>
              <span>Stock total: ${product.stock_total}</span>
            </div>
            <div class="admin-product-actions">
              <button class="button button-secondary" type="button" data-action="edit-product" data-product-id="${product.id}">
                Editar
              </button>
              <span class="info-chip">${product.comentarios || 0} comentarios</span>
            </div>
          </div>
        </article>
      `
    )
    .join('');
}

function getSelectedProduct() {
  return adminState.products.find((product) => Number(product.id) === Number(adminState.selectedProductId)) || null;
}

function renderVariantEditor(product) {
  if (!product || !adminElements.adminVariantEditor) return;

  adminElements.variantEditorCount.textContent = `${product.variants.length} variante${product.variants.length === 1 ? '' : 's'}`;

  adminElements.adminVariantEditor.innerHTML = product.variants.length
    ? product.variants
        .map(
          (variant) => `
            <article class="admin-variant-card" data-variant-id="${variant.id}">
              <div class="admin-variant-grid">
                <label class="field">
                  <span>SKU</span>
                  <input type="text" value="${variant.sku}" disabled />
                </label>
                <label class="field">
                  <span>Talla</span>
                  <input name="size" type="text" value="${variant.size || ''}" required />
                </label>
                <label class="field">
                  <span>Color</span>
                  <input name="color" type="text" value="${variant.color || ''}" required />
                </label>
                <label class="field">
                  <span>Precio</span>
                  <input name="price" type="number" min="1" step="0.01" value="${variant.price}" required />
                </label>
                <label class="field">
                  <span>Stock total</span>
                  <input name="stock" type="number" min="0" step="1" value="${variant.stock}" required />
                </label>
                <label class="field">
                  <span>Stock minimo</span>
                  <input name="stockMinimum" type="number" min="0" step="1" value="${variant.stockMinimum}" required />
                </label>
              </div>
              <div class="admin-variant-actions">
                <button class="button button-secondary" type="button" data-action="save-variant" data-variant-id="${variant.id}">
                  Guardar variante
                </button>
                <button class="button button-secondary admin-danger-button" type="button" data-action="delete-variant" data-variant-id="${variant.id}">
                  Borrar variante
                </button>
              </div>
            </article>
          `
        )
        .join('')
    : `
        <article class="catalog-empty">
          <p>Este producto no tiene variantes cargadas.</p>
        </article>
      `;
}

function fillProductEditor(product) {
  if (!product) {
    adminElements.adminEditorEmpty.classList.remove('admin-hidden');
    adminElements.adminEditorShell.classList.add('admin-hidden');
    return;
  }

  adminElements.adminEditorEmpty.classList.add('admin-hidden');
  adminElements.adminEditorShell.classList.remove('admin-hidden');

  adminElements.editProductCategory.value = String(product.categoria_id || '');
  adminElements.editProductName.value = product.nombre || '';
  adminElements.editProductDescription.value = product.descripcion || '';
  adminElements.editProductImage.value = product.imagen || '';
  adminElements.editProductMaterial.value = product.material || '';
  adminElements.editProductCare.value = product.cuidado || '';

  renderVariantEditor(product);
}

function setSelectedProduct(productId) {
  adminState.selectedProductId = Number(productId);
  renderProducts();
  fillProductEditor(getSelectedProduct());
}

function renderComments() {
  if (!adminElements.adminCommentsList) return;

  if (!adminState.comments.length) {
    adminElements.adminCommentsList.innerHTML = `
      <article class="catalog-empty">
        <p>No hay comentarios para moderar todavia.</p>
      </article>
    `;
    return;
  }

  adminElements.adminCommentsList.innerHTML = adminState.comments
    .map(
      (comment) => `
        <article class="admin-comment-card">
          <div class="admin-comment-head">
            <div>
              <strong>${comment.author}</strong>
              <p>${comment.productName} · ${comment.rating} ★</p>
            </div>
            <span>${formatDate(comment.createdAt)}</span>
          </div>
          <p>${comment.comment}</p>
          <div class="admin-comment-actions">
            <button class="button button-secondary" type="button" data-action="focus-product" data-product-id="${comment.productId}">
              Ver producto
            </button>
            <button class="button button-secondary admin-danger-button" type="button" data-action="delete-comment" data-comment-id="${comment.id}">
              Eliminar comentario
            </button>
          </div>
        </article>
      `
    )
    .join('');
}

function collectVariants() {
  return Array.from(adminElements.variantStack.querySelectorAll('.variant-row')).map((row) => ({
    sku: row.querySelector('[name="sku"]').value,
    size: row.querySelector('[name="size"]').value,
    color: row.querySelector('[name="color"]').value,
    price: row.querySelector('[name="price"]').value,
    stock: row.querySelector('[name="stock"]').value,
    stockMinimum: row.querySelector('[name="stockMinimum"]').value
  }));
}

async function loadCatalog() {
  const data = await fetchJson('/api/admin/catalog');
  adminState.categories = data.catalog.categories || [];
  adminState.products = data.catalog.products || [];
  adminState.warehouses = data.catalog.warehouses || [];
  adminState.comments = data.catalog.comments || [];

  renderStats(data.catalog.stats || { categories: 0, products: 0, variants: 0, comments: 0 });
  renderCategoryChips();
  renderSelectOptions();
  renderProducts();
  renderComments();

  if (adminState.selectedProductId) {
    const selected = getSelectedProduct();
    if (selected) {
      fillProductEditor(selected);
    } else {
      adminState.selectedProductId = null;
      fillProductEditor(null);
    }
  } else {
    fillProductEditor(null);
  }
}

async function ensureAdminSession() {
  const session = await fetchJson('/api/auth/me');

  if (!session.authenticated) {
    const redirect = encodeURIComponent('/admin.html');
    window.location.href = `/login.html?redirect=${redirect}`;
    return false;
  }

  adminState.user = session.user;

  if (!session.user.isAdmin) {
    adminElements.adminSessionStatus.textContent = 'Sesion sin permisos admin';
    adminElements.adminCopy.textContent =
      'Tu cuenta inicio sesion, pero no tiene rol admin. Promuevela en PostgreSQL para poder cargar catalogo.';
    adminElements.categoryForm.querySelectorAll('input, textarea, button').forEach((element) => {
      element.disabled = true;
    });
    adminElements.productForm.querySelectorAll('input, textarea, select, button').forEach((element) => {
      element.disabled = true;
    });
    throw new Error('Solo una cuenta admin puede entrar a este panel.');
  }

  adminElements.adminSessionStatus.textContent = `Admin activa: ${session.user.nombre || session.user.email}`;
  adminElements.adminCopy.textContent =
    'Desde aqui puedes crear categorias, publicar productos completos, editar piezas existentes, ajustar stock y moderar comentarios.';

  return true;
}

if (adminElements.addVariantButton) {
  adminElements.addVariantButton.addEventListener('click', () => {
    createVariantRow();
  });
}

if (adminElements.categoryForm) {
  adminElements.categoryForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const formData = new FormData(adminElements.categoryForm);

    try {
      const result = await fetchJson('/api/admin/categories', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          nombre: formData.get('nombre'),
          descripcion: formData.get('descripcion')
        })
      });

      setFeedback(adminElements.categoryFeedback, result.message, false);
      adminElements.categoryForm.reset();
      await loadCatalog();
    } catch (error) {
      setFeedback(adminElements.categoryFeedback, error.message, true);
    }
  });
}

if (adminElements.productForm) {
  adminElements.productForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const formData = new FormData(adminElements.productForm);

    try {
      const result = await fetchJson('/api/admin/products', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          categoryId: formData.get('categoryId'),
          warehouseId: formData.get('warehouseId'),
          name: formData.get('name'),
          imageUrl: formData.get('imageUrl'),
          description: formData.get('description'),
          material: formData.get('material'),
          care: formData.get('care'),
          variants: collectVariants()
        })
      });

      setFeedback(adminElements.productFeedback, result.message, false);
      adminElements.productForm.reset();
      adminElements.variantStack.innerHTML = '';
      await loadCatalog();
      createVariantRow({ stockMinimum: 5 });
    } catch (error) {
      setFeedback(adminElements.productFeedback, error.message, true);
    }
  });
}

if (adminElements.adminProductGrid) {
  adminElements.adminProductGrid.addEventListener('click', (event) => {
    const editButton = event.target.closest('[data-action="edit-product"]');
    if (!editButton) return;

    setSelectedProduct(editButton.dataset.productId);
    adminElements.adminEditorShell.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

if (adminElements.productEditForm) {
  adminElements.productEditForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const selectedProduct = getSelectedProduct();
    if (!selectedProduct) return;

    try {
      const result = await fetchJson(`/api/admin/products/${encodeURIComponent(selectedProduct.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          categoryId: adminElements.editProductCategory.value,
          name: adminElements.editProductName.value,
          imageUrl: adminElements.editProductImage.value,
          description: adminElements.editProductDescription.value,
          material: adminElements.editProductMaterial.value,
          care: adminElements.editProductCare.value
        })
      });

      setFeedback(adminElements.productEditFeedback, result.message, false);
      await loadCatalog();
      setSelectedProduct(selectedProduct.id);
    } catch (error) {
      setFeedback(adminElements.productEditFeedback, error.message, true);
    }
  });
}

if (adminElements.adminVariantEditor) {
  adminElements.adminVariantEditor.addEventListener('click', async (event) => {
    const card = event.target.closest('.admin-variant-card');
    if (!card) return;

    const variantId = card.dataset.variantId;
    const size = card.querySelector('[name="size"]').value;
    const color = card.querySelector('[name="color"]').value;
    const price = card.querySelector('[name="price"]').value;
    const stock = card.querySelector('[name="stock"]').value;
    const stockMinimum = card.querySelector('[name="stockMinimum"]').value;

    const saveButton = event.target.closest('[data-action="save-variant"]');
    if (saveButton) {
      try {
        const result = await fetchJson(`/api/admin/variants/${encodeURIComponent(variantId)}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            size,
            color,
            price,
            stock,
            stockMinimum
          })
        });

        setFeedback(adminElements.variantEditFeedback, result.message, false);
        await loadCatalog();
        if (adminState.selectedProductId) {
          setSelectedProduct(adminState.selectedProductId);
        }
      } catch (error) {
        setFeedback(adminElements.variantEditFeedback, error.message, true);
      }
      return;
    }

    const deleteButton = event.target.closest('[data-action="delete-variant"]');
    if (!deleteButton) return;

    if (!window.confirm('Esta accion eliminara la variante seleccionada. Deseas continuar?')) {
      return;
    }

    try {
      const result = await fetchJson(`/api/admin/variants/${encodeURIComponent(variantId)}`, {
        method: 'DELETE'
      });

      setFeedback(adminElements.variantEditFeedback, result.message, false);
      await loadCatalog();
      if (adminState.selectedProductId) {
        setSelectedProduct(adminState.selectedProductId);
      }
    } catch (error) {
      setFeedback(adminElements.variantEditFeedback, error.message, true);
    }
  });
}

if (adminElements.adminCommentsList) {
  adminElements.adminCommentsList.addEventListener('click', async (event) => {
    const focusButton = event.target.closest('[data-action="focus-product"]');
    if (focusButton) {
      setSelectedProduct(focusButton.dataset.productId);
      adminElements.adminEditorShell.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    const deleteButton = event.target.closest('[data-action="delete-comment"]');
    if (!deleteButton) return;

    if (!window.confirm('Se eliminara este comentario del storefront. Continuar?')) {
      return;
    }

    try {
      const result = await fetchJson(`/api/admin/comments/${encodeURIComponent(deleteButton.dataset.commentId)}`, {
        method: 'DELETE'
      });

      setFeedback(adminElements.commentsFeedback, result.message, false);
      await loadCatalog();
    } catch (error) {
      setFeedback(adminElements.commentsFeedback, error.message, true);
    }
  });
}

async function bootstrapAdmin() {
  try {
    const isAllowed = await ensureAdminSession();
    if (!isAllowed) return;

    createVariantRow({ stockMinimum: 5 });
    await loadCatalog();
  } catch (error) {
    if (!adminElements.adminProductGrid.innerHTML) {
      adminElements.adminProductGrid.innerHTML = `
        <article class="catalog-empty">
          <h3>Acceso restringido</h3>
          <p>${error.message}</p>
        </article>
      `;
    }
  }
}

bootstrapAdmin();
