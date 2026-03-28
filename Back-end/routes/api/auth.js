const express = require('express');
const { authRequired } = require('../../middlewares/authRequired');
const { getSessionUser, loginBuyer, registerBuyer, updateBuyerProfile } = require('../../services/authService');

const router = express.Router();

router.get('/me', async (req, res, next) => {
  try {
    const user = await getSessionUser(req.session?.userId);
    res.json({
      ok: true,
      authenticated: Boolean(user),
      user
    });
  } catch (error) {
    next(error);
  }
});

router.post('/register', async (req, res, next) => {
  try {
    const result = await registerBuyer(req.body);
    req.session.userId = result.user.id;

    res.status(201).json({
      ok: true,
      message: `Cuenta creada. Bienvenida, ${result.displayName}.`,
      user: result.user
    });
  } catch (error) {
    next(error);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const result = await loginBuyer(req.body);
    req.session.userId = result.user.id;

    res.json({
      ok: true,
      message: `Sesion iniciada. Hola, ${result.displayName}.`,
      user: result.user
    });
  } catch (error) {
    next(error);
  }
});

router.patch('/profile', authRequired, async (req, res, next) => {
  try {
    const user = await updateBuyerProfile(req.session.userId, req.body);
    res.json({
      ok: true,
      message: 'Perfil actualizado correctamente.',
      user
    });
  } catch (error) {
    next(error);
  }
});

router.post('/logout', (req, res, next) => {
  req.session.destroy((error) => {
    if (error) {
      next(error);
      return;
    }

    res.clearCookie('connect.sid');
    res.json({
      ok: true,
      message: 'Sesion cerrada correctamente.'
    });
  });
});

module.exports = router;
