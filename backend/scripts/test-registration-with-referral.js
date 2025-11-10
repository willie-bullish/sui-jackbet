const { sequelize, User, Referral } = require('../src/models');

async function testRegistrationWithReferral() {
  const transaction = await sequelize.transaction();
  
  try {
    console.log('Starting registration test with referral code S03OVO...');
    
    // 1. Find the referrer (user 4)
    console.log('\n1. Finding referrer with code S03OVO...');
    const referrer = await User.findOne({
      where: { referralCode: 'S03OVO' },
      transaction
    });
    
    if (!referrer) {
      throw new Error('Referrer with code S03OVO not found');
    }
    console.log(`Found referrer: ID=${referrer.id}, Username=${referrer.username}`);
    
    // 2. Create test user with referral code
    console.log('\n2. Creating test user with referral code...');
    const testUser = await User.create({
      username: 'test_referred_' + Date.now(),
      email: `test_referred_${Date.now()}@example.com`,
      walletAddress: 'test_wallet_' + Date.now(),
      referralCode: 'TEST' + Math.random().toString(36).substring(2, 7).toUpperCase(),
      xp: 100,
      position: 0
    }, { transaction });
    
    console.log(`Created test user: ID=${testUser.id}, Username=${testUser.username}`);
    
    // 3. Create referral record
    console.log('\n3. Creating referral record...');
    const referral = await Referral.create({
      referrerId: referrer.id,
      referredId: testUser.id,
      referralCode: 'S03OVO',
      status: 'unverified',
      xpAwarded: false
    }, { transaction });
    
    console.log(`Created referral: ID=${referral.id}, Status=${referral.status}`);
    
    // 4. Verify the referral was created correctly
    console.log('\n4. Verifying referral...');
    const verifyReferral = await Referral.findOne({
      where: { id: referral.id },
      include: [{
        model: User,
        as: 'referred',
        attributes: ['id', 'username', 'referralCode']
      }],
      transaction
    });
    
    console.log('Verification result:', {
      found: !!verifyReferral,
      details: verifyReferral ? {
        id: verifyReferral.id,
        referrerId: verifyReferral.referrerId,
        referredId: verifyReferral.referredId,
        status: verifyReferral.status,
        xpAwarded: verifyReferral.xpAwarded,
        referredUsername: verifyReferral.referred?.username,
        referredCode: verifyReferral.referred?.referralCode
      } : null
    });
    
    // 5. Check the test user's referredBy association
    console.log('\n5. Checking test user\'s referredBy association...');
    const testUserWithReferral = await User.findOne({
      where: { id: testUser.id },
      include: [{
        model: Referral,
        as: 'referredBy',
        include: [{
          model: User,
          as: 'referrer',
          attributes: ['id', 'username', 'referralCode']
        }]
      }],
      transaction
    });
    
    console.log('Test user referral status:', {
      id: testUserWithReferral.id,
      username: testUserWithReferral.username,
      referralCode: testUserWithReferral.referralCode,
      referredBy: testUserWithReferral.referredBy ? {
        id: testUserWithReferral.referredBy.id,
        referrer: testUserWithReferral.referredBy.referrer?.username,
        referrerId: testUserWithReferral.referredBy.referrerId,
        status: testUserWithReferral.referredBy.status,
        xpAwarded: testUserWithReferral.referredBy.xpAwarded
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

testRegistrationWithReferral(); 