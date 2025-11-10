const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const TwitterAccount = sequelize.define('TwitterAccount', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    username: {
      type: DataTypes.STRING,
      allowNull: false,
      field: 'username'
    },
    twitterId: {
      type: DataTypes.STRING,
      allowNull: false,
      field: 'twitter_id'
    },
    displayName: {
      type: DataTypes.STRING,
      allowNull: false,
      field: 'display_name'
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: 'description'
    },
    xpReward: {
      type: DataTypes.INTEGER,
      defaultValue: 50,
      field: 'xp_reward'
    },
    active: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      field: 'active'
    },
    createdAt: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
      field: 'created_at'
    }
  }, {
    tableName: 'twitter_accounts',
    timestamps: false,
    underscored: true
  });

  return TwitterAccount;
};
