const express = require('express');
const router = express.Router();
const { User, Task } = require('../models');
const { calculatePosition } = require('../utils');
const { sequelize } = require('../models');
const { REST } = require('@discordjs/rest');
const { Routes } = require('discord-api-types/v10');
const { Client, GatewayIntentBits, ActivityType } = require('discord.js');
const authenticateToken = require('../middleware/auth');
const isAdmin = require('../middleware/isAdmin'); // Assuming isAdmin middleware is defined in this file

// Initialize Discord REST client
const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_BOT_TOKEN);

// Initialize Discord client
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildPresences
  ]
});

// Set up error handling
client.on('error', error => {
  console.error('Discord client error:', error);
});

client.on('warn', info => {
  console.warn('Discord client warning:', info);
});

// Login the client
console.log('Attempting to login Discord bot...');
client.login(process.env.DISCORD_BOT_TOKEN)
  .then(() => {
    console.log('Discord bot login successful!');
  })
  .catch(error => {
    console.error('Discord bot login failed:', error);
  });

// Set up ready event
client.once('ready', () => {
  console.log('Discord bot is ready!');
  console.log('Bot username:', client.user.tag);
  console.log('Bot ID:', client.user.id);
  console.log('Bot is in guilds:', client.guilds.cache.map(guild => guild.name).join(', '));
  
  // Set bot presence
  client.user.setPresence({
    activities: [{
      name: 'Verifying Members',
      type: ActivityType.Watching
    }],
    status: 'online'
  });
});

// Add this at the top of the file
const verificationTimers = new Map();

// Middleware to validate user ID matches authenticated user
const validateUserId = async (req, res, next) => {
  try {
    const requestUserId = parseInt(req.body.userId || req.query.userId);
    const authenticatedUserId = req.user.id; // from auth token

    if (!requestUserId || !authenticatedUserId || requestUserId !== authenticatedUserId) {
      return res.status(403).json({ error: 'Unauthorized access: User ID mismatch' });
    }
    next();
  } catch (error) {
    console.error('Error in user validation:', error);
    res.status(500).json({ error: 'Internal server error during user validation' });
  }
};

// Function to check if a user is a member of the Discord server
const checkDiscordMembership = async (discordId, discordUsername) => {
  try {
    // If we have a Discord ID, try to use the REST API
    if (discordId) {
      try {
        const member = await rest.get(
          Routes.guildMember(process.env.DISCORD_SERVER_ID, discordId)
        );
        console.log(`User ${discordId} is a member of the server`);
        return true;
      } catch (error) {
        if (error.code === 10007) { // Unknown Member error code
          console.log(`User ${discordId} is not a member of the server`);
          return false;
        }
        console.error('Error checking Discord membership by ID:', error);
        // Fall through to username check if ID check fails
      }
    }
    
    // If we don't have a Discord ID or ID check failed, try to use the username
    if (discordUsername) {
      try {
        // Use the Discord client to check by username
        const guild = await client.guilds.fetch(process.env.DISCORD_SERVER_ID);
        const members = await guild.members.fetch();
        
        // Check if any member has the matching username
        const member = members.find(m => 
          m.user.username === discordUsername || 
          m.user.tag === discordUsername ||
          m.displayName === discordUsername
        );
        
        if (member) {
          console.log(`User ${discordUsername} is a member of the server`);
          return true;
        } else {
          console.log(`User ${discordUsername} is not a member of the server`);
          return false;
        }
      } catch (error) {
        console.error('Error checking Discord membership by username:', error);
      }
    }
    
    // If all checks fail, assume the user is not a member
    return false;
  } catch (error) {
    console.error('Error checking Discord membership:', error);
    return false; // Default to false on error
  }
};

// Verify Discord join status
router.post('/verify-join', async (req, res) => {
  try {
    const { userId } = req.body;
    console.log('Verifying Discord join for user:', userId);

    if (!userId) {
      console.log('No userId provided');
      return res.status(400).json({ error: 'User ID is required' });
    }

    const user = await User.findByPk(userId);
    if (!user) {
      console.log('User not found:', userId);
      return res.status(404).json({ error: 'User not found' });
    }

    console.log('User Discord info:', {
      username: user.discordUsername,
      id: user.discordId
    });

    if (!user.discordUsername || !user.discordId) {
      console.log('User has not connected Discord account');
      return res.status(400).json({ error: 'User has not connected Discord account' });
    }

    // Check if user is already a member of the server
    const isMember = await checkDiscordMembership(user.discordId, user.discordUsername);
    console.log('Is user member of server:', isMember);

    if (!isMember) {
      console.log('User is not a member of the server');
      return res.status(400).json({ error: 'User is not a member of the server' });
    }

    // Find or create the Discord join task
    const task = await Task.findOne({
      where: {
        userId,
        taskId: 'discord_join'
      }
    });

    if (!task) {
      console.log('Discord join task not found for user:', userId);
      // Create the task if it doesn't exist
      const newTask = await Task.create({
        userId,
        taskId: 'discord_join',
        type: 'social',
        platform: 'discord',
        xpReward: 125,
        completed: false
      });
      
      console.log('Created new Discord join task for user:', userId);
      
      // Mark task as completed and award XP
      newTask.completed = true;
      await newTask.save();
      
      // Award XP to user
      user.xp += newTask.xpReward; // Using the XP reward from the task
      await user.save();
      
      console.log('Task completed successfully');
      return res.json({ 
        success: true, 
        message: 'Discord join verified successfully' 
      });
    }

    if (task.completed) {
      console.log('Task already completed');
      return res.json({ 
        success: true, 
        message: 'Task already completed',
        alreadyCompleted: true
      });
    }

    // Mark task as completed and award XP
    task.completed = true;
    await task.save();

    // Award XP to user
    user.xp += task.xpReward; // Using the XP reward from the task
    await user.save();

    console.log('Task completed successfully');
    return res.json({ 
      success: true, 
      message: 'Discord join verified successfully' 
    });
  } catch (error) {
    console.error('Error verifying Discord join:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Check Discord join verification status
router.get('/verify-join/status', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.query;
    if (!userId) {
      return res.status(400).json({ error: 'User ID is required' });
    }

    const user = await User.findByPk(userId);
    if (!user || !user.discordUsername || !user.discordId) {
      return res.status(400).json({ error: 'Please connect your Discord account first' });
    }

    const task = await Task.findOne({
      where: {
        userId: userId,
        taskId: 'discord_join'
      }
    });

    if (!task) {
      // Create the task if it doesn't exist
      const newTask = await Task.create({
        userId: userId,
        taskId: 'discord_join',
        type: 'social',
        platform: 'discord',
        xpReward: 125,
        completed: false
      });
      
      console.log('Created new Discord join task for user:', userId);
      
      // Start verification timer
      verificationTimers.set(userId, 300000); // 5 minutes in milliseconds
      
      return res.json({
        success: true,
        status: 'verifying',
        timeRemaining: 300000
      });
    }

    if (task.completed) {
      return res.json({ 
        success: true, 
        status: 'completed',
        message: 'Task already completed',
        alreadyCompleted: true
      });
    }

    const timeRemaining = verificationTimers.get(userId);
    if (!timeRemaining) {
      return res.status(400).json({ error: 'Verification not started' });
    }

    // Decrement time remaining
    const newTimeRemaining = timeRemaining - 10000; // 10 seconds per check
    verificationTimers.set(userId, newTimeRemaining);

    if (newTimeRemaining <= 0) {
      try {
        // Check if user is a member of the server using both ID and username
        const isMember = await checkDiscordMembership(user.discordId, user.discordUsername);

        if (isMember) {
          // Mark task as completed
          await task.update({ completed: true });
          
          // Award XP
          await user.increment('xp', { by: task.xpReward });
          await calculatePosition(userId);

          verificationTimers.delete(userId);
          return res.json({ 
            success: true, 
            status: 'completed',
            message: 'Task completed successfully'
          });
        }
      } catch (error) {
        console.error('Error checking Discord membership:', error);
      }

      // If we get here, the user is not a member of the server
      verificationTimers.delete(userId);
      return res.json({ 
        success: true, 
        status: 'pending',
        message: 'You need to join the Discord server first.'
      });
    }

    res.json({ 
      success: true, 
      status: 'verifying',
      timeRemaining: newTimeRemaining
    });
  } catch (error) {
    console.error('Error checking Discord join status:', error);
    res.status(500).json({ error: 'Failed to check verification status' });
  }
});

// Reset Discord join task
router.post('/reset-task', authenticateToken, isAdmin, async (req, res) => {
  const { userId } = req.body;
  
  if (!userId) {
    return res.status(400).json({ error: 'userId is required' });
  }

  try {
    const task = await Task.findOne({
      where: {
        userId: userId,
        taskId: 'discord_join'
      }
    });

    if (task) {
      task.completed = false;
      task.verificationStartedAt = null;
      await task.save();
      
      // Clear any verification timers
      verificationTimers.delete(parseInt(userId, 10));
      
      return res.json({ 
        success: true,
        message: 'Discord join task reset successfully'
      });
    } else {
      return res.status(404).json({ 
        error: 'Discord join task not found for user'
      });
    }
  } catch (error) {
    console.error('Error resetting Discord join task:', error);
    return res.status(500).json({ 
      error: 'Failed to reset Discord join task',
      details: error.message
    });
  }
});

module.exports = router;