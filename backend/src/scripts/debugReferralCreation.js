/**
 * Script to debug why referrals aren't being created during user registration
 * Run with: node src/scripts/debugReferralCreation.js <referralCode> <username> <email> <walletAddress>
 */

const { sequelize, User, Referral } = require('../models');

async function debugReferralCreation() {
  try {
    const referralCode = process.argv[2];
    const username = process.argv[3];
    const email = process.argv[4];
    const walletAddress = process.argv[5];
    
    if (!referralCode || !username || !email || !walletAddress) {
      console.error('Please provide all required arguments');
      console.log('Usage: node src/scripts/debugReferralCreation.js <referralCode> <username> <email> <walletAddress>');
      process.exit(1);
    }

    console.log('Connecting to database...');
    await sequelize.authenticate();
    console.log('Connection established successfully.');

    console.log(`\nDebug info:`);
    console.log(`Referral Code: ${referralCode}`);
    console.log(`Username: ${username}`);
    console.log(`Email: ${email}`);
    console.log(`Wallet Address: ${walletAddress}`);

    // Check if the referral code is valid
    console.log('\nChecking if referral code is valid...');
    const referrer = await User.findOne({ where: { referralCode } });
    
    if (!referrer) {
      console.error(`ERROR: Referral code '${referralCode}' is not valid. No user found with this code.`);
      process.exit(1);
    }
    
    console.log(`Referral code is valid. Referrer: ${referrer.username} (ID: ${referrer.id})`);

    // Check if the user already exists
    console.log('\nChecking if user already exists...');
    const existingUser = await User.findOne({ 
      where: { 
        walletAddress 
      } 
    });
    
    if (existingUser) {
      console.log(`User already exists: ${existingUser.username} (ID: ${existingUser.id})`);
      
      // Check if this user already has a referral
      const existingReferral = await Referral.findOne({
        where: { referredId: existingUser.id }
      });
      
      if (existingReferral) {
        console.log(`User already has a referral record:`);
        console.log(`Referral ID: ${existingReferral.id}`);
        console.log(`Referrer ID: ${existingReferral.referrerId}`);
        console.log(`Verified: ${existingReferral.verified}`);
        console.log(`XP Awarded: ${existingReferral.xpAwarded}`);
      } else {
        console.log(`User does not have a referral record.`);
      }
    } else {
      console.log(`User does not exist yet.`);
    }

    // Simulate creating a referral
    console.log('\nSimulating referral creation...');
    
    try {
      // Start a transaction
      const transaction = await sequelize.transaction();
      
      try {
        // Create a test user if it doesn't exist
        let user = existingUser;
        
        if (!user) {
          user = await User.create({
            username: username + '_test',
            email: email,
            walletAddress: walletAddress + '_test',
            referralCode: 'TEST' + Math.random().toString(36).substring(2, 7).toUpperCase(),
            xp: 0,
            position: 0
          }, { transaction });
          
          console.log(`Created test user: ${user.username} (ID: ${user.id})`);
        }
        
        // Check if a referral already exists
        const existingReferral = await Referral.findOne({
          where: { referredId: user.id },
          transaction
        });
        
        if (existingReferral) {
          console.log(`Referral already exists for this user.`);
        } else {
          // Create the referral
          const newReferral = await Referral.create({
            referrerId: referrer.id,
            referredId: user.id,
            referralCode: referralCode,
            verified: false,
            xpAwarded: false
          }, { transaction });
          
          console.log(`Test referral created successfully:`);
          console.log(`Referral ID: ${newReferral.id}`);
          console.log(`Referrer ID: ${newReferral.referrerId}`);
          console.log(`Referred ID: ${newReferral.referredId}`);
          console.log(`Verified: ${newReferral.verified}`);
          console.log(`XP Awarded: ${newReferral.xpAwarded}`);
        }
        
        // Rollback the transaction since this is just a test
        await transaction.rollback();
        console.log('\nTest transaction rolled back successfully.');
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    } catch (error) {
      console.error('Error simulating referral creation:', error);
    }

    // Check the Referral model definition
    console.log('\nChecking Referral model definition...');
    console.log('Referral model attributes:');
    
    for (const [key, attribute] of Object.entries(Referral.rawAttributes)) {
      console.log(`${key}: ${attribute.type.key} (${attribute.allowNull ? 'nullable' : 'not nullable'})`);
    }

    // Check the database schema
    console.log('\nChecking database schema...');
    try {
      const [results] = await sequelize.query('SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_name = \'Referrals\'');
      console.log('Referrals table columns:');
      results.forEach(col => {
        console.log(`${col.column_name}: ${col.data_type} (${col.is_nullable === 'YES' ? 'nullable' : 'not nullable'})`);
      });
    } catch (error) {
      console.error('Error checking database schema:', error);
    }

    await sequelize.close();
    console.log('\nDatabase connection closed.');
    
  } catch (error) {
    console.error('Error debugging referral creation:', error);
    process.exit(1);
  }
}

// Run the function
debugReferralCreation();
