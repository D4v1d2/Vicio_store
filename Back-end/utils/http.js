const path = require('path');

const BACKEND_DIR = path.join(__dirname, '..');
const ERRORS_DIR = path.join(BACKEND_DIR, 'public', 'errors');

function isApiRequest(req) {
  return req.originalUrl.startsWith('/api/');
}

function wantsHTML(req) {
  const accept = req.headers.accept || '';
  return accept.includes('text/html');
}

function sendErrorHTML(res, status, file) {
  return res.status(status).sendFile(path.join(ERRORS_DIR, file));
}

function mapPgError(err) {
  if (!err || !err.code) return null;

  const map = {
    '23505': { status: 409, page: '409.html', message: 'El registro ya existe.' },
    '23503': { status: 409, page: '409.html', message: 'La relacion solicitada no es valida.' },
    '23502': { status: 422, page: '422.html', message: 'Faltan campos obligatorios.' },
    '22P02': { status: 400, page: '400.html', message: 'Formato de dato invalido.' },
    '22001': { status: 422, page: '422.html', message: 'Uno de los valores es demasiado largo.' },
    '42P01': { status: 500, page: '500.html', message: 'Falta una tabla requerida en la base de datos.' }
  };

  return map[err.code] || { status: 500, page: '500.html', message: 'Error interno de base de datos.' };
}

module.exports = {
  BACKEND_DIR,
  ERRORS_DIR,
  isApiRequest,
  wantsHTML,
  sendErrorHTML,
  mapPgError
};
