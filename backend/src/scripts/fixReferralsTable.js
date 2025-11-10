/**
 * Script to fix the Referrals table by adding the status column
 * Run with: node src/scripts/fixReferralsTable.js
 */

const { sequelize } = require('../models');

async function fixReferralsTable() {
  try {
    console.log('Connecting to database...');
    await sequelize.authenticate();
    console.log('Connection established successfully.');
    
    // Check if the status column already exists
    const [columns] = await sequelize.query(`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_name = 'Referrals';
    `);
    
    const columnNames = columns.map(col => col.column_name);
    console.log('Existing columns:', columnNames.join(', '));
    
    if (columnNames.includes('status')) {
      console.log('Status column already exists. No migration needed.');
      await sequelize.close();
      return;
    }
    
    console.log('\nMigrating Referrals table to use status column...');
    
    // Run the migration in a transaction
    const transaction = await sequelize.transaction();
    
    try {
      // Step 1: Add the referralCode column if it doesn't exist
      if (!columnNames.includes('referralCode')) {
        console.log('Adding referralCode column...');
        await sequelize.query(`
          ALTER TABLE "Referrals" 
          ADD COLUMN "referralCode" VARCHAR(255) NOT NULL DEFAULT 'LEGACY';
        `, { transaction });
        console.log('referralCode column added.');
      }
      
      // Step 2: Create the ENUM type for status
      console.log('Creating enum_referrals_status type...');
      await sequelize.query(`
        DO $$
        BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'enum_referrals_status') THEN
            CREATE TYPE "enum_referrals_status" AS ENUM ('unverified', 'verified');
          END IF;
        END
        $$;
      `, { transaction });
      
      // Step 3: Add the status column
      console.log('Adding status column...');
      await sequelize.query(`
        ALTER TABLE "Referrals" 
        ADD COLUMN "status" "enum_referrals_status";
      `, { transaction });
      
      // Step 4: Migrate data from verified column to status column
      console.log('Migrating data from verified column to status column...');
      await sequelize.query(`
        UPDATE "Referrals" 
        SET "status" = CASE WHEN "verified" = true THEN 'verified' ELSE 'unverified' END;
      `, { transaction });
      
      // Step 5: Set NOT NULL constraint on status column
      console.log('Setting NOT NULL constraint on status column...');
      await sequelize.query(`
        ALTER TABLE "Referrals" 
        ALTER COLUMN "status" SET NOT NULL;
      `, { transaction });
      
      // Step 6: Create an index on the status column
      console.log('Creating index on status column...');
      await sequelize.query(`
        CREATE INDEX IF NOT EXISTS "referrals_status_idx" ON "Referrals" ("status");
      `, { transaction });
      
      // Commit the transaction
      await transaction.commit();
      console.log('Migration completed successfully!');
      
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
      
    } catch (error) {
      await transaction.rollback();
      console.error('Error during migration:', error);
      throw error;
    }
    
    await sequelize.close();
    console.log('\nDatabase connection closed.');
    
  } catch (error) {
    console.error('Error fixing Referrals table:', error);
    process.exit(1);
  }
}

// Run the function
fixReferralsTable();
