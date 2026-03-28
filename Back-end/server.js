require('./config/env');

const fs = require('fs');
const path = require('path');
const express = require('express');
const session = require('express-session');

const { getEnv } = require('./config/env');
const { logger } = require('./config/logger');
const { getSessionUser } = require('./services/authService');
const authRoutes = require('./routes/api/auth');
const adminCatalogRoutes = require('./routes/api/adminCatalog');
const addressesRoutes = require('./routes/api/addresses');
const favoritesRoutes = require('./routes/api/favorites');
const orderRoutes = require('./routes/api/orders');
const productCommentsRoutes = require('./routes/api/productComments');
const storefrontRoutes = require('./routes/api/storefront');
const { requestTracker } = require('./middlewares/requestTracker');
const { notFoundHandler, errorHandler } = require('./middlewares/errorHandler');
const { BACKEND_DIR, sendErrorHTML } = require('./utils/http');

const app = express();
const PORT = Number(getEnv('PORT', 3000));
const isProd = process.env.NODE_ENV === 'production';

const FRONTEND_DIR = path.join(BACKEND_DIR, '..', 'Front-end');
const PUBLIC_DIR = path.join(BACKEND_DIR, 'public');
const UPLOADS_DIR = path.join(BACKEND_DIR, 'uploads');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

app.set('view engine', 'ejs');
app.set('views', path.join(BACKEND_DIR, 'views'));
app.disable('x-powered-by');

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(
  session({
    secret: getEnv('SESSION_SECRET', 'viciostore_session_secret'),
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: isProd
    }
  })
);

app.use(requestTracker);

app.get('/admin.html', async (req, res, next) => {
  try {
    if (!req.session?.userId) {
      return res.redirect(`/login.html?redirect=${encodeURIComponent('/admin.html')}`);
    }

    const user = await getSessionUser(req.session.userId);
    if (!user) {
      return res.redirect(`/login.html?redirect=${encodeURIComponent('/admin.html')}`);
    }

    if (!user.isAdmin) {
      return sendErrorHTML(res, 403, '403.html');
    }

    return res.sendFile(path.join(FRONTEND_DIR, 'admin.html'));
  } catch (error) {
    return next(error);
  }
});

app.use(express.static(FRONTEND_DIR));
app.use('/public', express.static(PUBLIC_DIR));
app.use('/uploads', express.static(UPLOADS_DIR));

app.get('/v/status', (req, res) => {
  res.render('home', {
    title: 'Estado de Vicio Store',
    message: 'El backend Express esta listo, con logging, sesiones, errores HTML y rutas API.'
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/admin', adminCatalogRoutes);
app.use('/api/addresses', addressesRoutes);
app.use('/api/favorites', favoritesRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/products', productCommentsRoutes);
app.use('/api', storefrontRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

function startServer(port = PORT) {
  const server = app.listen(port, () => {
    logger.info('Vicio Store backend started', {
      port,
      frontendDir: FRONTEND_DIR
    });

    console.log('\n=============================================');
    console.log(`Vicio Store corriendo en http://localhost:${port}`);
    console.log('=============================================\n');
  });

  server.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
      console.error(`El puerto ${port} ya esta en uso. Cierra la otra instancia o usa otro puerto, por ejemplo: PORT=3001 node Back-end/server.js`);
      process.exit(1);
    }

    throw error;
  });

  return server;
}

if (require.main === module) {
  startServer();
}

module.exports = { app, startServer };
