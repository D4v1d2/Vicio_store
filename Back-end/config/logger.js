const fs = require('fs');
const path = require('path');
const winston = require('winston');

const BACKEND_DIR = path.join(__dirname, '..');
const LOGS_DIR = path.join(BACKEND_DIR, 'logs');
const isProd = process.env.NODE_ENV === 'production';

if (!fs.existsSync(LOGS_DIR)) {
  fs.mkdirSync(LOGS_DIR, { recursive: true });
}

const logger = winston.createLogger({
  level: isProd ? 'info' : 'debug',
  defaultMeta: { service: 'viciostore-backend' },
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({
      filename: path.join(LOGS_DIR, 'error.log'),
      level: 'error',
      maxsize: 5 * 1024 * 1024,
      maxFiles: 5
    }),
    new winston.transports.File({
      filename: path.join(LOGS_DIR, 'app.log'),
      maxsize: 10 * 1024 * 1024,
      maxFiles: 7
    })
  ]
});

if (!isProd) {
  logger.add(
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.timestamp(),
        winston.format.printf(({ level, message, timestamp, ...meta }) => {
          const extra = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
          return `${timestamp} [${level}] ${message}${extra}`;
        })
      )
    })
  );
}

module.exports = { logger, LOGS_DIR };
