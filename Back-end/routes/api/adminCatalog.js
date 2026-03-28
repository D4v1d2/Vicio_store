const express = require('express');
const { adminRequired } = require('../../middlewares/adminRequired');
const {
  createCatalogCategory,
  createCatalogProduct,
  getAdminCatalogComments,
  getAdminCatalogData,
  removeAdminCatalogComment,
  removeCatalogVariant,
  updateCatalogProduct,
  updateCatalogVariant
} = require('../../services/adminCatalogService');

const router = express.Router();

router.get('/catalog', adminRequired, async (req, res, next) => {
  try {
    const catalog = await getAdminCatalogData();
    res.json({
      ok: true,
      catalog
    });
  } catch (error) {
    next(error);
  }
});

router.get('/comments', adminRequired, async (req, res, next) => {
  try {
    const payload = await getAdminCatalogComments();
    res.json({
      ok: true,
      total: payload.total,
      comments: payload.comments
    });
  } catch (error) {
    next(error);
  }
});

router.post('/categories', adminRequired, async (req, res, next) => {
  try {
    const category = await createCatalogCategory(req.body);
    res.status(201).json({
      ok: true,
      message: 'Categoria creada correctamente.',
      category
    });
  } catch (error) {
    next(error);
  }
});

router.post('/products', adminRequired, async (req, res, next) => {
  try {
    const result = await createCatalogProduct(req.body);
    res.status(201).json({
      ok: true,
      message: result.message,
      product: result.product
    });
  } catch (error) {
    next(error);
  }
});

router.patch('/products/:productId', adminRequired, async (req, res, next) => {
  try {
    const result = await updateCatalogProduct(req.params.productId, req.body);
    res.json({
      ok: true,
      message: result.message
    });
  } catch (error) {
    next(error);
  }
});

router.patch('/variants/:variantId', adminRequired, async (req, res, next) => {
  try {
    const result = await updateCatalogVariant({
      ...req.body,
      variantId: req.params.variantId
    });
    res.json({
      ok: true,
      message: result.message,
      variant: result.variant
    });
  } catch (error) {
    next(error);
  }
});

router.delete('/variants/:variantId', adminRequired, async (req, res, next) => {
  try {
    const result = await removeCatalogVariant(req.params.variantId);
    res.json({
      ok: true,
      message: result.message,
      variant: result.variant
    });
  } catch (error) {
    next(error);
  }
});

router.delete('/comments/:commentId', adminRequired, async (req, res, next) => {
  try {
    const result = await removeAdminCatalogComment(req.params.commentId);
    res.json({
      ok: true,
      message: result.message,
      comment: result.comment
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
