const crypto = require('crypto');
const { logger } = require('../config/logger');
const { sanitizeObject } = require('../utils/sanitize');

function requestTracker(req, res, next) {
  req.requestId = crypto.randomUUID();
  const startedAt = process.hrtime.bigint();
  res.setHeader('X-Request-Id', req.requestId);

  const rawIp = req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '';
  const ip = Array.isArray(rawIp) ? rawIp[0] : String(rawIp).split(',')[0].trim();

  logger.debug('Request started', {
    requestId: req.requestId,
    method: req.method,
    path: req.originalUrl,
    ip,
    userAgent: req.headers['user-agent'],
    body: ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) ? sanitizeObject(req.body) : undefined
  });

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
    const status = res.statusCode;
    const level = status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info';

    logger[level]('Request finished', {
      requestId: req.requestId,
      method: req.method,
      path: req.originalUrl,
      status,
      durationMs: Number(durationMs.toFixed(2)),
      ip,
      contentLength: res.getHeader('content-length') || 0
    });
  });

  next();
}

module.exports = { requestTracker };
