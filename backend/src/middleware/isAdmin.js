const { User } = require('../models');

// Middleware to check if user is admin
const isAdmin = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.user.id);
    if (user && user.isAdmin) {
      next();
    } else {
      res.status(403).json({ error: 'Unauthorized: Admin access required' });
    }
  } catch (error) {
    console.error('Error checking admin status:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

module.exports = isAdmin;
