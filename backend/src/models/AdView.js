const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const AdView = sequelize.define('AdView', {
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
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
      field: 'created_at'
    }
  }, {
    tableName: 'ad_views',
    timestamps: false,
    underscored: true
  });

  return AdView;
}; 