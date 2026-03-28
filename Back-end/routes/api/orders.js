const express = require('express');
const { authRequired } = require('../../middlewares/authRequired');
const { getSessionUser } = require('../../services/authService');
const {
  buildOrderQuote,
  createBuyerOrder,
  createBuyerExternalCheckout,
  getBuyerOrders,
  listPaymentMethods
} = require('../../services/orderService');

const router = express.Router();

router.get('/my', authRequired, async (req, res, next) => {
  try {
    const orders = await getBuyerOrders(req.session.userId);
    res.json({
      ok: true,
      orders
    });
  } catch (error) {
    next(error);
  }
});

router.get('/payment-methods', authRequired, async (req, res, next) => {
  try {
    const paymentMethods = await listPaymentMethods();
    res.json({
      ok: true,
      paymentMethods
    });
  } catch (error) {
    next(error);
  }
});

router.post('/quote', authRequired, async (req, res, next) => {
  try {
    const { productId, sku, quantity, items, couponCode, paymentMethodId } = req.body;
    const quote = await buildOrderQuote({
      items,
      productId,
      sku,
      quantity,
      couponCode,
      paymentMethodId
    });

    res.json({
      ok: true,
      quote
    });
  } catch (error) {
    next(error);
  }
});

router.post('/', authRequired, async (req, res, next) => {
  try {
    const { productId, sku, quantity, items, couponCode, addressId, paymentMethodId } = req.body;
    const order = await createBuyerOrder({
      userId: req.session.userId,
      items,
      productId,
      sku,
      quantity,
      couponCode,
      addressId,
      paymentMethodId
    });

    res.status(201).json({
      ok: true,
      message: 'Pedido guardado correctamente en tu cuenta.',
      order
    });
  } catch (error) {
    next(error);
  }
});

router.post('/external-checkout', authRequired, async (req, res, next) => {
  try {
    const { productId, sku, quantity, items, couponCode, addressId, paymentMethodId, gatewayCode } = req.body;
    const buyer = await getSessionUser(req.session.userId);
    const origin = req.get('origin') || `${req.protocol}://${req.get('host')}`;
    const result = await createBuyerExternalCheckout({
      userId: req.session.userId,
      items,
      productId,
      sku,
      quantity,
      couponCode,
      addressId,
      paymentMethodId,
      gatewayCode,
      origin,
      buyer
    });

    res.status(201).json({
      ok: true,
      message: `Pedido ${result.order.reference} listo para continuar con ${result.checkout.providerName}.`,
      order: result.order,
      checkout: result.checkout
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
