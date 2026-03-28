const { logger } = require('../config/logger');
const { sanitizeObject } = require('../utils/sanitize');
const { isApiRequest, wantsHTML, sendErrorHTML, mapPgError } = require('../utils/http');

function notFoundHandler(req, res) {
  if (isApiRequest(req)) {
    if (wantsHTML(req)) {
      return sendErrorHTML(res, 404, '404.html');
    }

    return res.status(404).json({ ok: false, message: 'Endpoint de API no encontrado' });
  }

  return sendErrorHTML(res, 404, '404.html');
}

function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  const isProd = process.env.NODE_ENV === 'production';
  const pg = mapPgError(err);
  const status = pg?.status || err.status || 500;
  const pageByStatus = {
    400: '400.html',
    401: '401.html',
    403: '403.html',
    404: '404.html',
    409: '409.html',
    422: '422.html',
    500: '500.html'
  };
  const page = pg?.page || pageByStatus[status] || '500.html';
  const userMessage = pg?.message;

  logger.error('Unhandled error', {
    requestId: req.requestId,
    message: err.message,
    status,
    path: req.originalUrl,
    method: req.method,
    ip: req.headers['x-forwarded-for'] || req.socket?.remoteAddress,
    body: sanitizeObject(req.body),
    pgCode: err.code,
    pgConstraint: err.constraint,
    pgDetail: err.detail,
    stack: err.stack
  });

  if (isApiRequest(req)) {
    if (wantsHTML(req)) {
      if (!isProd) {
        res.set('X-Dev-Error', userMessage || err.message);
      }
      return sendErrorHTML(res, status, page);
    }

    if (!isProd) {
      return res.status(status).json({
        ok: false,
        status,
        error: userMessage || err.message || 'Error',
        pgCode: err.code,
        constraint: err.constraint,
        detail: err.detail,
        stack: err.stack
      });
    }

    return res.status(status).json({
      ok: false,
      status,
      error: userMessage || 'Algo salio mal en el servidor'
    });
  }

  if (!isProd) {
    res.set('X-Dev-Error', userMessage || err.message);
  }

  return sendErrorHTML(res, status, page);
}

module.exports = {
  notFoundHandler,
  errorHandler
};
