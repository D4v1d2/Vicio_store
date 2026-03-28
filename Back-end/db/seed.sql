INSERT INTO roles (nombre_rol)
VALUES
  ('admin'),
  ('cliente'),
  ('almacen'),
  ('soporte')
ON CONFLICT (nombre_rol) DO NOTHING;

INSERT INTO metodos_pago (nombre_metodo)
VALUES
  ('Tarjeta'),
  ('PayPal'),
  ('Transferencia')
ON CONFLICT DO NOTHING;

INSERT INTO almacenes (nombre_almacen, ubicacion)
SELECT 'Central Night Hub', 'Ciudad de Mexico'
WHERE NOT EXISTS (
  SELECT 1 FROM almacenes WHERE nombre_almacen = 'Central Night Hub'
);

INSERT INTO categorias (nombre, descripcion)
SELECT 'Bodies', 'Bodies de encaje, mesh y cortes ceñidos.'
WHERE NOT EXISTS (
  SELECT 1 FROM categorias WHERE nombre = 'Bodies'
);

INSERT INTO categorias (nombre, descripcion)
SELECT 'Lingerie Sets', 'Conjuntos de bra, panty y liguero para noches largas.'
WHERE NOT EXISTS (
  SELECT 1 FROM categorias WHERE nombre = 'Lingerie Sets'
);

INSERT INTO categorias (nombre, descripcion)
SELECT 'Corseteria', 'Corsets y bustiers para marcar silueta.'
WHERE NOT EXISTS (
  SELECT 1 FROM categorias WHERE nombre = 'Corseteria'
);

INSERT INTO categorias (nombre, descripcion)
SELECT 'Nightwear', 'Batas, vestidos satinados y piezas para after dark.'
WHERE NOT EXISTS (
  SELECT 1 FROM categorias WHERE nombre = 'Nightwear'
);

INSERT INTO productos (categoria_id, nombre, descripcion_larga, cuidado_prenda, material)
SELECT
  c.categoria_id,
  'Velvet Temptation Body',
  'Body de mesh y encaje con paneles transluidos, escote profundo y ajuste sculpt.',
  'Lavar a mano con agua fria y secar en plano para proteger el encaje.',
  'Encaje suave, mesh elastico y velvet stretch'
FROM categorias c
WHERE c.nombre = 'Bodies'
  AND NOT EXISTS (
    SELECT 1 FROM productos WHERE nombre = 'Velvet Temptation Body'
  );

INSERT INTO variantes (producto_id, sku, talla, color, precio_actual, stock_minimo)
SELECT p.producto_id, 'VV-BLK-S', 'S', 'Obsidian', 1299, 5
FROM productos p
WHERE p.nombre = 'Velvet Temptation Body'
  AND NOT EXISTS (
    SELECT 1 FROM variantes WHERE sku = 'VV-BLK-S'
  );

INSERT INTO variantes (producto_id, sku, talla, color, precio_actual, stock_minimo)
SELECT p.producto_id, 'VV-BLK-M', 'M', 'Obsidian', 1299, 5
FROM productos p
WHERE p.nombre = 'Velvet Temptation Body'
  AND NOT EXISTS (
    SELECT 1 FROM variantes WHERE sku = 'VV-BLK-M'
  );

INSERT INTO producto_imagenes (producto_id, url_imagen, es_portada)
SELECT
  p.producto_id,
  'https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=1200&q=80',
  TRUE
FROM productos p
WHERE p.nombre = 'Velvet Temptation Body'
  AND NOT EXISTS (
    SELECT 1 FROM producto_imagenes pi WHERE pi.producto_id = p.producto_id
  );

INSERT INTO inventario (variante_id, almacen_id, cantidad_disponible)
SELECT
  v.variante_id,
  a.almacen_id,
  8
FROM variantes v
CROSS JOIN almacenes a
WHERE v.sku = 'VV-BLK-S'
  AND a.nombre_almacen = 'Central Night Hub'
  AND NOT EXISTS (
    SELECT 1 FROM inventario i WHERE i.variante_id = v.variante_id AND i.almacen_id = a.almacen_id
  );

INSERT INTO inventario (variante_id, almacen_id, cantidad_disponible)
SELECT
  v.variante_id,
  a.almacen_id,
  5
FROM variantes v
CROSS JOIN almacenes a
WHERE v.sku = 'VV-BLK-M'
  AND a.nombre_almacen = 'Central Night Hub'
  AND NOT EXISTS (
    SELECT 1 FROM inventario i WHERE i.variante_id = v.variante_id AND i.almacen_id = a.almacen_id
  );

INSERT INTO cupones (codigo, descuento_porcentaje, fecha_expiracion, activo)
SELECT 'VELVET10', 10, CURRENT_TIMESTAMP + INTERVAL '90 days', TRUE
WHERE NOT EXISTS (
  SELECT 1 FROM cupones WHERE codigo = 'VELVET10'
);

INSERT INTO producto_comentarios (producto_id, usuario_id, calificacion, comentario, fecha_creacion)
SELECT
  p.producto_id,
  u.usuario_id,
  5,
  'El ajuste se siente premium y el encaje se ve aun mejor en persona.',
  CURRENT_TIMESTAMP - INTERVAL '7 days'
FROM productos p
CROSS JOIN usuarios u
WHERE p.nombre = 'Velvet Temptation Body'
  AND LOWER(u.email) = LOWER('dd6163678@gmail.com')
  AND NOT EXISTS (
    SELECT 1
    FROM producto_comentarios pc
    WHERE pc.producto_id = p.producto_id
      AND pc.usuario_id = u.usuario_id
  );
