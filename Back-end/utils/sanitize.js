const SENSITIVE_KEYS = new Set([
  'password',
  'passwordn',
  'passwordconfirm',
  'password_hash',
  'currentpassword',
  'newpassword',
  'confirmpassword',
  'token',
  'authorization',
  'session_secret'
]);

function sanitizeObject(value, depth = 0) {
  if (depth > 3) return '[MaxDepth]';
  if (value == null) return value;

  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeObject(entry, depth + 1));
  }

  if (typeof value === 'object') {
    const out = {};
    for (const [key, entry] of Object.entries(value)) {
      if (SENSITIVE_KEYS.has(String(key).toLowerCase())) {
        out[key] = '[REDACTED]';
      } else if (typeof entry === 'string' && entry.length > 300) {
        out[key] = `${entry.slice(0, 300)}...[TRUNCATED]`;
      } else {
        out[key] = sanitizeObject(entry, depth + 1);
      }
    }
    return out;
  }

  return value;
}

module.exports = { sanitizeObject };
