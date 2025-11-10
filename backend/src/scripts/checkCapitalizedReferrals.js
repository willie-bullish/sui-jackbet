/**
 * Script to check the Referrals table columns in the database (with proper capitalization)
 */

require('dotenv').config();
const { sequelize } = require('../models');

async function checkReferralColumns() {
  try {
    console.log('Checking Referrals table columns...\n');
    
    // Query to get table information for the Referrals table (with proper capitalization)
    const [results] = await sequelize.query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_name = 'Referrals'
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
    
    // Check for required columns (using actual column names from the database)
    const requiredColumns = [
      'id',
      'referrerId',
      'referredId',
      'referralCode',
      'verified',
      'xpAwarded',
      'createdAt',
      'updatedAt'
    ];
    
    console.log('\nRequired Column Check:');
    console.log('=====================');
    
    const existingColumns = results.map(col => col.column_name);
    const missingColumns = [];
    
    requiredColumns.forEach(col => {
      if (!existingColumns.includes(col)) {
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
