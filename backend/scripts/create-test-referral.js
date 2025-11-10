require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { sequelize, User, Referral } = require('../src/models');

async function createTestReferral() {
  const transaction = await sequelize.transaction();
  
  try {
    console.log('Starting test referral creation...');
    
    // 1. Get user 4 details
    const referrer = await User.findByPk(4, { transaction });
    if (!referrer) {
      console.error('User 4 not found');
      return;
    }
    
    console.log('\nUser 4 details:', {
      id: referrer.id,
      username: referrer.username,
      referralCode: referrer.referralCode
    });
    
    // 2. Get the most recent user
    const recentUser = await User.findOne({
      order: [['createdAt', 'DESC']],
      transaction
    });
    
    if (!recentUser) {
      console.error('No recent user found');
      return;
    }
    
    console.log('\nRecent user details:', {
      id: recentUser.id,
      username: recentUser.username,
      createdAt: recentUser.createdAt
    });
    
    // 3. Create referral
    console.log('\nCreating referral...');
    const referral = await Referral.create({
      referrerId: referrer.id,
      referredId: recentUser.id,
      referralCode: referrer.referralCode,
      status: 'unverified',
      xpAwarded: false
    }, { transaction });
    
    console.log('\nReferral created:', {
      id: referral.id,
      referrerId: referral.referrerId,
      referredId: referral.referredId,
      status: referral.status,
      xpAwarded: referral.xpAwarded
    });
    
    // 4. Verify the referral exists
    const verifyReferral = await Referral.findOne({
      where: { id: referral.id },
      include: [{
        model: User,
        as: 'referred',
        attributes: ['id', 'username']
      }],
      transaction
    });
    
    console.log('\nVerification:', {
      found: !!verifyReferral,
      details: verifyReferral ? {
        id: verifyReferral.id,
        referredUsername: verifyReferral.referred?.username,
        status: verifyReferral.status,
        xpAwarded: verifyReferral.xpAwarded
      } : null
    });
    
    await transaction.commit();
    console.log('\nTest completed successfully!');
    
  } catch (error) {
    await transaction.rollback();
    console.error('Test failed:', error);
  } finally {
    await sequelize.close();
  }
}

createTestReferral(); 