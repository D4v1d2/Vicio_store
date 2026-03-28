const { createComment, findProductById, listCommentsByProduct } = require('../repositories/productCommentsRepository');
const { findUserById } = require('../repositories/authRepository');

async function getProductComments(productId, currentUserId = null) {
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

  const comments = await listCommentsByProduct(safeProductId);
  const ratingCount = comments.length;
  const averageRating = ratingCount
    ? Number((comments.reduce((total, comment) => total + Number(comment.rating || 0), 0) / ratingCount).toFixed(1))
    : null;

  return {
    product,
    summary: {
      count: ratingCount,
      averageRating
    },
    comments: comments.map((comment) => ({
      ...comment,
      isOwner: currentUserId ? String(comment.userId) === String(currentUserId) : false
    }))
  };
}

async function addProductComment({ productId, userId, rating, comment }) {
  const safeProductId = Number(productId);
  const safeRating = Number(rating);
  const safeComment = String(comment || '').trim();

  if (!Number.isInteger(safeProductId) || safeProductId <= 0) {
    const error = new Error('Producto invalido.');
    error.status = 422;
    throw error;
  }

  if (!safeComment) {
    const error = new Error('Escribe un comentario antes de publicar.');
    error.status = 422;
    throw error;
  }

  if (!Number.isInteger(safeRating) || safeRating < 1 || safeRating > 5) {
    const error = new Error('Selecciona una calificacion valida entre 1 y 5 estrellas.');
    error.status = 422;
    throw error;
  }

  if (safeComment.length > 420) {
    const error = new Error('El comentario no puede superar los 420 caracteres.');
    error.status = 422;
    throw error;
  }

  const product = await findProductById(safeProductId);
  if (!product) {
    const error = new Error('Producto no encontrado.');
    error.status = 404;
    throw error;
  }

  const user = await findUserById(userId);
  if (!user) {
    const error = new Error('No se encontro la sesion del usuario.');
    error.status = 401;
    throw error;
  }

  const createdComment = await createComment({
    productId: safeProductId,
    userId,
    rating: safeRating,
    comment: safeComment
  });

  return {
    ...createdComment,
    author: [user.nombre, user.apellido].filter(Boolean).join(' ').trim() || user.email,
    userId: user.id,
    isOwner: true
  };
}

module.exports = {
  addProductComment,
  getProductComments
};
