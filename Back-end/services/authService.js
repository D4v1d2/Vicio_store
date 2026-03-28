const bcrypt = require('bcryptjs');
const { createUser, findUserByEmail, findUserById, updateUserProfile } = require('../repositories/authRepository');

function sanitizeUser(user) {
  if (!user) return null;

  return {
    id: user.id,
    email: user.email,
    nombre: user.nombre || '',
    apellido: user.apellido || '',
    telefono: user.telefono || '',
    fechaNacimiento: user.fechaNacimiento || '',
    roleId: user.roleId || null,
    roleName: user.roleName || '',
    isAdmin: user.roleName === 'admin'
  };
}

function buildDisplayName(user) {
  const fullName = [user.nombre, user.apellido].filter(Boolean).join(' ').trim();
  return fullName || user.email;
}

async function registerBuyer({ email, password, nombre, apellido, telefono }) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const normalizedPassword = String(password || '');

  if (!normalizedEmail || !normalizedPassword || !String(nombre || '').trim()) {
    const error = new Error('Nombre, email y password son obligatorios.');
    error.status = 422;
    throw error;
  }

  if (normalizedPassword.length < 6) {
    const error = new Error('La contrasena debe tener al menos 6 caracteres.');
    error.status = 422;
    throw error;
  }

  const existingUser = await findUserByEmail(normalizedEmail);
  if (existingUser) {
    const error = new Error('Ya existe una cuenta con ese email.');
    error.status = 409;
    throw error;
  }

  const passwordHash = await bcrypt.hash(normalizedPassword, 10);
  const user = await createUser({
    email: normalizedEmail,
    passwordHash,
    nombre: String(nombre || '').trim(),
    apellido: String(apellido || '').trim(),
    telefono: String(telefono || '').trim()
  });

  return {
    user: sanitizeUser(user),
    displayName: buildDisplayName(user)
  };
}

async function loginBuyer({ email, password }) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const normalizedPassword = String(password || '');

  if (!normalizedEmail || !normalizedPassword) {
    const error = new Error('Email y password son obligatorios.');
    error.status = 422;
    throw error;
  }

  const user = await findUserByEmail(normalizedEmail);
  if (!user || !user.passwordHash) {
    const error = new Error('Credenciales invalidas.');
    error.status = 401;
    throw error;
  }

  const isValidPassword = await bcrypt.compare(normalizedPassword, user.passwordHash);
  if (!isValidPassword) {
    const error = new Error('Credenciales invalidas.');
    error.status = 401;
    throw error;
  }

  return {
    user: sanitizeUser(user),
    displayName: buildDisplayName(user)
  };
}

async function getSessionUser(sessionUserId) {
  if (!sessionUserId) return null;
  const user = await findUserById(sessionUserId);
  return sanitizeUser(user);
}

async function updateBuyerProfile(sessionUserId, payload) {
  if (!sessionUserId) {
    const error = new Error('Debes iniciar sesion para editar tu perfil.');
    error.status = 401;
    throw error;
  }

  const nombre = String(payload.nombre || '').trim();
  const apellido = String(payload.apellido || '').trim();
  const telefono = String(payload.telefono || '').trim();
  const fechaNacimiento = String(payload.fechaNacimiento || '').trim();

  if (!nombre) {
    const error = new Error('El nombre es obligatorio.');
    error.status = 422;
    throw error;
  }

  if (telefono && telefono.length > 20) {
    const error = new Error('El telefono es demasiado largo.');
    error.status = 422;
    throw error;
  }

  if (fechaNacimiento && !/^\d{4}-\d{2}-\d{2}$/.test(fechaNacimiento)) {
    const error = new Error('La fecha de nacimiento debe usar formato YYYY-MM-DD.');
    error.status = 422;
    throw error;
  }

  const user = await updateUserProfile(sessionUserId, {
    nombre,
    apellido,
    telefono,
    fechaNacimiento
  });

  if (!user) {
    const error = new Error('No se encontro el perfil del usuario.');
    error.status = 404;
    throw error;
  }

  return sanitizeUser(user);
}

module.exports = {
  getSessionUser,
  loginBuyer,
  registerBuyer,
  updateBuyerProfile
};
