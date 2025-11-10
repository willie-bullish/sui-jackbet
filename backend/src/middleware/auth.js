const jwt = require('jsonwebtoken');
const { JWT_SECRET, JWT_VERSION } = require('../config/jwt');
const { User } = require('../models');

const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }

  jwt.verify(token, JWT_SECRET, async (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid token' });
    }
    
    // Verify token version matches current version
    if (user.version !== JWT_VERSION) {
      return res.status(401).json({ error: 'Token version mismatch', code: 'VERSION_MISMATCH' });
    }
    
    // Check if user account is disabled
    try {
      const userRecord = await User.findByPk(user.id);
      if (userRecord && userRecord.disabled) {
        return res.status(403).json({ error: 'Account disabled' });
      }
    } catch (error) {
      console.error('Error checking account status:', error);
    }
    
    req.user = user;
    next();
  });
};

module.exports = authenticateToken;
