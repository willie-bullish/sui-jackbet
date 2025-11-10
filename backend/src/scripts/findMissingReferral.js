/**
 * Script to find a specific referral in the database
 * Run with: node src/scripts/findMissingReferral.js <referredUsername>
 */

const { sequelize, Referral, User } = require('../models');

async function findMissingReferral() {
  try {
    const referredUsername = process.argv[2];
    
    if (!referredUsername) {
      console.error('Please provide the username of the referred user as an argument');
      console.log('Usage: node src/scripts/findMissingReferral.js <referredUsername>');
      process.exit(1);
    }

    console.log('Connecting to database...');
    await sequelize.authenticate();
    console.log('Connection established successfully.');

    // Find the referred user by username
    const referredUser = await User.findOne({ where: { username: referredUsername } });
    
    if (!referredUser) {
      console.error(`User with username '${referredUsername}' not found`);
      process.exit(1);
    }

    console.log(`\nFound referred user: ${referredUser.username} (ID: ${referredUser.id})`);
    console.log(`Wallet Address: ${referredUser.walletAddress}`);
    console.log(`Twitter Username: ${referredUser.twitterUsername || 'Not connected'}`);
    console.log(`Created At: ${referredUser.createdAt}`);

    // Check if this user has a referral record
    const referral = await Referral.findOne({
      where: { referredId: referredUser.id },
      include: [{
        model: User,
        as: 'referrer',
        attributes: ['id', 'username', 'walletAddress']
      }]
    });

    if (referral) {
      console.log(`\nReferral found for this user:`);
      console.log(`Referral ID: ${referral.id}`);
      console.log(`Referrer: ${referral.referrer?.username || 'Unknown'} (ID: ${referral.referrerId})`);
      console.log(`Verified: ${referral.verified ? 'Yes' : 'No'}`);
      console.log(`XP Awarded: ${referral.xpAwarded ? 'Yes' : 'No'}`);
      console.log(`Created At: ${referral.createdAt}`);
      
      // Check if the referrer is user 4
      if (referral.referrerId === 4) {
        console.log(`\nThis user was referred by user ID 4 (tester4)`);
        
        // If the referral is already verified, we need to fix it
        if (referral.verified) {
          console.log(`\nISSUE DETECTED: This referral is already marked as verified, but it should be unverified if the user hasn't connected Twitter yet.`);
          
          // Check if the user has connected Twitter
          if (!referredUser.twitterUsername) {
            console.log(`The referred user hasn't connected Twitter yet, so this referral should be unverified.`);
            
            // Ask if we should fix it
            console.log(`\nTo fix this issue, run the following command:`);
            console.log(`node src/scripts/fixReferralVerification.js ${referral.id}`);
          } else {
            console.log(`The referred user has connected Twitter, so it's correct that this referral is verified.`);
          }
        } else {
          console.log(`\nThis referral is correctly marked as unverified.`);
        }
      }
    } else {
      console.log(`\nNo referral record found for this user.`);
      console.log(`This user was not referred by anyone, or the referral record is missing.`);
    }

    await sequelize.close();
    console.log('\nDatabase connection closed.');
    
  } catch (error) {
    console.error('Error finding referral:', error);
    process.exit(1);
  }
}

// Run the function
findMissingReferral();
