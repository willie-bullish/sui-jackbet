/**
 * Script to check the exact columns in the Referrals table
 * Run with: node src/scripts/checkExactReferralColumns.js
 */

const { sequelize } = require('../models');

async function checkExactReferralColumns() {
  try {
    console.log('Connecting to database...');
    await sequelize.authenticate();
    console.log('Connection established successfully.');
    
    console.log('\nChecking Referrals table columns...');
    
    // Get all columns from the Referrals table
    const [columns] = await sequelize.query(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_name = 'Referrals'
      ORDER BY ordinal_position;
    `);
    
    console.log('\nReferrals Table Columns:');
    console.log('=======================');
    
    if (columns.length === 0) {
      console.error('ERROR: Referrals table does not exist in the database!');
      return;
    }
    
    // Display column information
    columns.forEach(column => {
      console.log(`${column.column_name.padEnd(20)} | ${column.data_type.padEnd(15)} | ${column.is_nullable === 'YES' ? 'NULL' : 'NOT NULL'}`);
    });
    
    // Check for specific columns we need
    const requiredColumns = [
      'referralCode',
      'verified',
      'xpAwarded'
    ];
    
    const existingColumns = columns.map(col => col.column_name);
    
    console.log('\nChecking for required columns:');
    requiredColumns.forEach(col => {
      // Check for exact match or snake_case version
      const snakeCaseCol = col.replace(/([A-Z])/g, '_$1').toLowerCase();
      const exists = existingColumns.includes(col) || existingColumns.includes(snakeCaseCol);
      console.log(`- ${col}: ${exists ? 'EXISTS' : 'MISSING'}`);
      
      if (exists) {
        // Show the actual column name in the database
        const actualCol = existingColumns.includes(col) ? col : snakeCaseCol;
        console.log(`  (Found as: ${actualCol})`);
      }
    });
    
    // Try to create a test referral to see if it works
    console.log('\nTrying to create a test referral...');
    try {
      const [result] = await sequelize.query(`
        INSERT INTO "Referrals" ("referrerId", "referredId", "referralCode", "verified", "xpAwarded", "createdAt", "updatedAt")
        VALUES (1, 999, 'TEST123', false, false, NOW(), NOW())
        RETURNING *;
      `);
      
      console.log('Test referral created successfully:');
      console.log(result[0]);
      
      // Clean up the test referral
      await sequelize.query(`DELETE FROM "Referrals" WHERE "referredId" = 999;`);
      console.log('Test referral deleted.');
    } catch (error) {
      console.error('Error creating test referral:', error.message);
      
      // Check if the error is about missing columns
      if (error.message.includes('column') && error.message.includes('does not exist')) {
        console.log('\nERROR DETAILS: The database is missing columns that are defined in your model.');
        console.log('You need to run a migration to add these columns to the database.');
      }
    }
    
    await sequelize.close();
    console.log('\nDatabase connection closed.');
    
  } catch (error) {
    console.error('Error checking Referrals table:', error);
    process.exit(1);
  }
}

// Run the function
checkExactReferralColumns();
