const path = require('path');
const dotenv = require('dotenv');

dotenv.config({
  path: path.join(__dirname, '..', '..', '.env')
});

function getEnv(name, fallback = '') {
  return process.env[name] || fallback;
}

module.exports = { getEnv };
