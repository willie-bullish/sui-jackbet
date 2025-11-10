const { User } = require('../models');
const { Op } = require('sequelize');

const generateReferralCode = () => {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
};

const calculatePosition = async (userId) => {
  const users = await User.findAll({
    order: [['xp', 'DESC']],
    attributes: ['id', 'xp']
  });

  const userIndex = users.findIndex(user => user.id === userId);
  if (userIndex !== -1) {
    await User.update(
      { position: userIndex + 1 },
      { where: { id: userId } }
    );
  }
};

module.exports = {
  generateReferralCode,
  calculatePosition
};
