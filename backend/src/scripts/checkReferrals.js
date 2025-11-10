/**
 * Script to check all referrals in the database and group them by verified/unverified status
 * Run with: node src/scripts/checkReferrals.js
 */

const { sequelize, Referral, User } = require('../models');

async function checkReferrals() {
  try {
    console.log('Connecting to database...');
    await sequelize.authenticate();
    console.log('Connection established successfully.');

    // Get all referrals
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
          attributes: ['id', 'username', 'walletAddress', 'twitterUsername']
        }
      ]
    });

    console.log(`\nTotal referrals found: ${referrals.length}`);

    // Group referrals by referrer
    const referrerMap = new Map();
    
    for (const referral of referrals) {
      const referrerId = referral.referrerId;
      
      if (!referrerMap.has(referrerId)) {
        referrerMap.set(referrerId, {
          referrer: referral.referrer,
          total: 0,
          verified: 0,
          unverified: 0,
          referrals: []
        });
      }
      
      const referrerData = referrerMap.get(referrerId);
      referrerData.total++;
      
      if (referral.verified) {
        referrerData.verified++;
      } else {
        referrerData.unverified++;
      }
      
      referrerData.referrals.push({
        id: referral.id,
        referredId: referral.referredId,
        referredUsername: referral.referred?.username || 'Unknown',
        referredWallet: referral.referred?.walletAddress || 'Unknown',
        twitterUsername: referral.referred?.twitterUsername || 'Not connected',
        verified: referral.verified,
        xpAwarded: referral.xpAwarded,
        createdAt: referral.createdAt
      });
    }

    // Display results for each referrer
    console.log('\n=== REFERRAL STATISTICS BY USER ===\n');
    
    for (const [referrerId, data] of referrerMap.entries()) {
      console.log(`User: ${data.referrer?.username || 'Unknown'} (ID: ${referrerId})`);
      console.log(`Wallet: ${data.referrer?.walletAddress || 'Unknown'}`);
      console.log(`Total Referrals: ${data.total}`);
      console.log(`Verified Referrals: ${data.verified}`);
      console.log(`Unverified Referrals: ${data.unverified}`);
      
      console.log('\nReferral Details:');
      data.referrals.forEach((ref, index) => {
        console.log(`  ${index + 1}. ${ref.referredUsername} (ID: ${ref.referredId})`);
        console.log(`     Wallet: ${ref.referredWallet}`);
        console.log(`     Twitter: ${ref.twitterUsername}`);
        console.log(`     Verified: ${ref.verified ? 'Yes' : 'No'}`);
        console.log(`     XP Awarded: ${ref.xpAwarded ? 'Yes' : 'No'}`);
        console.log(`     Created: ${ref.createdAt}`);
        console.log('');
      });
      
      console.log('-----------------------------------\n');
    }

    // Summary statistics
    const verifiedCount = referrals.filter(r => r.verified).length;
    const unverifiedCount = referrals.filter(r => !r.verified).length;
    const xpAwardedCount = referrals.filter(r => r.xpAwarded).length;
    
    console.log('=== SUMMARY STATISTICS ===');
    console.log(`Total Referrals: ${referrals.length}`);
    console.log(`Verified Referrals: ${verifiedCount} (${Math.round(verifiedCount/referrals.length*100)}%)`);
    console.log(`Unverified Referrals: ${unverifiedCount} (${Math.round(unverifiedCount/referrals.length*100)}%)`);
    console.log(`XP Awarded: ${xpAwardedCount} (${Math.round(xpAwardedCount/referrals.length*100)}%)`);

    await sequelize.close();
    console.log('\nDatabase connection closed.');
    
  } catch (error) {
    console.error('Error checking referrals:', error);
    process.exit(1);
  }
}

// Run the function
checkReferrals();
