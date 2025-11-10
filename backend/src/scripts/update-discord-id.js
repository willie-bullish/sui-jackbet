// Script to update Discord ID for a user
const { sequelize, User } = require('../models');

async function updateDiscordId() {
  try {
    // Find the user with Discord username 'general_zeus'
    const user = await User.findOne({
      where: {
        discordUsername: 'general_zeus'
      }
    });

    if (!user) {
      console.error('User with Discord username "general_zeus" not found');
      process.exit(1);
    }

    console.log('Found user:', user.id);
    
    // Update the Discord ID
    user.discordId = '1234567890'; // This is a placeholder ID
    await user.save();
    
    console.log('Successfully updated Discord ID for user:', user.id);
    process.exit(0);
  } catch (error) {
    console.error('Error updating Discord ID:', error);
    process.exit(1);
  }
}

// Run the function
updateDiscordId();
