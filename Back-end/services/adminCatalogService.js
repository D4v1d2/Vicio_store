const {
  createCategory,
  createProductWithVariants,
  deleteComment,
  deleteVariant,
  getAdminCatalogSnapshot,
  listAdminComments,
  updateProduct,
  updateVariant
} = require('../repositories/adminCatalogRepository');
const { ensureCommentsTable } = require('../repositories/productCommentsRepository');

function normalizeText(value) {
  return String(value || '').trim();
}

function ensurePositiveInteger(value, message) {
  const safeValue = Number(value);
  if (!Number.isInteger(safeValue) || safeValue <= 0) {
    const error = new Error(message);
    error.status = 422;
    throw error;
  }

  return safeValue;
}

function normalizeVariants(rawVariants) {
  if (!Array.isArray(rawVariants) || !rawVariants.length) {
    const error = new Error('Agrega al menos una variante para publicar el producto.');
    error.status = 422;
    throw error;
  }

  return rawVariants.map((variant, index) => {
    const sku = normalizeText(variant.sku).toUpperCase();
    const size = normalizeText(variant.size);
    const color = normalizeText(variant.color);
    const price = Number(variant.price);
    const stock = Number(variant.stock);
    const stockMinimum = Number(variant.stockMinimum || 5);

    if (!sku || !size || !color) {
      const error = new Error(`La variante ${index + 1} necesita SKU, talla y color.`);
      error.status = 422;
      throw error;
    }

    if (!Number.isFinite(price) || price <= 0) {
      const error = new Error(`La variante ${index + 1} necesita un precio valido.`);
      error.status = 422;
      throw error;
    }

    if (!Number.isInteger(stock) || stock < 0) {
      const error = new Error(`La variante ${index + 1} necesita un stock valido.`);
      error.status = 422;
      throw error;
    }

    if (!Number.isInteger(stockMinimum) || stockMinimum < 0) {
      const error = new Error(`La variante ${index + 1} necesita un stock minimo valido.`);
      error.status = 422;
      throw error;
    }

    return {
      sku,
      size,
      color,
      price,
      stock,
      stockMinimum
    };
  });
}

function normalizeProductPayload(payload, { requireImage = false } = {}) {
  const categoryId = ensurePositiveInteger(payload.categoryId || payload.categoriaId, 'Selecciona una categoria valida.');
  const name = normalizeText(payload.name || payload.nombre);
  const description = normalizeText(payload.description || payload.descripcion);
  const care = normalizeText(payload.care || payload.cuidado);
  const material = normalizeText(payload.material);
  const imageUrl = payload.imageUrl === undefined ? undefined : normalizeText(payload.imageUrl || payload.imagenUrl);

  if (!name) {
    const error = new Error('El nombre del producto es obligatorio.');
    error.status = 422;
    throw error;
  }

  if (!description) {
    const error = new Error('Agrega una descripcion del producto.');
    error.status = 422;
    throw error;
  }

  if (requireImage && !imageUrl) {
    const error = new Error('Agrega una imagen principal del producto.');
    error.status = 422;
    throw error;
  }

  return {
    categoryId,
    name,
    description,
    care,
    material,
    imageUrl
  };
}

function normalizeVariantPayload(payload) {
  const variantId = ensurePositiveInteger(payload.variantId || payload.id, 'Variante invalida.');
  const size = normalizeText(payload.size);
  const color = normalizeText(payload.color);
  const price = Number(payload.price);
  const stock = Number(payload.stock);
  const stockMinimum = Number(payload.stockMinimum ?? 5);

  if (!size || !color) {
    const error = new Error('La variante necesita talla y color.');
    error.status = 422;
    throw error;
  }

  if (!Number.isFinite(price) || price <= 0) {
    const error = new Error('La variante necesita un precio valido.');
    error.status = 422;
    throw error;
  }

  if (!Number.isInteger(stock) || stock < 0) {
    const error = new Error('La variante necesita un stock valido.');
    error.status = 422;
    throw error;
  }

  if (!Number.isInteger(stockMinimum) || stockMinimum < 0) {
    const error = new Error('La variante necesita un stock minimo valido.');
    error.status = 422;
    throw error;
  }

  return {
    variantId,
    size,
    color,
    price,
    stock,
    stockMinimum
  };
}

async function getAdminCatalogData() {
  await ensureCommentsTable();
  const snapshot = await getAdminCatalogSnapshot();
  const comments = await listAdminComments();

  return {
    categories: snapshot.categories,
    warehouses: snapshot.warehouses,
    products: snapshot.products,
    comments,
    stats: {
      categories: snapshot.categories.length,
      products: snapshot.products.length,
      variants: snapshot.products.reduce((total, product) => total + Number(product.variantes || 0), 0),
      comments: comments.length
    }
  };
}

async function createCatalogCategory(payload) {
  const name = normalizeText(payload.nombre || payload.name);
  const description = normalizeText(payload.descripcion || payload.description);

  if (!name) {
    const error = new Error('El nombre de la categoria es obligatorio.');
    error.status = 422;
    throw error;
  }

  return createCategory({
    name,
    description
  });
}

async function createCatalogProduct(payload) {
  const productPayload = normalizeProductPayload(payload);
  const warehouseId = payload.warehouseId ? Number(payload.warehouseId) : null;
  const variants = normalizeVariants(payload.variants);

  const savedProduct = await createProductWithVariants({
    ...productPayload,
    variants,
    warehouseId
  });

  return {
    message: `Producto ${productPayload.name} publicado con ${savedProduct.variants.length} variante(s).`,
    product: savedProduct
  };
}

async function updateCatalogProduct(productId, payload) {
  const safeProductId = ensurePositiveInteger(productId, 'Producto invalido.');
  const productPayload = normalizeProductPayload(payload);

  await updateProduct({
    productId: safeProductId,
    ...productPayload
  });

  return {
    message: `Producto ${productPayload.name} actualizado correctamente.`
  };
}

async function updateCatalogVariant(payload) {
  const variantPayload = normalizeVariantPayload(payload);
  const updatedVariant = await updateVariant(variantPayload);

  return {
    message: `Variante ${variantPayload.size} / ${variantPayload.color} actualizada.`,
    variant: updatedVariant
  };
}

async function removeCatalogVariant(variantId) {
  const safeVariantId = ensurePositiveInteger(variantId, 'Variante invalida.');
  const removedVariant = await deleteVariant(safeVariantId);

  return {
    message: `La variante ${removedVariant.sku} se elimino correctamente.`,
    variant: removedVariant
  };
}

async function getAdminCatalogComments() {
  await ensureCommentsTable();
  const comments = await listAdminComments();
  return {
    comments,
    total: comments.length
  };
}

async function removeAdminCatalogComment(commentId) {
  const safeCommentId = ensurePositiveInteger(commentId, 'Comentario invalido.');
  const removedComment = await deleteComment(safeCommentId);

  if (!removedComment) {
    const error = new Error('Comentario no encontrado.');
    error.status = 404;
    throw error;
  }

  return {
    message: 'Comentario eliminado correctamente.',
    comment: removedComment
  };
}

module.exports = {
  createCatalogCategory,
  createCatalogProduct,
  getAdminCatalogComments,
  getAdminCatalogData,
  removeAdminCatalogComment,
  removeCatalogVariant,
  updateCatalogProduct,
  updateCatalogVariant
};
