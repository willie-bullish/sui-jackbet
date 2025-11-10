/**
 * Script to verify the referral system is working properly
 * Run with: node src/scripts/verifyReferralSystem.js
 */

const { sequelize, User, Referral } = require('../models');

async function verifyReferralSystem() {
  try {
    console.log('Connecting to database...');
    await sequelize.authenticate();
    console.log('Connection established successfully.');

    // 1. Check the Referrals table structure
    console.log('\n1. Checking Referrals table structure...');
    const [columns] = await sequelize.query(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_name = 'Referrals'
      ORDER BY ordinal_position;
    `);
    
    console.log('Referrals table columns:');
    columns.forEach(col => {
      console.log(`- ${col.column_name}: ${col.data_type} (${col.is_nullable === 'YES' ? 'NULL' : 'NOT NULL'})`);
    });

    // 2. Check if the status column exists
    const statusColumn = columns.find(col => col.column_name === 'status');
    if (statusColumn) {
      console.log('\nStatus column exists with data type:', statusColumn.data_type);
      
      // Check if it's an ENUM type
      if (statusColumn.data_type.includes('enum')) {
        const [enumValues] = await sequelize.query(`
          SELECT e.enumlabel
          FROM pg_enum e
          JOIN pg_type t ON e.enumtypid = t.oid
          WHERE t.typname = 'enum_referrals_status';
        `);
        
        console.log('Status column enum values:', enumValues.map(v => v.enumlabel).join(', '));
      }
    } else {
      console.log('\nWARNING: Status column does not exist!');
      
      // Check if verified column exists (old schema)
      const verifiedColumn = columns.find(col => col.column_name === 'verified');
      if (verifiedColumn) {
        console.log('Old verified column exists. Need to migrate to status column.');
      }
    }

    // 3. Test creating a referral
    console.log('\n2. Testing referral creation...');
    
    // Find or create a test referrer
    let referrer = await User.findOne({ where: { username: 'test_referrer' } });
    if (!referrer) {
      console.log('Creating test referrer...');
      referrer = await User.create({
        username: 'test_referrer',
        email: 'test_referrer@example.com',
        walletAddress: 'test_referrer_wallet_' + Date.now(),
        referralCode: 'TESTR' + Math.random().toString(36).substring(2, 7).toUpperCase(),
        xp: 0,
        position: 0
      });
      console.log(`Created test referrer: ID=${referrer.id}, Username=${referrer.username}, ReferralCode=${referrer.referralCode}`);
    } else {
      console.log(`Using existing test referrer: ID=${referrer.id}, Username=${referrer.username}, ReferralCode=${referrer.referralCode}`);
    }
    
    // Create a test referred user
    const testUsername = 'test_referred_' + Date.now();
    console.log(`Creating test referred user: ${testUsername}...`);
    const referred = await User.create({
      username: testUsername,
      email: `${testUsername}@example.com`,
      walletAddress: 'test_referred_wallet_' + Date.now(),
      referralCode: 'TESTE' + Math.random().toString(36).substring(2, 7).toUpperCase(),
      xp: 0,
      position: 0
    });
    console.log(`Created test referred user: ID=${referred.id}, Username=${referred.username}`);
    
    // Create an unverified referral
    console.log('Creating unverified referral...');
    const referral = await Referral.create({
      referrerId: referrer.id,
      referredId: referred.id,
      referralCode: referrer.referralCode,
      status: 'unverified',
      xpAwarded: false
    });
    
    console.log(`Created unverified referral: ID=${referral.id}, Status=${referral.status}`);
    
    // 4. Test fetching unverified referrals
    console.log('\n3. Testing fetching unverified referrals...');
    const unverifiedReferrals = await Referral.findAll({
      where: { 
        referrerId: referrer.id,
        status: 'unverified'
      },
      include: [{
        model: User,
        as: 'referred',
        attributes: ['id', 'username']
      }]
    });
    
    console.log(`Found ${unverifiedReferrals.length} unverified referrals for referrer ${referrer.id}`);
    unverifiedReferrals.forEach(r => {
      console.log(`- Referral ID=${r.id}, ReferredUser=${r.referred?.username || 'Unknown'}, Status=${r.status}`);
    });
    
    // 5. Test verifying a referral
    console.log('\n4. Testing referral verification...');
    console.log(`Verifying referral ID=${referral.id}...`);
    
    referral.status = 'verified';
    await referral.save();
    
    // Reload to verify the change
    await referral.reload();
    console.log(`Referral status after verification: ${referral.status}`);
    
    // 6. Test fetching verified referrals
    console.log('\n5. Testing fetching verified referrals...');
    const verifiedReferrals = await Referral.findAll({
      where: { 
        referrerId: referrer.id,
        status: 'verified'
      },
      include: [{
        model: User,
        as: 'referred',
        attributes: ['id', 'username']
      }]
    });
    
    console.log(`Found ${verifiedReferrals.length} verified referrals for referrer ${referrer.id}`);
    verifiedReferrals.forEach(r => {
      console.log(`- Referral ID=${r.id}, ReferredUser=${r.referred?.username || 'Unknown'}, Status=${r.status}`);
    });
    
    // 7. Clean up test data
    console.log('\n6. Cleaning up test data...');
    await referral.destroy();
    await referred.destroy();
    console.log('Test data cleaned up.');
    
    console.log('\nReferral system verification completed successfully!');
    await sequelize.close();
    
  } catch (error) {
    console.error('Error verifying referral system:', error);
    process.exit(1);
  }
}

// Run the function
verifyReferralSystem();
