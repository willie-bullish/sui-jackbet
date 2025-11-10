require('dotenv').config();
const cron = require('node-cron');
const resetDailyTasks = require('./scripts/resetDailyTasks');
const { sequelize } = require('./models');

// Ensure database connection is established before starting scheduler
async function startScheduler() {
  try {
    // Test database connection
    await sequelize.authenticate();
    console.log('Database connection established successfully');

    // Schedule the task to run at midnight UTC (00:00)
    cron.schedule('0 0 * * *', async () => {
      console.log('Running scheduled daily task reset at:', new Date().toISOString());
      try {
        await resetDailyTasks();
        console.log('Scheduled daily task reset completed successfully');
      } catch (error) {
        console.error('Scheduled daily task reset failed:', error);
      }
    });

    console.log('Scheduler started. Daily task reset scheduled for midnight UTC');
  } catch (error) {
    console.error('Failed to start scheduler:', error);
    process.exit(1);
  }
}

// Start the scheduler
startScheduler(); 