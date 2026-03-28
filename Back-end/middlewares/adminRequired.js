const { getSessionUser } = require('../services/authService');

async function adminRequired(req, res, next) {
  try {
    if (!req.session?.userId) {
      return res.status(401).json({
        ok: false,
        message: 'Debes iniciar sesion como admin para gestionar el catalogo.'
      });
    }

    const user = await getSessionUser(req.session.userId);
    if (!user) {
      return res.status(401).json({
        ok: false,
        message: 'Tu sesion no es valida. Inicia sesion nuevamente.'
      });
    }

    if (!user.isAdmin) {
      return res.status(403).json({
        ok: false,
        message: 'Solo una cuenta admin puede administrar el catalogo.'
      });
    }

    req.currentUser = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = { adminRequired };
