const express = require('express');
const { authRequired } = require('../../middlewares/authRequired');
const { addProductComment, getProductComments } = require('../../services/productCommentsService');
const { getStorefrontProductDetail } = require('../../services/storefrontService');

const router = express.Router();

router.get('/:productId', async (req, res, next) => {
  try {
    const payload = await getStorefrontProductDetail(req.params.productId);
    res.json({
      ok: true,
      product: payload.product,
      related: payload.related,
      meta: payload.meta
    });
  } catch (error) {
    next(error);
  }
});

router.get('/:productId/comments', async (req, res, next) => {
  try {
    const payload = await getProductComments(req.params.productId, req.session?.userId || null);
    res.json({
      ok: true,
      product: payload.product,
      summary: payload.summary,
      comments: payload.comments
    });
  } catch (error) {
    next(error);
  }
});

router.post('/:productId/comments', authRequired, async (req, res, next) => {
  try {
    const createdComment = await addProductComment({
      productId: req.params.productId,
      userId: req.session.userId,
      rating: req.body.rating,
      comment: req.body.comment
    });

    res.status(201).json({
      ok: true,
      message: 'Comentario publicado correctamente.',
      comment: createdComment
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
