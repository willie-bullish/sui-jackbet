/**
 * Script to check the most recent referrals in the database
 * Run with: node src/scripts/checkLatestReferrals.js
 */

const { sequelize, Referral, User } = require('../models');

async function checkLatestReferrals() {
  try {
    console.log('Connecting to database...');
    await sequelize.authenticate();
    console.log('Connection established successfully.');

    // Get all referrals, ordered by creation date (newest first)
    const referrals = await Referral.findAll({
      include: [
        {
          model: User,
          as: 'referrer',
          attributes: ['id', 'username', 'walletAddress']
        },
        {
          model: User,
          as: 'referred',
          attributes: ['id', 'username', 'walletAddress', 'twitterUsername', 'createdAt']
        }
      ],
      order: [['createdAt', 'DESC']]
    });

    console.log(`\nFound ${referrals.length} referral records in the database.`);

    if (referrals.length === 0) {
      console.log('No referrals found.');
      return;
    }

    // Show the 5 most recent referrals
    console.log('\n=== MOST RECENT REFERRALS ===');
    const recentReferrals = referrals.slice(0, 5);
    
    for (let i = 0; i < recentReferrals.length; i++) {
      const referral = recentReferrals[i];
      console.log(`\n${i + 1}. Referral ID: ${referral.id}`);
      console.log(`   Created: ${referral.createdAt}`);
      console.log(`   Referrer: ${referral.referrer?.username || 'Unknown'} (ID: ${referral.referrerId})`);
      console.log(`   Referred: ${referral.referred?.username || 'Unknown'} (ID: ${referral.referredId})`);
      console.log(`   Verified: ${referral.verified ? 'Yes' : 'No'}`);
      console.log(`   XP Awarded: ${referral.xpAwarded ? 'Yes' : 'No'}`);
    }

    // Check for referrals by user 4
    const user4Referrals = referrals.filter(r => r.referrerId === 4);
    console.log(`\n\nUser ID 4 has ${user4Referrals.length} referrals:`);
    
    if (user4Referrals.length > 0) {
      console.log('\n=== USER 4 REFERRALS ===');
      for (let i = 0; i < user4Referrals.length; i++) {
        const referral = user4Referrals[i];
        console.log(`\n${i + 1}. Referral ID: ${referral.id}`);
        console.log(`   Created: ${referral.createdAt}`);
        console.log(`   Referred: ${referral.referred?.username || 'Unknown'} (ID: ${referral.referredId})`);
        console.log(`   Verified: ${referral.verified ? 'Yes' : 'No'}`);
        console.log(`   XP Awarded: ${referral.xpAwarded ? 'Yes' : 'No'}`);
      }
    }

    // Check for unverified referrals
    const unverifiedReferrals = referrals.filter(r => !r.verified);
    console.log(`\n\nThere are ${unverifiedReferrals.length} unverified referrals:`);
    
    if (unverifiedReferrals.length > 0) {
      console.log('\n=== UNVERIFIED REFERRALS ===');
      for (let i = 0; i < unverifiedReferrals.length; i++) {
        const referral = unverifiedReferrals[i];
        console.log(`\n${i + 1}. Referral ID: ${referral.id}`);
        console.log(`   Created: ${referral.createdAt}`);
        console.log(`   Referrer: ${referral.referrer?.username || 'Unknown'} (ID: ${referral.referrerId})`);
        console.log(`   Referred: ${referral.referred?.username || 'Unknown'} (ID: ${referral.referredId})`);
      }
    }

    await sequelize.close();
    console.log('\nDatabase connection closed.');
    
  } catch (error) {
    console.error('Error checking referrals:', error);
    process.exit(1);
  }
}

// Run the function
checkLatestReferrals();
