CREATE TABLE IF NOT EXISTS roles (
    rol_id SERIAL PRIMARY KEY,
    nombre_rol VARCHAR(20) UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS usuarios (
    usuario_id SERIAL PRIMARY KEY,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    rol_id INTEGER REFERENCES roles(rol_id),
    activo BOOLEAN DEFAULT TRUE,
    ultimo_login TIMESTAMP
);

CREATE TABLE IF NOT EXISTS perfiles (
    perfil_id SERIAL PRIMARY KEY,
    usuario_id INTEGER REFERENCES usuarios(usuario_id) ON DELETE CASCADE,
    nombre VARCHAR(100),
    apellido VARCHAR(100),
    telefono VARCHAR(20),
    fecha_nacimiento DATE
);

CREATE TABLE IF NOT EXISTS categorias (
    categoria_id SERIAL PRIMARY KEY,
    nombre VARCHAR(50) NOT NULL,
    descripcion TEXT
);

CREATE TABLE IF NOT EXISTS productos (
    producto_id SERIAL PRIMARY KEY,
    categoria_id INTEGER REFERENCES categorias(categoria_id),
    nombre VARCHAR(150) NOT NULL,
    descripcion_larga TEXT,
    cuidado_prenda TEXT,
    material VARCHAR(100),
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS variantes (
    variante_id SERIAL PRIMARY KEY,
    producto_id INTEGER REFERENCES productos(producto_id),
    sku VARCHAR(50) UNIQUE NOT NULL,
    talla VARCHAR(10),
    color VARCHAR(30),
    precio_actual DECIMAL(10,2) NOT NULL,
    stock_minimo INTEGER DEFAULT 5
);

CREATE TABLE IF NOT EXISTS producto_imagenes (
    imagen_id SERIAL PRIMARY KEY,
    producto_id INTEGER REFERENCES productos(producto_id),
    url_imagen TEXT NOT NULL,
    es_portada BOOLEAN DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS almacenes (
    almacen_id SERIAL PRIMARY KEY,
    nombre_almacen VARCHAR(100),
    ubicacion TEXT
);

CREATE TABLE IF NOT EXISTS inventario (
    inventario_id SERIAL PRIMARY KEY,
    variante_id INTEGER REFERENCES variantes(variante_id),
    almacen_id INTEGER REFERENCES almacenes(almacen_id),
    cantidad_disponible INTEGER NOT NULL CHECK (cantidad_disponible >= 0)
);

CREATE TABLE IF NOT EXISTS movimientos_inventario (
    movimiento_id SERIAL PRIMARY KEY,
    variante_id INTEGER REFERENCES variantes(variante_id),
    tipo_movimiento VARCHAR(20),
    cantidad INTEGER,
    fecha_movimiento TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS direcciones (
    direccion_id SERIAL PRIMARY KEY,
    usuario_id INTEGER REFERENCES usuarios(usuario_id),
    calle_numero TEXT NOT NULL,
    ciudad VARCHAR(100),
    codigo_postal VARCHAR(10),
    referencias TEXT
);

CREATE TABLE IF NOT EXISTS metodos_pago (
    metodo_id SERIAL PRIMARY KEY,
    nombre_metodo VARCHAR(50)
);

CREATE TABLE IF NOT EXISTS pedidos (
    pedido_id SERIAL PRIMARY KEY,
    usuario_id INTEGER REFERENCES usuarios(usuario_id),
    direccion_id INTEGER REFERENCES direcciones(direccion_id),
    metodo_pago_id INTEGER REFERENCES metodos_pago(metodo_id),
    subtotal DECIMAL(10,2),
    costo_envio DECIMAL(10,2),
    total DECIMAL(10,2),
    estado_pedido VARCHAR(30) DEFAULT 'pendiente',
    fecha_pedido TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS pedido_items (
    item_id SERIAL PRIMARY KEY,
    pedido_id INTEGER REFERENCES pedidos(pedido_id),
    variante_id INTEGER REFERENCES variantes(variante_id),
    cantidad INTEGER NOT NULL,
    precio_unitario_momento DECIMAL(10,2) NOT NULL
);

CREATE TABLE IF NOT EXISTS envios (
    envio_id SERIAL PRIMARY KEY,
    pedido_id INTEGER REFERENCES pedidos(pedido_id),
    empresa_logistica VARCHAR(100),
    numero_guia VARCHAR(100) UNIQUE,
    url_rastreo TEXT,
    fecha_estimada DATE
);

CREATE TABLE IF NOT EXISTS cupones (
    cupon_id SERIAL PRIMARY KEY,
    codigo VARCHAR(20) UNIQUE,
    descuento_porcentaje INTEGER,
    fecha_expiracion TIMESTAMP,
    activo BOOLEAN DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS pedido_promociones (
    pedido_id INTEGER REFERENCES pedidos(pedido_id),
    cupon_id INTEGER REFERENCES cupones(cupon_id),
    PRIMARY KEY (pedido_id, cupon_id)
);

CREATE TABLE IF NOT EXISTS producto_comentarios (
    comentario_id SERIAL PRIMARY KEY,
    producto_id INTEGER REFERENCES productos(producto_id) ON DELETE CASCADE,
    usuario_id INTEGER REFERENCES usuarios(usuario_id) ON DELETE CASCADE,
    calificacion INTEGER NOT NULL DEFAULT 5 CHECK (calificacion BETWEEN 1 AND 5),
    comentario TEXT NOT NULL,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS favoritos (
    favorito_id SERIAL PRIMARY KEY,
    usuario_id INTEGER REFERENCES usuarios(usuario_id) ON DELETE CASCADE,
    producto_id INTEGER REFERENCES productos(producto_id) ON DELETE CASCADE,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (usuario_id, producto_id)
);
