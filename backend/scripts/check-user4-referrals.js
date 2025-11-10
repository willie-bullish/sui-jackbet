require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { sequelize, User, Referral } = require('../src/models');

async function checkUser4Referrals() {
  try {
    console.log('Checking referrals for user 4...');
    
    // Get user 4 details
    const user = await User.findByPk(4);
    if (!user) {
      console.log('User 4 not found');
      return;
    }
    
    console.log('\nUser 4 details:', {
      id: user.id,
      username: user.username,
      referralCode: user.referralCode
    });
    
    // Get all referrals where user 4 is the referrer
    const referrals = await Referral.findAll({
      where: { referrerId: 4 },
      include: [{
        model: User,
        as: 'referred',
        attributes: ['id', 'username', 'twitterUsername', 'createdAt']
      }],
      order: [['createdAt', 'DESC']] // Most recent first
    });
    
    console.log('\nTotal referrals:', referrals.length);
    
    // Count verified and unverified
    const verified = referrals.filter(r => r.status === 'verified');
    const unverified = referrals.filter(r => r.status === 'unverified');
    const xpAwarded = referrals.filter(r => r.xpAwarded);
    
    console.log('Verified referrals:', verified.length);
    console.log('Unverified referrals:', unverified.length);
    console.log('XP awarded referrals:', xpAwarded.length);
    
    console.log('\nAll referrals details:');
    referrals.forEach(ref => {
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

checkUser4Referrals(); 