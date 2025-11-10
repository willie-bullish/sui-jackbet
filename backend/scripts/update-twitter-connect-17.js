require('dotenv').config({ path: '../.env' });
const { sequelize } = require('../src/models');
const { User, Task, Referral } = require('../src/models');

async function updateTwitterConnect() {
  try {
    console.log('Connecting to database...');
    await sequelize.authenticate();
    console.log('Database connected successfully');

    const userId = 58; // newwue767w user
    const transaction = await sequelize.transaction();

    try {
      // Update user's Twitter information
      const user = await User.findByPk(userId, { transaction });
      if (!user) {
        throw new Error('User not found');
      }
      
      user.twitterUsername = 'test7erew_twitter';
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
        console.log('Found unverified referral:', {
          id: referral.id,
          referrerId: referral.referrerId,
          referredId: referral.referredId,
          status: referral.status,
          xpAwarded: referral.xpAwarded
        });

        referral.status = 'verified';
        await referral.save({ transaction });

        // Get the referrer
        const referrer = await User.findByPk(referral.referrerId, { transaction });
        if (referrer) {
          console.log('Awarding 50 XP to referrer:', {
            id: referrer.id,
            username: referrer.username,
            currentXP: referrer.xp
          });
          await referrer.increment('xp', { by: 50, transaction });
          console.log('Referrer XP after award:', referrer.xp + 50);
        }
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