require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { sequelize, User, Referral } = require('../src/models');

async function checkUserReferrals() {
  try {
    const userId = 4;
    
    // Get user details
    const user = await User.findByPk(userId);
    if (!user) {
      console.log('User not found');
      return;
    }
    
    console.log('User details:', {
      id: user.id,
      username: user.username,
      referralCode: user.referralCode
    });
    
    // Get all referrals where this user is the referrer
    const referrals = await Referral.findAll({
      where: { referrerId: userId },
      include: [{
        model: User,
        as: 'referred',
        attributes: ['id', 'username', 'twitterUsername']
      }]
    });
    
    console.log('\nTotal referrals:', referrals.length);
    
    // Count verified and unverified
    const verified = referrals.filter(r => r.status === 'verified');
    const unverified = referrals.filter(r => r.status === 'unverified');
    const xpAwarded = referrals.filter(r => r.xpAwarded);
    
    console.log('Verified referrals:', verified.length);
    console.log('Unverified referrals:', unverified.length);
    console.log('XP awarded referrals:', xpAwarded.length);
    
    console.log('\nVerified referrals details:');
    verified.forEach(ref => {
      console.log({
        id: ref.id,
        referredUsername: ref.referred?.username,
        twitterUsername: ref.referred?.twitterUsername,
        xpAwarded: ref.xpAwarded,
        createdAt: ref.createdAt
      });
    });
    
    console.log('\nUnverified referrals details:');
    unverified.forEach(ref => {
      console.log({
        id: ref.id,
        referredUsername: ref.referred?.username,
        twitterUsername: ref.referred?.twitterUsername,
        xpAwarded: ref.xpAwarded,
        createdAt: ref.createdAt
      });
    });
    
    await sequelize.close();
  } catch (error) {
    console.error('Error:', error);
  }
}

checkUserReferrals(); 