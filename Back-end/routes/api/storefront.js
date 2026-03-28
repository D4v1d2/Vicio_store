const express = require('express');
const { testConnection, isDatabaseConfigured } = require('../../db/client');
const { getEnv } = require('../../config/env');
const { getStorefrontData } = require('../../services/storefrontService');

const router = express.Router();

router.get('/health', async (req, res, next) => {
  try {
    const storefront = await getStorefrontData();
    let database = {
      configured: isDatabaseConfigured(),
      connected: false
    };

    try {
      database = await testConnection();
    } catch (error) {
      database = {
        configured: isDatabaseConfigured(),
        connected: false,
        error: error.message
      };
    }

    res.json({
      ok: true,
      status: 'ok',
      dataSource: storefront.meta?.source || 'unknown',
      database
    });
  } catch (error) {
    next(error);
  }
});

router.get('/storefront', async (req, res, next) => {
  try {
    const storefront = await getStorefrontData();
    res.json(storefront);
  } catch (error) {
    next(error);
  }
});

router.get('/integrations/google-maps', (_req, res) => {
  const apiKey = getEnv('GOOGLE_MAPS_API_KEY', '').trim();

  res.json({
    ok: true,
    googleMaps: {
      enabled: Boolean(apiKey),
      apiKey: apiKey || null,
      requestedLanguage: 'es',
      requestedRegion: 'mx',
      includedRegionCodes: ['mx'],
      version: 'beta'
    }
  });
});

module.exports = router;
