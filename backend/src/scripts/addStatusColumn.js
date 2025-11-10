/**
 * Script to add the status column to the Referrals table
 * Run with: node src/scripts/addStatusColumn.js
 */

const { sequelize } = require('../models');

async function addStatusColumn() {
  try {
    console.log('Connecting to database...');
    await sequelize.authenticate();
    console.log('Connection established successfully.');
    
    // Step 1: Create the ENUM type for status
    console.log('Creating enum_referrals_status type...');
    await sequelize.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'enum_referrals_status') THEN
          CREATE TYPE "enum_referrals_status" AS ENUM ('unverified', 'verified');
        END IF;
      END
      $$;
    `);
    console.log('ENUM type created successfully.');
    
    // Step 2: Add the status column
    console.log('Adding status column...');
    await sequelize.query(`
      ALTER TABLE "Referrals" 
      ADD COLUMN IF NOT EXISTS "status" "enum_referrals_status";
    `);
    console.log('Status column added successfully.');
    
    // Step 3: Migrate data from verified column to status column
    console.log('Migrating data from verified column to status column...');
    await sequelize.query(`
      UPDATE "Referrals" 
      SET "status" = CASE WHEN "verified" = true THEN 'verified'::enum_referrals_status ELSE 'unverified'::enum_referrals_status END
      WHERE "status" IS NULL;
    `);
    console.log('Data migrated successfully.');
    
    // Step 4: Set NOT NULL constraint on status column
    console.log('Setting NOT NULL constraint on status column...');
    await sequelize.query(`
      ALTER TABLE "Referrals" 
      ALTER COLUMN "status" SET NOT NULL;
    `);
    console.log('NOT NULL constraint set successfully.');
    
    // Verify the changes
    const [updatedColumns] = await sequelize.query(`
      SELECT column_name, data_type
      FROM information_schema.columns
      WHERE table_name = 'Referrals';
    `);
    
    console.log('\nUpdated columns:');
    updatedColumns.forEach(col => {
      console.log(`- ${col.column_name}: ${col.data_type}`);
    });
    
    await sequelize.close();
    console.log('\nDatabase connection closed.');
    
  } catch (error) {
    console.error('Error adding status column:', error);
    process.exit(1);
  }
}

// Run the function
addStatusColumn();
