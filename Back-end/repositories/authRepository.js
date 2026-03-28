const fs = require('fs/promises');
const path = require('path');
const { isDatabaseConfigured, isDatabaseRequired, query } = require('../db/client');

const STORAGE_DIR = path.join(__dirname, '..', 'storage');
const USERS_FILE = path.join(STORAGE_DIR, 'users.json');

async function ensureStorageFile() {
  await fs.mkdir(STORAGE_DIR, { recursive: true });

  try {
    await fs.access(USERS_FILE);
  } catch {
    await fs.writeFile(USERS_FILE, JSON.stringify({ users: [] }, null, 2));
  }
}

async function readUsersFile() {
  await ensureStorageFile();
  const raw = await fs.readFile(USERS_FILE, 'utf8');
  const parsed = JSON.parse(raw || '{"users":[]}');
  return Array.isArray(parsed.users) ? parsed.users : [];
}

async function writeUsersFile(users) {
  await ensureStorageFile();
  await fs.writeFile(USERS_FILE, JSON.stringify({ users }, null, 2));
}

async function ensureClientRole() {
  const existing = await query(
    `
      SELECT rol_id
      FROM roles
      WHERE nombre_rol = 'cliente'
      LIMIT 1
    `
  );

  if (existing.rows[0]) {
    return existing.rows[0].rol_id;
  }

  const inserted = await query(
    `
      INSERT INTO roles (nombre_rol)
      VALUES ('cliente')
      RETURNING rol_id
    `
  );

  return inserted.rows[0].rol_id;
}

async function findUserByEmail(email) {
  if (isDatabaseConfigured()) {
    const result = await query(
      `
        SELECT
          u.usuario_id AS id,
          u.email,
          u.password_hash AS "passwordHash",
          u.rol_id AS "roleId",
          COALESCE(r.nombre_rol, '') AS "roleName",
          COALESCE(p.nombre, '') AS nombre,
          COALESCE(p.apellido, '') AS apellido,
          COALESCE(p.telefono, '') AS telefono,
          COALESCE(TO_CHAR(p.fecha_nacimiento, 'YYYY-MM-DD'), '') AS "fechaNacimiento"
        FROM usuarios u
        LEFT JOIN roles r ON r.rol_id = u.rol_id
        LEFT JOIN perfiles p ON p.usuario_id = u.usuario_id
        WHERE LOWER(u.email) = LOWER($1)
        LIMIT 1
      `,
      [email]
    );

    return result.rows[0] || null;
  }

  if (isDatabaseRequired()) {
    const error = new Error('PostgreSQL es obligatorio para autenticacion, pero no esta configurado.');
    error.status = 503;
    throw error;
  }

  const users = await readUsersFile();
  return users.find((user) => user.email.toLowerCase() === email.toLowerCase()) || null;
}

async function findUserById(id) {
  if (isDatabaseConfigured()) {
    const result = await query(
      `
        SELECT
          u.usuario_id AS id,
          u.email,
          u.rol_id AS "roleId",
          COALESCE(r.nombre_rol, '') AS "roleName",
          COALESCE(p.nombre, '') AS nombre,
          COALESCE(p.apellido, '') AS apellido,
          COALESCE(p.telefono, '') AS telefono,
          COALESCE(TO_CHAR(p.fecha_nacimiento, 'YYYY-MM-DD'), '') AS "fechaNacimiento"
        FROM usuarios u
        LEFT JOIN roles r ON r.rol_id = u.rol_id
        LEFT JOIN perfiles p ON p.usuario_id = u.usuario_id
        WHERE u.usuario_id = $1
        LIMIT 1
      `,
      [id]
    );

    return result.rows[0] || null;
  }

  if (isDatabaseRequired()) {
    const error = new Error('PostgreSQL es obligatorio para autenticacion, pero no esta configurado.');
    error.status = 503;
    throw error;
  }

  const users = await readUsersFile();
  const user = users.find((entry) => String(entry.id) === String(id));
  if (!user) return null;

  const { passwordHash, ...safeUser } = user;
  return safeUser;
}

async function createUser({ email, passwordHash, nombre, apellido, telefono }) {
  if (isDatabaseConfigured()) {
    const roleId = await ensureClientRole();
    const insertedUser = await query(
      `
        INSERT INTO usuarios (email, password_hash, rol_id, activo)
        VALUES ($1, $2, $3, TRUE)
        RETURNING usuario_id AS id, email, rol_id AS "roleId"
      `,
      [email, passwordHash, roleId]
    );

    const user = insertedUser.rows[0];

    await query(
      `
        INSERT INTO perfiles (usuario_id, nombre, apellido, telefono)
        VALUES ($1, $2, $3, $4)
      `,
      [user.id, nombre || '', apellido || '', telefono || '']
    );

    return {
      ...user,
      roleName: 'cliente',
      nombre: nombre || '',
      apellido: apellido || '',
      telefono: telefono || '',
      fechaNacimiento: ''
    };
  }

  if (isDatabaseRequired()) {
    const error = new Error('PostgreSQL es obligatorio para registro, pero no esta configurado.');
    error.status = 503;
    throw error;
  }

  const users = await readUsersFile();
  const nextId = users.length ? Math.max(...users.map((user) => Number(user.id))) + 1 : 1;
  const newUser = {
    id: nextId,
    email,
    passwordHash,
    roleId: 2,
    roleName: 'cliente',
    nombre: nombre || '',
    apellido: apellido || '',
    telefono: telefono || '',
    fechaNacimiento: '',
    createdAt: new Date().toISOString()
  };

  users.push(newUser);
  await writeUsersFile(users);

  const { passwordHash: ignored, ...safeUser } = newUser;
  return safeUser;
}

async function updateUserProfile(userId, { nombre, apellido, telefono, fechaNacimiento }) {
  if (isDatabaseConfigured()) {
    const existingProfile = await query(
      `
        SELECT perfil_id AS id
        FROM perfiles
        WHERE usuario_id = $1
        ORDER BY perfil_id ASC
        LIMIT 1
      `,
      [userId]
    );

    if (existingProfile.rows[0]) {
      await query(
        `
          UPDATE perfiles
          SET
            nombre = $2,
            apellido = $3,
            telefono = $4,
            fecha_nacimiento = $5
          WHERE perfil_id = $1
        `,
        [
          existingProfile.rows[0].id,
          nombre || '',
          apellido || '',
          telefono || '',
          fechaNacimiento || null
        ]
      );
    } else {
      await query(
        `
          INSERT INTO perfiles (usuario_id, nombre, apellido, telefono, fecha_nacimiento)
          VALUES ($1, $2, $3, $4, $5)
        `,
        [userId, nombre || '', apellido || '', telefono || '', fechaNacimiento || null]
      );
    }

    return findUserById(userId);
  }

  if (isDatabaseRequired()) {
    const error = new Error('PostgreSQL es obligatorio para actualizar el perfil, pero no esta configurado.');
    error.status = 503;
    throw error;
  }

  const users = await readUsersFile();
  const index = users.findIndex((entry) => String(entry.id) === String(userId));

  if (index === -1) {
    return null;
  }

  users[index] = {
    ...users[index],
    nombre: nombre || '',
    apellido: apellido || '',
    telefono: telefono || '',
    fechaNacimiento: fechaNacimiento || ''
  };

  await writeUsersFile(users);

  const { passwordHash, ...safeUser } = users[index];
  return safeUser;
}

module.exports = {
  createUser,
  findUserByEmail,
  findUserById,
  updateUserProfile
};
