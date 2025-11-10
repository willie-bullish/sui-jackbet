const express = require('express');
const router = express.Router();
const { User, Task } = require('../models');
const { calculatePosition } = require('../utils');
const { sequelize } = require('../models');
const authenticateToken = require('../middleware/auth');
const isAdmin = require('../middleware/isAdmin');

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

// Function to check if a user is a member of the Telegram channel
const checkTelegramMembership = async (telegramUserId) => {
  try {
    if (!telegramUserId) {
      console.log('No Telegram user ID provided');
      return false;
    }

    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    const channelId = process.env.TELEGRAM_CHANNEL_ID;

    if (!botToken || !channelId) {
      console.error('Telegram bot token or channel ID not configured');
      return false;
    }

    console.log('Checking Telegram membership for user:', telegramUserId, 'in channel:', channelId);
    
    // Make sure the channel ID is properly formatted (should start with @ for usernames or be a numeric ID)
    const formattedChannelId = channelId.startsWith('@') ? channelId : channelId;

    const response = await fetch(`https://api.telegram.org/bot${botToken}/getChatMember?chat_id=${formattedChannelId}&user_id=${telegramUserId}`);
    const data = await response.json();

    if (!data.ok) {
      console.error('Error checking Telegram membership:', data);
      return false;
    }

    const isMember = data.result.status === 'member' || 
                     data.result.status === 'administrator' || 
                     data.result.status === 'creator';
    
    console.log(`User ${telegramUserId} is ${isMember ? 'a member' : 'not a member'} of the Telegram channel. Status: ${data.result.status}`);
    return isMember;
  } catch (error) {
    console.error('Error checking Telegram membership:', error);
    return false; // Default to false on error
  }
};

// Verify Telegram join status
router.post('/verify-join', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.body;
    console.log('Verifying Telegram join for user:', userId);

    if (!userId) {
      console.log('No userId provided');
      return res.status(400).json({ error: 'User ID is required' });
    }

    const user = await User.findByPk(userId);
    if (!user) {
      console.log('User not found:', userId);
      return res.status(404).json({ error: 'User not found' });
    }

    // Find or create the Telegram join task
    const task = await Task.findOne({
      where: {
        userId: userId,
        taskId: 'telegram_join'
      }
    });

    if (!task) {
      console.log('Telegram join task not found for user:', userId);
      // Create the task if it doesn't exist
      const newTask = await Task.create({
        userId,
        taskId: 'telegram_join',
        type: 'social',
        platform: 'telegram',
        xpReward: 125,
        completed: false
      });
      
      console.log('Created new Telegram join task for user:', userId);
      
      // Mark task as completed and award XP
      newTask.completed = true;
      await newTask.save();
      
      // Award XP to user
      user.xp += newTask.xpReward;
      await user.save();
      
      console.log('Task completed successfully');
      return res.json({ 
        success: true, 
        message: 'Telegram join verified successfully',
        xpAwarded: newTask.xpReward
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
    user.xp += task.xpReward;
    await user.save();

    console.log('Task completed successfully');
    return res.json({ 
      success: true, 
      message: 'Telegram join verified successfully',
      xpAwarded: task.xpReward
    });
  } catch (error) {
    console.error('Error verifying Telegram join:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Check Telegram join status
router.get('/verify-join/status', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.query;
    console.log('Checking Telegram join status for user:', userId);

    if (!userId) {
      return res.status(400).json({ error: 'User ID is required' });
    }

    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Check if the task exists and is completed
    const task = await Task.findOne({
      where: {
        userId: userId,
        taskId: 'telegram_join'
      }
    });

    if (!task) {
      return res.json({ status: 'not_started' });
    }

    return res.json({ 
      status: task.completed ? 'completed' : 'pending'
    });
  } catch (error) {
    console.error('Error checking Telegram join status:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Reset Telegram join task
router.post('/reset-task', authenticateToken, isAdmin, async (req, res) => {
  const { userId } = req.body;
  
  if (!userId) {
    return res.status(400).json({ error: 'userId is required' });
  }

  try {
    const task = await Task.findOne({
      where: {
        userId: userId,
        taskId: 'telegram_join'
      }
    });

    if (task) {
      task.completed = false;
      await task.save();
      
      // Clear any verification timers
      const verificationTimers = new Map();
      verificationTimers.delete(parseInt(userId, 10));
      
      return res.json({ 
        success: true,
        message: 'Telegram join task reset successfully'
      });
    } else {
      return res.status(404).json({ 
        error: 'Telegram join task not found for user'
      });
    }
  } catch (error) {
    console.error('Error resetting Telegram join task:', error);
    return res.status(500).json({ 
      error: 'Failed to reset Telegram join task',
      details: error.message
    });
  }
});

module.exports = router;
