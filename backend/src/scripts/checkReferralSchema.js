/**
 * Script to check the referral table schema in the database
 * This will verify if all required columns exist
 */

require('dotenv').config();
const { sequelize } = require('../models');

async function checkReferralSchema() {
  try {
    console.log('Checking Referrals table schema...');
    
    // Query to get table information for the Referrals table
    const [results] = await sequelize.query(`
      SELECT column_name, data_type, column_default, is_nullable
      FROM information_schema.columns
      WHERE table_name = 'Referrals'
      ORDER BY ordinal_position;
    `);
    
    console.log('\nReferrals Table Schema:');
    console.log('=======================');
    
    if (results.length === 0) {
      console.error('ERROR: Referrals table does not exist in the database!');
      return;
    }
    
    // Display column information
    results.forEach(column => {
      console.log(`${column.column_name.padEnd(20)} | ${column.data_type.padEnd(15)} | ${column.is_nullable === 'YES' ? 'NULL' : 'NOT NULL'} | Default: ${column.column_default || 'NULL'}`);
    });
    
    // Check for required columns
    const requiredColumns = [
      'id',
      'referrerId',
      'referredId',
      'referralCode',
      'verified',
      'xpAwarded'
    ];
    
    const missingColumns = [];
    const existingColumns = results.map(col => col.column_name);
    
    requiredColumns.forEach(col => {
      // Check for exact match or snake_case version
      const snakeCaseCol = col.replace(/([A-Z])/g, '_$1').toLowerCase();
      if (!existingColumns.includes(col) && !existingColumns.includes(snakeCaseCol)) {
        missingColumns.push(col);
      }
    });
    
    if (missingColumns.length > 0) {
      console.error('\nMISSING COLUMNS:');
      missingColumns.forEach(col => console.error(`- ${col}`));
      console.error('\nYou need to create a migration to add these columns.');
    } else {
      console.log('\nAll required columns exist in the Referrals table.');
    }
    
    // Check for indexes on the table
    const [indexes] = await sequelize.query(`
      SELECT indexname, indexdef
      FROM pg_indexes
      WHERE tablename = 'Referrals';
    `);
    
    console.log('\nTable Indexes:');
    console.log('==============');
    
    if (indexes.length === 0) {
      console.log('No indexes found on the Referrals table.');
    } else {
      indexes.forEach(idx => {
        console.log(`${idx.indexname}: ${idx.indexdef}`);
      });
    }
    
    // Recommended indexes if not present
    const recommendedIndexes = [
      { columns: ['referrerId'], reason: 'For faster lookup of referrals by referrer' },
      { columns: ['referredId'], reason: 'For faster lookup of referrals by referred user' },
      { columns: ['verified'], reason: 'For faster filtering of verified/unverified referrals' }
    ];
    
    const existingIndexDefs = indexes.map(idx => idx.indexdef.toLowerCase());
    const missingIndexes = [];
    
    recommendedIndexes.forEach(rec => {
      const columnList = rec.columns.join(', ');
      const found = existingIndexDefs.some(idx => 
        rec.columns.every(col => {
          // Check for both camelCase and snake_case versions in the index
          const snakeCaseCol = col.replace(/([A-Z])/g, '_$1').toLowerCase();
          return idx.includes(`(${col})`) || idx.includes(`(${snakeCaseCol})`);
        })
      );
      
      if (!found) {
        missingIndexes.push({ columns: columnList, reason: rec.reason });
      }
    });
    
    if (missingIndexes.length > 0) {
      console.log('\nRECOMMENDED INDEXES TO ADD:');
      missingIndexes.forEach(idx => {
        console.log(`- Index on (${idx.columns}): ${idx.reason}`);
      });
    }
    
  } catch (error) {
    console.error('Error checking schema:', error);
  } finally {
    await sequelize.close();
  }
}

// Run the check
checkReferralSchema();
