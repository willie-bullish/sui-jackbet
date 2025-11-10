const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Referral = sequelize.define('Referral', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    referrerId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: 'The ID of the user who referred someone'
    },
    referredId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: 'The ID of the user who was referred'
    },
    referralCode: {
      type: DataTypes.STRING,
      allowNull: false,
      comment: 'The referral code that was used'
    },
    status: {
      type: DataTypes.ENUM('unverified', 'verified'),
      defaultValue: 'unverified',
      allowNull: false,
      comment: 'Status of the referral: unverified or verified'
    },
    xpAwarded: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      allowNull: false,
      comment: 'Whether XP has been awarded to the referrer'
    }
  }, {
    indexes: [
      {
        name: 'referrals_referrer_id_idx',
        fields: ['referrerId']
      },
      {
        name: 'referrals_referred_id_idx',
        fields: ['referredId']
      },
      {
        name: 'referrals_status_idx',
        fields: ['status']
      }
    ]
  });

  // Define associations
  Referral.associate = (models) => {
    // A referral belongs to a referrer (the user who referred someone)
    Referral.belongsTo(models.User, {
      foreignKey: 'referrerId',
      as: 'referrer'
    });

    // A referral belongs to a referred user (the user who was referred)
    Referral.belongsTo(models.User, {
      foreignKey: 'referredId',
      as: 'referred'
    });
  };

  return Referral;
};