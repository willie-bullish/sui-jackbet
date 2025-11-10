const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Task = sequelize.define('Task', {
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
    taskId: {
      type: DataTypes.STRING,
      allowNull: false,
      field: 'task_id'
    },
    type: {
      type: DataTypes.STRING,
      allowNull: false
    },
    xpReward: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: 'xp_reward'
    },
    completed: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false
    },
    nextClaimTime: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'next_claim_time'
    },
    platform: {
      type: DataTypes.STRING,
      allowNull: true
    },
    username: {
      type: DataTypes.STRING,
      allowNull: true
    },
    verificationCode: {
      type: DataTypes.STRING,
      allowNull: true,
      field: 'verification_code'
    },
    verificationStartedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'verification_started_at'
    }
  }, {
    tableName: 'tasks',
    timestamps: false,
    underscored: true
  });

  Task.associate = (models) => {
    Task.belongsTo(models.User, {
      foreignKey: 'user_id',
      as: 'user'
    });
  };

  return Task;
};
