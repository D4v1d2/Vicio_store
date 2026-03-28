const { createAddress, deleteAddress, findAddressById, listAddressesByUser } = require('../repositories/addressRepository');

function normalize(payload) {
  return {
    streetLine: String(payload.streetLine || payload.calleNumero || '').trim(),
    city: String(payload.city || payload.ciudad || '').trim(),
    postalCode: String(payload.postalCode || payload.codigoPostal || '').trim(),
    references: String(payload.references || payload.referencias || '').trim()
  };
}

function validateAddress(payload) {
  if (!payload.streetLine) {
    const error = new Error('La calle y numero son obligatorios.');
    error.status = 422;
    throw error;
  }

  if (!payload.city) {
    const error = new Error('La ciudad es obligatoria.');
    error.status = 422;
    throw error;
  }

  if (!payload.postalCode) {
    const error = new Error('El codigo postal es obligatorio.');
    error.status = 422;
    throw error;
  }
}

async function getBuyerAddresses(userId) {
  return listAddressesByUser(userId);
}

async function createBuyerAddress(userId, payload) {
  const normalized = normalize(payload);
  validateAddress(normalized);
  return createAddress(userId, normalized);
}

async function removeBuyerAddress(userId, addressId) {
  const safeAddressId = Number(addressId);
  if (!Number.isInteger(safeAddressId) || safeAddressId <= 0) {
    const error = new Error('Direccion invalida.');
    error.status = 422;
    throw error;
  }

  const removed = await deleteAddress(userId, safeAddressId);
  if (!removed) {
    const error = new Error('No encontramos esa direccion en tu cuenta.');
    error.status = 404;
    throw error;
  }

  return { id: safeAddressId };
}

async function ensureBuyerAddress(userId, addressId, options = {}) {
  if (!addressId) {
    if (options.required) {
      const error = new Error('Selecciona una direccion para continuar.');
      error.status = 422;
      throw error;
    }

    return null;
  }

  const safeAddressId = Number(addressId);
  if (!Number.isInteger(safeAddressId) || safeAddressId <= 0) {
    const error = new Error('Direccion invalida.');
    error.status = 422;
    throw error;
  }

  const address = await findAddressById(userId, safeAddressId);
  if (!address) {
    const error = new Error('La direccion seleccionada no pertenece a tu cuenta.');
    error.status = 404;
    throw error;
  }

  return address;
}

module.exports = {
  createBuyerAddress,
  ensureBuyerAddress,
  getBuyerAddresses,
  removeBuyerAddress
};
