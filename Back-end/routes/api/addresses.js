const express = require('express');
const { authRequired } = require('../../middlewares/authRequired');
const { createBuyerAddress, getBuyerAddresses, removeBuyerAddress } = require('../../services/addressService');

const router = express.Router();

router.get('/', authRequired, async (req, res, next) => {
  try {
    const addresses = await getBuyerAddresses(req.session.userId);
    res.json({
      ok: true,
      addresses
    });
  } catch (error) {
    next(error);
  }
});

router.post('/', authRequired, async (req, res, next) => {
  try {
    const address = await createBuyerAddress(req.session.userId, req.body);
    res.status(201).json({
      ok: true,
      message: 'Direccion guardada correctamente.',
      address
    });
  } catch (error) {
    next(error);
  }
});

router.delete('/:addressId', authRequired, async (req, res, next) => {
  try {
    const result = await removeBuyerAddress(req.session.userId, req.params.addressId);
    res.json({
      ok: true,
      message: 'Direccion eliminada correctamente.',
      addressId: result.id
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
