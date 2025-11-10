require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { sequelize, User, Referral } = require('../src/models');

async function checkRecentRegistrations() {
  try {
    console.log('Checking recent registrations...');
    
    // Get the 5 most recent users
    const recentUsers = await User.findAll({
      order: [['createdAt', 'DESC']],
      limit: 5,
      include: [{
        model: Referral,
        as: 'referredBy',
        include: [{
          model: User,
          as: 'referrer',
          attributes: ['id', 'username', 'referralCode']
        }]
      }]
    });
    
    console.log('\nRecent registrations:');
    recentUsers.forEach(user => {
      console.log({
        id: user.id,
        username: user.username,
        createdAt: user.createdAt,
        referralCode: user.referralCode,
        referredBy: user.referredBy ? {
          id: user.referredBy.id,
          referrer: user.referredBy.referrer?.username,
          referrerId: user.referredBy.referrerId,
          status: user.referredBy.status,
          xpAwarded: user.referredBy.xpAwarded
        } : null
      });
    });
    
    // Check user 4's referrals again
    console.log('\nChecking user 4 referrals again...');
    const user4Referrals = await Referral.findAll({
      where: { referrerId: 4 },
      include: [{
        model: User,
        as: 'referred',
        attributes: ['id', 'username', 'twitterUsername', 'createdAt']
      }],
      order: [['createdAt', 'DESC']]
    });
    
    console.log('\nUser 4 referrals:');
    user4Referrals.forEach(ref => {
      console.log({
        id: ref.id,
        referredUsername: ref.referred?.username,
        twitterUsername: ref.referred?.twitterUsername,
        status: ref.status,
        xpAwarded: ref.xpAwarded,
        createdAt: ref.createdAt
      });
    });
    
    await sequelize.close();
  } catch (error) {
    console.error('Error:', error);
  }
}

checkRecentRegistrations(); 