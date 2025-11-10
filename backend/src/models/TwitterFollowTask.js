const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const TwitterFollowTask = sequelize.define('TwitterFollowTask', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: 'user_id',
      references: {
        model: 'users',
        key: 'id'
      }
    },
    twitterAccountId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: 'twitter_account_id',
      references: {
        model: 'twitter_accounts',
        key: 'id'
      }
    },
    completed: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      field: 'completed'
    },
    verificationStartedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'verification_started_at'
    },
    completedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'completed_at'
    },
    createdAt: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
      field: 'created_at'
    }
  }, {
    tableName: 'twitter_follow_tasks',
    timestamps: false,
    underscored: true
  });

  return TwitterFollowTask;
};
