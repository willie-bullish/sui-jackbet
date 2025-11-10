const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const User = sequelize.define('User', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    walletAddress: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      field: 'wallet_address'
    },
    username: {
      type: DataTypes.STRING,
      allowNull: true
    },
    email: {
      type: DataTypes.STRING,
      allowNull: true
    },
    xp: {
      type: DataTypes.INTEGER,
      defaultValue: 0
    },
    position: {
      type: DataTypes.INTEGER,
      defaultValue: 0
    },
    referralCode: {
      type: DataTypes.STRING,
      allowNull: true,
      field: 'referral_code'
    },
    suiBalance: {
      type: DataTypes.STRING,
      defaultValue: '0',
      field: 'sui_balance'
    },
    suijackBalance: {
      type: DataTypes.STRING,
      defaultValue: '0',
      field: 'suijack_balance'
    },
    twitterUsername: {
      type: DataTypes.STRING,
      allowNull: true,
      field: 'twitter_username'
    },
    twitterId: {
      type: DataTypes.STRING,
      allowNull: true,
      field: 'twitter_id'
    },
    discordUsername: {
      type: DataTypes.STRING,
      allowNull: true,
      field: 'discord_username'
    },
    discordId: {
      type: DataTypes.STRING,
      allowNull: true,
      field: 'discord_id'
    },
    telegramUsername: {
      type: DataTypes.STRING,
      allowNull: true,
      field: 'telegram_username'
    },
    telegramId: {
      type: DataTypes.STRING,
      allowNull: true,
      field: 'telegram_id'
    },
    gmailConnected: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      field: 'gmail_connected'
    },
    gmailAccessToken: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: 'gmail_access_token'
    },
    gmailRefreshToken: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: 'gmail_refresh_token'
    },
    lastDailyCheckin: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'last_daily_checkin'
    },
    isAdmin: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      field: 'is_admin'
    },
    disabled: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      field: 'disabled'
    },
    createdAt: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
      field: 'created_at'
    }
  }, {
    tableName: 'users',
    timestamps: false,
    underscored: true
  });

  User.associate = (models) => {
    User.hasMany(models.Task, {
      foreignKey: 'user_id',
      as: 'tasks'
    });
  };

  return User;
};
