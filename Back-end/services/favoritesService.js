const { findProductById } = require('../repositories/productCommentsRepository');
const {
  addFavorite,
  ensureFavoritesTable,
  listFavoriteProductIdsByUser,
  removeFavorite
} = require('../repositories/favoritesRepository');

async function listUserFavorites(userId) {
  await ensureFavoritesTable();
  return listFavoriteProductIdsByUser(userId);
}

async function addUserFavorite(userId, productId) {
  const safeProductId = Number(productId);
  if (!Number.isInteger(safeProductId) || safeProductId <= 0) {
    const error = new Error('Producto invalido.');
    error.status = 422;
    throw error;
  }

  const product = await findProductById(safeProductId);
  if (!product) {
    const error = new Error('Producto no encontrado.');
    error.status = 404;
    throw error;
  }

  await addFavorite(userId, safeProductId);
  return {
    productId: safeProductId,
    message: 'Producto guardado en favoritos.'
  };
}

async function removeUserFavorite(userId, productId) {
  const safeProductId = Number(productId);
  if (!Number.isInteger(safeProductId) || safeProductId <= 0) {
    const error = new Error('Producto invalido.');
    error.status = 422;
    throw error;
  }

  await removeFavorite(userId, safeProductId);
  return {
    productId: safeProductId,
    message: 'Producto eliminado de favoritos.'
  };
}

module.exports = {
  addUserFavorite,
  listUserFavorites,
  removeUserFavorite
};
