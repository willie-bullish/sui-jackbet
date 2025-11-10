/**
 * Script to check referrals for a specific user
 * Run with: node src/scripts/checkUserReferrals.js <userId>
 */

const { sequelize, Referral, User } = require('../models');

async function checkUserReferrals(userId) {
  try {
    if (!userId) {
      console.error('Please provide a user ID as an argument');
      console.log('Usage: node src/scripts/checkUserReferrals.js <userId>');
      process.exit(1);
    }

    console.log('Connecting to database...');
    await sequelize.authenticate();
    console.log('Connection established successfully.');

    // Get user details
    const user = await User.findByPk(userId);
    if (!user) {
      console.error(`User with ID ${userId} not found`);
      process.exit(1);
    }

    console.log(`\nChecking referrals for user: ${user.username} (ID: ${user.id})`);
    console.log(`Wallet Address: ${user.walletAddress}`);
    console.log(`Referral Code: ${user.referralCode}`);

    // Get all referrals where this user is the referrer
    const referrals = await Referral.findAll({
      where: { referrerId: userId },
      include: [{
        model: User,
        as: 'referred',
        attributes: ['id', 'username', 'walletAddress', 'twitterUsername', 'createdAt']
      }]
    });

    console.log(`\nTotal referrals as referrer: ${referrals.length}`);

    // Group by verified status
    const verifiedReferrals = referrals.filter(r => r.verified);
    const unverifiedReferrals = referrals.filter(r => !r.verified);

    console.log(`Verified referrals: ${verifiedReferrals.length}`);
    console.log(`Unverified referrals: ${unverifiedReferrals.length}`);
    console.log(`XP awarded referrals: ${referrals.filter(r => r.xpAwarded).length}`);

    // Show detailed information
    console.log('\n=== VERIFIED REFERRALS ===');
    if (verifiedReferrals.length === 0) {
      console.log('No verified referrals found');
    } else {
      verifiedReferrals.forEach((ref, index) => {
        console.log(`\n${index + 1}. ${ref.referred?.username || 'Unknown User'} (ID: ${ref.referredId})`);
        console.log(`   Wallet: ${ref.referred?.walletAddress || 'Unknown'}`);
        console.log(`   Twitter: ${ref.referred?.twitterUsername || 'Not connected'}`);
        console.log(`   XP Awarded: ${ref.xpAwarded ? 'Yes' : 'No'}`);
        console.log(`   Created: ${ref.createdAt}`);
      });
    }

    console.log('\n=== UNVERIFIED REFERRALS ===');
    if (unverifiedReferrals.length === 0) {
      console.log('No unverified referrals found');
    } else {
      unverifiedReferrals.forEach((ref, index) => {
        console.log(`\n${index + 1}. ${ref.referred?.username || 'Unknown User'} (ID: ${ref.referredId})`);
        console.log(`   Wallet: ${ref.referred?.walletAddress || 'Unknown'}`);
        console.log(`   Twitter: ${ref.referred?.twitterUsername || 'Not connected'}`);
        console.log(`   XP Awarded: ${ref.xpAwarded ? 'Yes' : 'No'}`);
        console.log(`   Created: ${ref.createdAt}`);
      });
    }

    // Check if this user was referred by someone
    const wasReferred = await Referral.findOne({
      where: { referredId: userId },
      include: [{
        model: User,
        as: 'referrer',
        attributes: ['id', 'username', 'walletAddress']
      }]
    });

    console.log('\n=== USER REFERRAL STATUS ===');
    if (wasReferred) {
      console.log(`This user was referred by: ${wasReferred.referrer?.username || 'Unknown'} (ID: ${wasReferred.referrerId})`);
      console.log(`Referrer Wallet: ${wasReferred.referrer?.walletAddress || 'Unknown'}`);
      console.log(`Verified: ${wasReferred.verified ? 'Yes' : 'No'}`);
      console.log(`XP Awarded to Referrer: ${wasReferred.xpAwarded ? 'Yes' : 'No'}`);
    } else {
      console.log('This user was not referred by anyone');
    }

    // Check database column names to ensure they match the model
    const [results] = await sequelize.query('PRAGMA table_info(Referrals)');
    console.log('\n=== DATABASE SCHEMA ===');
    console.log('Referrals table columns:');
    results.forEach(col => {
      console.log(`${col.name} (${col.type})`);
    });

    await sequelize.close();
    console.log('\nDatabase connection closed.');
    
  } catch (error) {
    console.error('Error checking user referrals:', error);
    process.exit(1);
  }
}

// Get userId from command line arguments
const userId = process.argv[2];
checkUserReferrals(userId);
