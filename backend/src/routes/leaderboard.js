const express = require('express');
const router = express.Router();
const { User } = require('../models');
const { Op } = require('sequelize');
const authenticateToken = require('../middleware/auth');

// Get leaderboard
router.get('/', async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    const users = await User.findAndCountAll({
      attributes: ['id', 'username', 'xp', 'position'],
      order: [['xp', 'DESC']],
      limit,
      offset
    });

    res.json({
      users: users.rows,
      total: users.count,
      pages: Math.ceil(users.count / limit)
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Get user's position and nearby users
router.get('/position/:userId', async (req, res) => {
  try {
    const user = await User.findByPk(req.params.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Get 5 users above and below
    const nearbyUsers = await User.findAll({
      where: {
        [Op.or]: [
          { xp: { [Op.gt]: user.xp } },
          { xp: { [Op.lt]: user.xp } }
        ]
      },
      attributes: ['id', 'username', 'xp', 'position'],
      order: [['xp', 'DESC']],
      limit: 11 // Current user + 5 above + 5 below
    });

    res.json({
      currentPosition: user.position,
      nearbyUsers
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

module.exports = router;
