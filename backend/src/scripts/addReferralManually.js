/**
 * Script to manually add a referral between two existing users
 * Run with: node src/scripts/addReferralManually.js <referrerUsername> <referredUsername>
 */

const { sequelize, User, Referral } = require('../models');

async function addReferralManually() {
  try {
    const referrerUsername = process.argv[2];
    const referredUsername = process.argv[3];
    
    if (!referrerUsername || !referredUsername) {
      console.error('Please provide both referrer username and referred username');
      console.log('Usage: node src/scripts/addReferralManually.js <referrerUsername> <referredUsername>');
      process.exit(1);
    }

    console.log('Connecting to database...');
    await sequelize.authenticate();
    console.log('Connection established successfully.');

    // Find the referrer by username
    console.log(`Looking for referrer with username: ${referrerUsername}`);
    const referrer = await User.findOne({ where: { username: referrerUsername } });
    
    if (!referrer) {
      console.error(`No user found with username: ${referrerUsername}`);
      process.exit(1);
    }
    
    console.log(`Found referrer: ID=${referrer.id}, Username=${referrer.username}, ReferralCode=${referrer.referralCode}`);

    // Find the referred user by username
    console.log(`Looking for referred user with username: ${referredUsername}`);
    const referred = await User.findOne({ where: { username: referredUsername } });
    
    if (!referred) {
      console.error(`No user found with username: ${referredUsername}`);
      process.exit(1);
    }
    
    console.log(`Found referred user: ID=${referred.id}, Username=${referred.username}`);

    // Check if a referral already exists
    console.log('Checking if referral already exists...');
    const existingReferral = await Referral.findOne({
      where: { referredId: referred.id }
    });
    
    if (existingReferral) {
      console.log('Referral already exists:');
      console.log(`ID: ${existingReferral.id}`);
      console.log(`ReferrerId: ${existingReferral.referrerId}`);
      console.log(`ReferredId: ${existingReferral.referredId}`);
      console.log(`Verified: ${existingReferral.verified}`);
      console.log(`XP Awarded: ${existingReferral.xpAwarded}`);
      
      const confirmOverwrite = await promptYesNo('Do you want to delete the existing referral and create a new one?');
      
      if (confirmOverwrite) {
        console.log('Deleting existing referral...');
        await existingReferral.destroy();
        console.log('Existing referral deleted.');
      } else {
        console.log('Operation cancelled.');
        process.exit(0);
      }
    }

    // Create the referral
    console.log(`Creating referral: Referrer=${referrer.id}, Referred=${referred.id}`);
    const referral = await Referral.create({
      referrerId: referrer.id,
      referredId: referred.id,
      referralCode: referrer.referralCode,
      verified: false,
      xpAwarded: false
    });
    
    console.log(`Referral created successfully:`);
    console.log(`ID: ${referral.id}`);
    console.log(`ReferrerId: ${referral.referrerId}`);
    console.log(`ReferredId: ${referral.referredId}`);
    console.log(`ReferralCode: ${referral.referralCode}`);
    console.log(`Verified: ${referral.verified}`);
    console.log(`XP Awarded: ${referral.xpAwarded}`);

    await sequelize.close();
    console.log('\nDatabase connection closed.');
    
  } catch (error) {
    console.error('Error creating referral:', error);
    process.exit(1);
  }
}

// Helper function to prompt for yes/no
function promptYesNo(question) {
  return new Promise((resolve) => {
    const readline = require('readline').createInterface({
      input: process.stdin,
      output: process.stdout
    });
    
    readline.question(`${question} (y/n) `, (answer) => {
      readline.close();
      resolve(answer.toLowerCase() === 'y' || answer.toLowerCase() === 'yes');
    });
  });
}

// Run the function
addReferralManually();
