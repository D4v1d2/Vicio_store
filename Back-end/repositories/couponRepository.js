const { query } = require('../db/client');

async function findActiveCouponByCode(code) {
  const result = await query(
    `
      SELECT
        cupon_id AS id,
        codigo AS code,
        COALESCE(descuento_porcentaje, 0) AS "discountPercentage"
      FROM cupones
      WHERE LOWER(codigo) = LOWER($1)
        AND activo = TRUE
        AND (fecha_expiracion IS NULL OR fecha_expiracion > CURRENT_TIMESTAMP)
      LIMIT 1
    `,
    [code]
  );

  return result.rows[0] || null;
}

module.exports = {
  findActiveCouponByCode
};
