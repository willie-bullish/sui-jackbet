/**
 * Script to check the referral table columns in the database
 */

require('dotenv').config();
const { sequelize } = require('../models');

async function checkReferralColumns() {
  try {
    console.log('Checking Referrals table columns...\n');
    
    // Query to get table information for the Referrals table
    const [results] = await sequelize.query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_name = 'referrals'
      ORDER BY ordinal_position;
    `);
    
    if (results.length === 0) {
      console.error('ERROR: Referrals table does not exist in the database!');
      return;
    }
    
    console.log('Referrals Table Columns:');
    console.log('========================');
    
    // Format and display column information
    console.log('Column Name'.padEnd(25) + '| Data Type'.padEnd(20) + '| Nullable'.padEnd(12) + '| Default');
    console.log('-'.repeat(70));
    
    results.forEach(column => {
      console.log(
        column.column_name.padEnd(25) + 
        '| ' + column.data_type.padEnd(18) + 
        '| ' + (column.is_nullable === 'YES' ? 'NULL'.padEnd(10) : 'NOT NULL'.padEnd(10)) + 
        '| ' + (column.column_default || 'NULL')
      );
    });
    
    // Check for required columns
    const requiredColumns = [
      'id',
      'referrer_id',
      'referred_id',
      'referral_code',
      'verified',
      'xp_awarded',
      'created_at',
      'updated_at'
    ];
    
    console.log('\nRequired Column Check:');
    console.log('=====================');
    
    const existingColumns = results.map(col => col.column_name.toLowerCase());
    const missingColumns = [];
    
    requiredColumns.forEach(col => {
      if (!existingColumns.includes(col.toLowerCase())) {
        missingColumns.push(col);
      } else {
        console.log(`✅ ${col} - Found`);
      }
    });
    
    if (missingColumns.length > 0) {
      console.error('\nMISSING COLUMNS:');
      missingColumns.forEach(col => console.error(`❌ ${col} - Missing`));
      console.error('\nYou need to create a migration to add these columns.');
    } else {
      console.log('\n✅ All required columns exist in the Referrals table.');
    }
    
  } catch (error) {
    console.error('Error checking schema:', error);
  } finally {
    await sequelize.close();
  }
}

// Run the check
checkReferralColumns();
