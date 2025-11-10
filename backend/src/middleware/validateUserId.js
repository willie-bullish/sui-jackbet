const { User } = require('../models');

// Middleware to validate userId exists in the database
const validateUserId = async (req, res, next) => {
  try {
    // Get userId from request body or query params
    const userId = req.body.userId || req.query.userId;
    
    if (!userId) {
      return res.status(400).json({ error: 'userId is required' });
    }

    // Check if user exists
    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // User exists, proceed to next middleware
    next();
  } catch (error) {
    console.error('Error validating userId:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

module.exports = validateUserId;