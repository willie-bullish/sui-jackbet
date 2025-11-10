/**
 * Script to test the referral flow
 * Run with: node src/scripts/testReferralFlow.js
 */

const { sequelize, User, Referral } = require('../models');

async function testReferralFlow() {
  try {
    console.log('Connecting to database...');
    await sequelize.authenticate();
    console.log('Connection established successfully.');
    
    const transaction = await sequelize.transaction();
    
    try {
      // Step 1: Create a test referrer
      console.log('\n1. Creating test referrer...');
      const referrerUsername = 'test_referrer_' + Date.now();
      const referrer = await User.create({
        username: referrerUsername,
        email: `${referrerUsername}@example.com`,
        walletAddress: 'test_wallet_' + Date.now(),
        referralCode: 'TEST' + Math.random().toString(36).substring(2, 6).toUpperCase(),
        xp: 100,
        position: 0
      }, { transaction });
      
      console.log(`Test referrer created: ID=${referrer.id}, Username=${referrer.username}, ReferralCode=${referrer.referralCode}`);
      
      // Step 2: Create a test referred user
      console.log('\n2. Creating test referred user...');
      const referredUsername = 'test_referred_' + Date.now();
      const referred = await User.create({
        username: referredUsername,
        email: `${referredUsername}@example.com`,
        walletAddress: 'test_wallet_' + Date.now(),
        referralCode: 'TEST' + Math.random().toString(36).substring(2, 6).toUpperCase(),
        xp: 100,
        position: 0
      }, { transaction });
      
      console.log(`Test referred user created: ID=${referred.id}, Username=${referred.username}`);
      
      // Step 3: Create an unverified referral
      console.log('\n3. Creating unverified referral...');
      const referral = await Referral.create({
        referrerId: referrer.id,
        referredId: referred.id,
        referralCode: referrer.referralCode,
        status: 'unverified',
        xpAwarded: false
      }, { transaction });
      
      console.log(`Unverified referral created: ID=${referral.id}, Status=${referral.status}`);
      
      // Step 4: Check that the referral exists and is unverified
      console.log('\n4. Checking unverified referral...');
      const unverifiedReferral = await Referral.findOne({
        where: {
          referrerId: referrer.id,
          referredId: referred.id,
          status: 'unverified'
        },
        transaction
      });
      
      if (unverifiedReferral) {
        console.log(`Found unverified referral: ID=${unverifiedReferral.id}, Status=${unverifiedReferral.status}`);
      } else {
        console.log('ERROR: Unverified referral not found!');
      }
      
      // Step 5: Simulate Twitter connection by verifying the referral
      console.log('\n5. Simulating Twitter connection...');
      unverifiedReferral.status = 'verified';
      await unverifiedReferral.save({ transaction });
      
      console.log(`Referral verified: ID=${unverifiedReferral.id}, Status=${unverifiedReferral.status}`);
      
      // Step 6: Check that the referral is now verified
      console.log('\n6. Checking verified referral...');
      const verifiedReferral = await Referral.findOne({
        where: {
          referrerId: referrer.id,
          referredId: referred.id,
          status: 'verified'
        },
        transaction
      });
      
      if (verifiedReferral) {
        console.log(`Found verified referral: ID=${verifiedReferral.id}, Status=${verifiedReferral.status}`);
      } else {
        console.log('ERROR: Verified referral not found!');
      }
      
      // Step 7: Award XP to the referrer
      console.log('\n7. Awarding XP to referrer...');
      verifiedReferral.xpAwarded = true;
      await verifiedReferral.save({ transaction });
      
      referrer.xp += 50;
      await referrer.save({ transaction });
      
      console.log(`XP awarded to referrer: ID=${referrer.id}, XP=${referrer.xp}, ReferralXpAwarded=${verifiedReferral.xpAwarded}`);
      
      // Step 8: Get referral stats
      console.log('\n8. Getting referral stats...');
      const referrals = await Referral.findAll({
        where: { referrerId: referrer.id },
        transaction
      });
      
      const verifiedReferrals = referrals.filter(r => r.status === 'verified');
      const unverifiedReferrals = referrals.filter(r => r.status === 'unverified');
      const xpAwardedReferrals = referrals.filter(r => r.xpAwarded);
      
      console.log(`Referral stats for user ${referrer.id}:`);
      console.log(`- Total referrals: ${referrals.length}`);
      console.log(`- Verified referrals: ${verifiedReferrals.length}`);
      console.log(`- Unverified referrals: ${unverifiedReferrals.length}`);
      console.log(`- XP awarded referrals: ${xpAwardedReferrals.length}`);
      
      // Step 9: Clean up test data
      console.log('\n9. Cleaning up test data...');
      await referral.destroy({ transaction });
      await referred.destroy({ transaction });
      await referrer.destroy({ transaction });
      
      console.log('Test data cleaned up successfully.');
      
      // Commit the transaction
      await transaction.commit();
      console.log('\nTest completed successfully!');
      
    } catch (error) {
      await transaction.rollback();
      console.error('Error during test:', error);
      throw error;
    }
    
    await sequelize.close();
    console.log('\nDatabase connection closed.');
    
  } catch (error) {
    console.error('Error testing referral flow:', error);
    process.exit(1);
  }
}

// Run the function
testReferralFlow();
