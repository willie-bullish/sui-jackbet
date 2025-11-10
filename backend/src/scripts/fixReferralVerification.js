/**
 * Script to fix the verification status of a referral
 * Run with: node src/scripts/fixReferralVerification.js <referralId>
 */

const { sequelize, Referral, User } = require('../models');

async function fixReferralVerification() {
  try {
    const referralId = process.argv[2];
    
    if (!referralId) {
      console.error('Please provide a referral ID as an argument');
      console.log('Usage: node src/scripts/fixReferralVerification.js <referralId>');
      process.exit(1);
    }

    console.log('Connecting to database...');
    await sequelize.authenticate();
    console.log('Connection established successfully.');

    // Find the referral by ID
    const referral = await Referral.findByPk(referralId, {
      include: [
        {
          model: User,
          as: 'referrer',
          attributes: ['id', 'username', 'walletAddress']
        },
        {
          model: User,
          as: 'referred',
          attributes: ['id', 'username', 'walletAddress', 'twitterUsername']
        }
      ]
    });
    
    if (!referral) {
      console.error(`Referral with ID ${referralId} not found`);
      process.exit(1);
    }

    console.log(`\nFound referral ID: ${referral.id}`);
    console.log(`Referrer: ${referral.referrer?.username || 'Unknown'} (ID: ${referral.referrerId})`);
    console.log(`Referred: ${referral.referred?.username || 'Unknown'} (ID: ${referral.referredId})`);
    console.log(`Current Status: Verified=${referral.verified}, XP Awarded=${referral.xpAwarded}`);
    
    // Check if the referred user has connected Twitter
    const hasTwitter = referral.referred?.twitterUsername ? true : false;
    console.log(`Referred user has connected Twitter: ${hasTwitter ? 'Yes' : 'No'}`);
    
    // Determine the correct verification status
    const shouldBeVerified = hasTwitter;
    
    if (referral.verified === shouldBeVerified) {
      console.log(`\nReferral verification status is already correct (${shouldBeVerified ? 'verified' : 'unverified'}).`);
    } else {
      console.log(`\nFixing referral verification status from ${referral.verified ? 'verified' : 'unverified'} to ${shouldBeVerified ? 'verified' : 'unverified'}...`);
      
      // Start a transaction
      const transaction = await sequelize.transaction();
      
      try {
        // Update the verification status
        referral.verified = shouldBeVerified;
        await referral.save({ transaction });
        
        // If we're marking it as verified and XP hasn't been awarded yet, award XP
        if (shouldBeVerified && !referral.xpAwarded) {
          console.log(`Awarding 50 XP to referrer (${referral.referrer?.username})...`);
          await referral.referrer.increment('xp', { by: 50, transaction });
          referral.xpAwarded = true;
          await referral.save({ transaction });
        }
        
        // If we're marking it as unverified and XP has been awarded, we should remove the XP
        // However, this is a complex operation that might affect leaderboard positions,
        // so we'll just warn about it instead of automatically fixing it
        if (!shouldBeVerified && referral.xpAwarded) {
          console.log(`WARNING: This referral has already had XP awarded, but is being marked as unverified.`);
          console.log(`You may want to manually adjust the referrer's XP.`);
        }
        
        await transaction.commit();
        console.log(`Referral verification status updated successfully.`);
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    }

    await sequelize.close();
    console.log('\nDatabase connection closed.');
    
  } catch (error) {
    console.error('Error fixing referral verification:', error);
    process.exit(1);
  }
}

// Run the function
fixReferralVerification();
