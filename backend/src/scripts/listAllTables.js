/**
 * Script to list all tables in the database
 */

require('dotenv').config();
const { sequelize } = require('../models');

async function listAllTables() {
  try {
    console.log('Listing all tables in the database...\n');
    
    // Query to get all tables in the database
    const [results] = await sequelize.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
      ORDER BY table_name;
    `);
    
    if (results.length === 0) {
      console.log('No tables found in the database.');
      return;
    }
    
    console.log('Tables in Database:');
    console.log('==================');
    
    results.forEach((row, index) => {
      console.log(`${index + 1}. ${row.table_name}`);
    });
    
  } catch (error) {
    console.error('Error listing tables:', error);
  } finally {
    await sequelize.close();
  }
}

// Run the function
listAllTables();
