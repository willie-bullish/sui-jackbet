/**
 * Script to fix the Referral model by removing the unique constraint on referredId
 * Run with: node src/scripts/fixReferralModel.js
 */

const { sequelize } = require('../models');

async function fixReferralModel() {
  try {
    console.log('Connecting to database...');
    await sequelize.authenticate();
    console.log('Connection established successfully.');

    console.log('\nRemoving unique constraint from referredId in Referrals table...');
    
    // Use raw SQL to remove the unique constraint
    await sequelize.query('ALTER TABLE "Referrals" DROP CONSTRAINT IF EXISTS "Referrals_referredId_key";');
    
    console.log('Unique constraint removed successfully.');
    
    // Verify the change
    const [indexes] = await sequelize.query(`
      SELECT indexname, indexdef
      FROM pg_indexes
      WHERE tablename = 'Referrals';
    `);
    
    console.log('\nCurrent indexes on Referrals table:');
    indexes.forEach(index => {
      console.log(`- ${index.indexname}: ${index.indexdef}`);
    });
    
    console.log('\nNow updating the Referral model in the code...');
    console.log('Please edit src/models/Referral.js and remove the "unique: true" line from the referredId field.');
    
    await sequelize.close();
    console.log('\nDatabase connection closed.');
    
  } catch (error) {
    console.error('Error fixing Referral model:', error);
    process.exit(1);
  }
}

// Run the function
fixReferralModel();
