const express = require('express');
const { authRequired } = require('../../middlewares/authRequired');
const { addUserFavorite, listUserFavorites, removeUserFavorite } = require('../../services/favoritesService');

const router = express.Router();

router.get('/', authRequired, async (req, res, next) => {
  try {
    const productIds = await listUserFavorites(req.session.userId);
    res.json({
      ok: true,
      productIds
    });
  } catch (error) {
    next(error);
  }
});

router.post('/:productId', authRequired, async (req, res, next) => {
  try {
    const result = await addUserFavorite(req.session.userId, req.params.productId);
    res.status(201).json({
      ok: true,
      message: result.message,
      productId: result.productId
    });
  } catch (error) {
    next(error);
  }
});

router.delete('/:productId', authRequired, async (req, res, next) => {
  try {
    const result = await removeUserFavorite(req.session.userId, req.params.productId);
    res.json({
      ok: true,
      message: result.message,
      productId: result.productId
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
