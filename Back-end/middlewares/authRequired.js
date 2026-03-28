function authRequired(req, res, next) {
  if (!req.session?.userId) {
    return res.status(401).json({
      ok: false,
      message: 'Debes iniciar sesion para continuar con la compra.'
    });
  }

  return next();
}

module.exports = { authRequired };
