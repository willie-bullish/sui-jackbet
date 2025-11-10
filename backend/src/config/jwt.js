require('dotenv').config();

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key'; // In production, use a secure secret from env
const JWT_EXPIRES_IN = '1h'; // Token expires in 1 hour
const JWT_VERSION = process.env.JWT_VERSION || '1';

module.exports = {
  JWT_SECRET,
  JWT_EXPIRES_IN,
  JWT_VERSION
};
