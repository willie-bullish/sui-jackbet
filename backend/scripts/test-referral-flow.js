require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { sequelize, User, Referral } = require('../src/models');
const { calculatePosition } = require('../src/utils');

async function testReferralFlow() {
  const transaction = await sequelize.transaction();
  
  try {
    console.log('Starting referral flow test...');
    
    // 1. Create test referrer
    console.log('\n1. Creating test referrer...');
    const referrer = await User.create({
      username: 'test_referrer_' + Date.now(),
      email: `test_referrer_${Date.now()}@example.com`,
      walletAddress: 'test_referrer_wallet_' + Date.now(),
      referralCode: 'TESTR' + Math.random().toString(36).substring(2, 7).toUpperCase(),
      xp: 0,
      position: 0
    }, { transaction });
    console.log(`Created referrer: ID=${referrer.id}, Username=${referrer.username}, ReferralCode=${referrer.referralCode}`);
    
    // 2. Create test referred user
    console.log('\n2. Creating test referred user...');
    const referred = await User.create({
      username: 'test_referred_' + Date.now(),
      email: `test_referred_${Date.now()}@example.com`,
      walletAddress: 'test_referred_wallet_' + Date.now(),
      referralCode: 'TESTE' + Math.random().toString(36).substring(2, 7).toUpperCase(),
      xp: 0,
      position: 0
    }, { transaction });
    console.log(`Created referred user: ID=${referred.id}, Username=${referred.username}`);
    
    // 3. Create referral record
    console.log('\n3. Creating referral record...');
    const referral = await Referral.create({
      referrerId: referrer.id,
      referredId: referred.id,
      referralCode: referrer.referralCode,
      status: 'unverified',
      xpAwarded: false
    }, { transaction });
    console.log(`Created referral: ID=${referral.id}, Status=${referral.status}, XPAwarded=${referral.xpAwarded}`);
    
    // 4. Verify initial state
    console.log('\n4. Verifying initial state...');
    const initialReferrer = await User.findByPk(referrer.id, { transaction });
    console.log(`Referrer initial XP: ${initialReferrer.xp}`);
    
    // 5. Simulate Twitter connection and verify referral
    console.log('\n5. Simulating Twitter connection...');
    await referred.update({ 
      twitterUsername: 'test_twitter_' + Date.now(),
      twitterId: 'test_twitter_id_' + Date.now()
    }, { transaction });
    
    // Update referral status
    await referral.update({ status: 'verified' }, { transaction });
    
    // Award XP to referrer
    await initialReferrer.increment('xp', { by: 50, transaction });
    await calculatePosition(initialReferrer.id, transaction);
    
    // Mark XP as awarded
    await referral.update({ xpAwarded: true }, { transaction });
    
    // 6. Verify final state
    console.log('\n6. Verifying final state...');
    const finalReferrer = await User.findByPk(referrer.id, { transaction });
    const finalReferral = await Referral.findByPk(referral.id, { transaction });
    
    console.log(`Referrer final XP: ${finalReferrer.xp}`);
    console.log(`Referral final status: ${finalReferral.status}`);
    console.log(`Referral XP awarded: ${finalReferral.xpAwarded}`);
    
    // 7. Clean up
    console.log('\n7. Cleaning up...');
    await transaction.rollback();
    console.log('Test completed successfully!');
    
  } catch (error) {
    await transaction.rollback();
    console.error('Test failed:', error);
  } finally {
    await sequelize.close();
  }
}

testReferralFlow(); 