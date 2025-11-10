const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  console.log('Initializing TwitterLikePost model...');
  
  const TwitterLikePost = sequelize.define('TwitterLikePost', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    tweetUrl: {
      type: DataTypes.STRING,
      allowNull: false,
      field: 'tweet_url'
    },
    displayName: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: 'Like and Repost Tweet',
      field: 'display_name'
    },
    xpReward: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 50,
      field: 'xp_reward'
    },
    active: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true
    }
  }, {
    tableName: 'twitter_like_posts',
    underscored: true
  });

  console.log('TwitterLikePost model initialized successfully');
  
  return TwitterLikePost;
};
