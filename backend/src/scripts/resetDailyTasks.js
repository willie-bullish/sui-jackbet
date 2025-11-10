const path = require('path');
const envPath = path.resolve(__dirname, '../../.env');
console.log('Loading environment variables from:', envPath);
require('dotenv').config({ path: envPath });

// Log all environment variables (excluding sensitive ones)
console.log('Environment variables loaded:', {
  NODE_ENV: process.env.NODE_ENV,
  PG_HOST: process.env.PG_HOST,
  PG_PORT: process.env.PG_PORT,
  PG_DATABASE: process.env.PG_DATABASE,
  PG_USER: process.env.PG_USER,
  // Don't log PG_PASSWORD for security
});

const { Task, User } = require('../models');
const { Op } = require('sequelize');
const { sequelize } = require('../models');

// Log database configuration (without password)
console.log('Database configuration:', {
  host: process.env.PG_HOST,
  port: process.env.PG_PORT,
  database: process.env.PG_DATABASE,
  user: process.env.PG_USER
});

async function resetDailyTasks() {
  try {
    // Test database connection
    await sequelize.authenticate();
    console.log('Database connection established successfully');

    console.log('Starting daily task reset at:', new Date().toISOString());

    // Reset all daily tasks in a single query
    const [updatedTasks] = await Task.update(
      {
        completed: false,
        next_claim_time: null
      },
      {
        where: {
          type: 'daily'
        },
        returning: true
      }
    );

    console.log(`Reset ${updatedTasks} daily tasks`);

    // Clear last_daily_checkin for all users in a single query
    const [updatedUsers] = await User.update(
      {
        last_daily_checkin: null
      },
      {
        where: {
          last_daily_checkin: {
            [Op.not]: null
          }
        },
        returning: true
      }
    );

    console.log(`Cleared last_daily_checkin for ${updatedUsers} users`);

    console.log('Daily task reset completed successfully');
  } catch (error) {
    console.error('Error resetting daily tasks:', error);
    throw error;
  } finally {
    // Close the database connection
    await sequelize.close();
  }
}

// Export the function
module.exports = resetDailyTasks;

// If this script is run directly (not imported)
if (require.main === module) {
  resetDailyTasks()
    .then(() => {
      console.log('Script completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Script failed:', error);
      process.exit(1);
    });
} 