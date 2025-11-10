/**
 * Script to clear all referral records from the database
 * Run with: node src/scripts/clearAllReferrals.js
 */

const { sequelize, Referral } = require('../models');

async function clearAllReferrals() {
  try {
    console.log('Connecting to database...');
    await sequelize.authenticate();
    console.log('Connection established successfully.');

    // Count existing referrals
    const count = await Referral.count();
    console.log(`Found ${count} referral records in the database.`);

    if (count === 0) {
      console.log('No referrals to delete.');
      return;
    }

    // Confirm deletion
    console.log('\n⚠️ WARNING: This will delete ALL referral records from the database! ⚠️');
    console.log('This action cannot be undone. Make sure you have a database backup if needed.');
    console.log('\nTo proceed, press Enter. To cancel, press Ctrl+C.');
    
    // Wait for user input
    await new Promise(resolve => {
      process.stdin.once('data', () => {
        resolve();
      });
    });

    // Delete all referrals
    console.log('\nDeleting all referral records...');
    await Referral.destroy({ where: {}, truncate: true });
    
    // Verify deletion
    const remainingCount = await Referral.count();
    console.log(`Deletion complete. ${remainingCount} referral records remaining.`);

    await sequelize.close();
    console.log('\nDatabase connection closed.');
    
  } catch (error) {
    console.error('Error clearing referrals:', error);
    process.exit(1);
  }
}

// Run the function
clearAllReferrals();
