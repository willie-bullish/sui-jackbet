const { Sequelize } = require('sequelize');
require('dotenv').config();

console.log('Connecting to database with config:', {
  database: process.env.PG_DATABASE,
  username: process.env.PG_USER,
  host: process.env.PG_HOST,
  port: process.env.PG_PORT
});

const sequelize = new Sequelize(
  process.env.PG_DATABASE,
  process.env.PG_USER,
  process.env.PG_PASSWORD,
  {
    host: process.env.PG_HOST,
    port: process.env.PG_PORT,
    dialect: 'postgres',
    dialectOptions: {
      ssl: process.env.NODE_ENV === 'production'
    },
    logging: console.log
  }
);

// Test the connection
sequelize.authenticate()
  .then(() => {
    console.log('Database connection established successfully.');
  })
  .catch(err => {
    console.error('Unable to connect to the database:', err);
  });

// Import models
const User = require('./User');
const Task = require('./Task');
const Referral = require('./Referral');
const TwitterAccount = require('./TwitterAccount');
const TwitterFollowTask = require('./TwitterFollowTask');
const AppSetting = require('./appSetting');
const TwitterLikePost = require('./twitterLikePost');
const AdView = require('./AdView');

console.log('Initializing models...');

// Initialize models
const models = {
  User: User(sequelize),
  Task: Task(sequelize),
  Referral: Referral(sequelize),
  TwitterAccount: TwitterAccount(sequelize),
  TwitterFollowTask: TwitterFollowTask(sequelize),
  AppSetting: AppSetting(sequelize),
  TwitterLikePost: TwitterLikePost(sequelize),
  AdView: AdView(sequelize)
};

console.log('Models initialized:', Object.keys(models));

// Define relationships
models.User.hasMany(models.Task, { foreignKey: 'user_id' });
models.Task.belongsTo(models.User, { foreignKey: 'user_id' });

models.User.hasMany(models.Referral, { foreignKey: 'referrerId', as: 'referrals' });
models.User.hasOne(models.Referral, { foreignKey: 'referredId', as: 'referredBy' });
models.Referral.belongsTo(models.User, { foreignKey: 'referrerId', as: 'referrer' });
models.Referral.belongsTo(models.User, { foreignKey: 'referredId', as: 'referred' });

// Twitter follow relationships
models.TwitterAccount.hasMany(models.TwitterFollowTask, { foreignKey: 'twitter_account_id' });
models.TwitterFollowTask.belongsTo(models.TwitterAccount, { foreignKey: 'twitter_account_id' });
models.User.hasMany(models.TwitterFollowTask, { foreignKey: 'user_id' });
models.TwitterFollowTask.belongsTo(models.User, { foreignKey: 'user_id' });

models.User.hasMany(models.AdView, { foreignKey: 'user_id' });
models.AdView.belongsTo(models.User, { foreignKey: 'user_id' });

// Export models and sequelize instance
module.exports = {
  sequelize,
  ...models
};
