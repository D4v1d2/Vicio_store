const fs = require('fs/promises');
const path = require('path');
const { isDatabaseConfigured, isDatabaseRequired, query } = require('../db/client');

const STORAGE_DIR = path.join(__dirname, '..', 'storage');
const ADDRESSES_FILE = path.join(STORAGE_DIR, 'addresses.json');

async function ensureAddressesFile() {
  await fs.mkdir(STORAGE_DIR, { recursive: true });

  try {
    await fs.access(ADDRESSES_FILE);
  } catch {
    await fs.writeFile(ADDRESSES_FILE, JSON.stringify({ addresses: [] }, null, 2));
  }
}

async function readAddressesFile() {
  await ensureAddressesFile();
  const raw = await fs.readFile(ADDRESSES_FILE, 'utf8');
  const parsed = JSON.parse(raw || '{"addresses":[]}');
  return Array.isArray(parsed.addresses) ? parsed.addresses : [];
}

async function writeAddressesFile(addresses) {
  await ensureAddressesFile();
  await fs.writeFile(ADDRESSES_FILE, JSON.stringify({ addresses }, null, 2));
}

async function listAddressesByUser(userId) {
  if (isDatabaseConfigured()) {
    const result = await query(
      `
        SELECT
          direccion_id AS id,
          usuario_id AS "userId",
          calle_numero AS "streetLine",
          COALESCE(ciudad, '') AS city,
          COALESCE(codigo_postal, '') AS "postalCode",
          COALESCE(referencias, '') AS references
        FROM direcciones
        WHERE usuario_id = $1
        ORDER BY direccion_id DESC
      `,
      [userId]
    );

    return result.rows;
  }

  if (isDatabaseRequired()) {
    const error = new Error('PostgreSQL es obligatorio para direcciones, pero no esta configurado.');
    error.status = 503;
    throw error;
  }

  const addresses = await readAddressesFile();
  return addresses
    .filter((address) => String(address.userId) === String(userId))
    .sort((a, b) => Number(b.id) - Number(a.id));
}

async function createAddress(userId, payload) {
  if (isDatabaseConfigured()) {
    const result = await query(
      `
        INSERT INTO direcciones (usuario_id, calle_numero, ciudad, codigo_postal, referencias)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING
          direccion_id AS id,
          usuario_id AS "userId",
          calle_numero AS "streetLine",
          COALESCE(ciudad, '') AS city,
          COALESCE(codigo_postal, '') AS "postalCode",
          COALESCE(referencias, '') AS references
      `,
      [userId, payload.streetLine, payload.city, payload.postalCode, payload.references]
    );

    return result.rows[0];
  }

  if (isDatabaseRequired()) {
    const error = new Error('PostgreSQL es obligatorio para direcciones, pero no esta configurado.');
    error.status = 503;
    throw error;
  }

  const addresses = await readAddressesFile();
  const nextId = addresses.length ? Math.max(...addresses.map((item) => Number(item.id))) + 1 : 1;
  const address = {
    id: nextId,
    userId,
    streetLine: payload.streetLine,
    city: payload.city,
    postalCode: payload.postalCode,
    references: payload.references
  };

  addresses.push(address);
  await writeAddressesFile(addresses);
  return address;
}

async function deleteAddress(userId, addressId) {
  if (isDatabaseConfigured()) {
    const result = await query(
      `
        DELETE FROM direcciones
        WHERE direccion_id = $1
          AND usuario_id = $2
        RETURNING direccion_id AS id
      `,
      [addressId, userId]
    );

    return Boolean(result.rows[0]);
  }

  if (isDatabaseRequired()) {
    const error = new Error('PostgreSQL es obligatorio para direcciones, pero no esta configurado.');
    error.status = 503;
    throw error;
  }

  const addresses = await readAddressesFile();
  const nextAddresses = addresses.filter(
    (address) => !(String(address.id) === String(addressId) && String(address.userId) === String(userId))
  );
  const removed = nextAddresses.length !== addresses.length;
  await writeAddressesFile(nextAddresses);
  return removed;
}

async function findAddressById(userId, addressId) {
  if (isDatabaseConfigured()) {
    const result = await query(
      `
        SELECT
          direccion_id AS id,
          usuario_id AS "userId",
          calle_numero AS "streetLine",
          COALESCE(ciudad, '') AS city,
          COALESCE(codigo_postal, '') AS "postalCode",
          COALESCE(referencias, '') AS references
        FROM direcciones
        WHERE direccion_id = $1
          AND usuario_id = $2
        LIMIT 1
      `,
      [addressId, userId]
    );

    return result.rows[0] || null;
  }

  if (isDatabaseRequired()) {
    const error = new Error('PostgreSQL es obligatorio para direcciones, pero no esta configurado.');
    error.status = 503;
    throw error;
  }

  const addresses = await readAddressesFile();
  return (
    addresses.find((address) => String(address.id) === String(addressId) && String(address.userId) === String(userId)) ||
    null
  );
}

module.exports = {
  createAddress,
  deleteAddress,
  findAddressById,
  listAddressesByUser
};
