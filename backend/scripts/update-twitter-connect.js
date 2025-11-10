require('dotenv').config({ path: '../.env' });
const { sequelize } = require('../src/models');
const { User, Task, Referral } = require('../src/models');

async function updateTwitterConnect() {
  try {
    console.log('Connecting to database...');
    await sequelize.authenticate();
    console.log('Database connected successfully');

    const userId = 59; // newww user
    const transaction = await sequelize.transaction();

    try {
      // Update user's Twitter information
      const user = await User.findByPk(userId, { transaction });
      if (!user) {
        throw new Error('User not found');
      }
      
      user.twitterUsername = 'testhwftyqrew_twitter';
      user.twitterId = '12345677889'; // Example Twitter ID
      await user.save({ transaction });

      // Update Twitter connect task
      const [task, created] = await Task.findOrCreate({
        where: {
          userId: userId,
          taskId: 'twitter_connect'
        },
        defaults: {
          userId: userId,
          taskId: 'twitter_connect',
          type: 'social',
          xpReward: 250,
          completed: true,
          platform: 'twitter',
          twitterVerificationCode: 'test_access_token:test_refresh_token'
        },
        transaction
      });

      if (!created) {
        task.completed = true;
        task.twitterVerificationCode = 'test_access_token:test_refresh_token';
        await task.save({ transaction });
      }

      // Award XP
      await user.increment('xp', { by: task.xpReward, transaction });

      // Check and update referral status
      const referral = await Referral.findOne({
        where: { referredId: userId, status: 'unverified' },
        transaction
      });

      if (referral) {
        referral.status = 'verified';
        referral.xpAwarded = true;
        await referral.save({ transaction });
      }

      await transaction.commit();
      console.log('Successfully updated Twitter connect task and referral status');
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await sequelize.close();
  }
}

updateTwitterConnect(); 