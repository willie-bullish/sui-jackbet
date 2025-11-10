// Script to update admin status for a user
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { sequelize, User } = require('../src/models');

async function updateAdminStatus(userId, isAdmin) {
  try {
    console.log(`Updating admin status for user ${userId} to ${isAdmin}`);
    
    // Find the user
    const user = await User.findByPk(userId);
    
    if (!user) {
      console.error(`User with ID ${userId} not found`);
      return false;
    }
    
    // Update admin status
    user.isAdmin = isAdmin;
    await user.save();
    
    console.log(`Successfully updated user ${userId} (${user.username})`);
    console.log('User details:', {
      id: user.id,
      username: user.username,
      walletAddress: user.walletAddress,
      isAdmin: user.isAdmin
    });
    
    return true;
  } catch (error) {
    console.error('Error updating admin status:', error);
    return false;
  } finally {
    // Close the database connection
    await sequelize.close();
  }
}

// Get command line arguments
const userId = process.argv[2];
const adminStatus = process.argv[3] === 'true';

if (!userId) {
  console.log('Usage: node update-admin.js <userId> <true|false>');
  process.exit(1);
}

// Run the update function
updateAdminStatus(userId, adminStatus)
  .then(success => {
    if (success) {
      console.log('Operation completed successfully');
    } else {
      console.log('Operation failed');
    }
    process.exit(0);
  })
  .catch(err => {
    console.error('Unhandled error:', err);
    process.exit(1);
  });
