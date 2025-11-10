/**
 * Simple script to check if the status column exists in the Referrals table
 * Run with: node src/scripts/checkReferralStatus.js
 */

const { sequelize } = require('../models');

async function checkReferralStatus() {
  try {
    console.log('Connecting to database...');
    await sequelize.authenticate();
    console.log('Connection established successfully.');

    // Check if the status column exists
    console.log('\nChecking if status column exists in Referrals table...');
    const [columns] = await sequelize.query(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_name = 'Referrals';
    `);
    
    console.log('Referrals table columns:');
    columns.forEach(col => {
      console.log(`- ${col.column_name}: ${col.data_type} (${col.is_nullable === 'YES' ? 'NULL' : 'NOT NULL'})`);
    });

    // Check for status column
    const statusColumn = columns.find(col => col.column_name === 'status');
    if (statusColumn) {
      console.log('\nStatus column exists with data type:', statusColumn.data_type);
    } else {
      console.log('\nWARNING: Status column does not exist!');
      
      // Check if verified column exists (old schema)
      const verifiedColumn = columns.find(col => col.column_name === 'verified');
      if (verifiedColumn) {
        console.log('Old verified column exists. Need to migrate to status column.');
      }
    }

    await sequelize.close();
    console.log('\nDatabase connection closed.');
    
  } catch (error) {
    console.error('Error checking referral status:', error);
    process.exit(1);
  }
}

// Run the function
checkReferralStatus();
