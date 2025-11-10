require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { sequelize, User, Referral } = require('../src/models');

async function quickTest() {
  try {
    console.log('Starting quick referral test...');
    
    // 1. Check existing referrals
    const referrals = await Referral.findAll({
      include: [
        { model: User, as: 'referrer', attributes: ['id', 'username'] },
        { model: User, as: 'referred', attributes: ['id', 'username', 'twitterUsername'] }
      ]
    });
    
    console.log('\nExisting referrals:');
    referrals.forEach(ref => {
      console.log({
        id: ref.id,
        referrer: ref.referrer?.username,
        referred: ref.referred?.username,
        status: ref.status,
        xpAwarded: ref.xpAwarded,
        twitterConnected: !!ref.referred?.twitterUsername
      });
    });
    
    // 2. Check a specific user's referrals
    const userId = 4; // Change this to test a different user
    const userReferrals = await Referral.findAll({
      where: { referrerId: userId },
      include: [
        { model: User, as: 'referred', attributes: ['id', 'username', 'twitterUsername'] }
      ]
    });
    
    console.log('\nUser referrals:');
    userReferrals.forEach(ref => {
      console.log({
        id: ref.id,
        referred: ref.referred?.username,
        status: ref.status,
        xpAwarded: ref.xpAwarded,
        twitterConnected: !!ref.referred?.twitterUsername
      });
    });
    
    await sequelize.close();
  } catch (error) {
    console.error('Test failed:', error);
  }
}

quickTest(); 