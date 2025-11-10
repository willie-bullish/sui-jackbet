const express = require('express');
const router = express.Router();
const { User, Task, sequelize } = require('../models');
const { calculatePosition } = require('../utils');
const authenticateToken = require('../middleware/auth');
const validateUserId = require('../middleware/validateUserId');
const isAdmin = require('../middleware/isAdmin');

// Verify YouTube subscription (trust-based)
router.post('/verify-subscribe', authenticateToken, validateUserId, async (req, res) => {
  const { userId } = req.body;
  
  if (!userId) {
    return res.status(400).json({ error: 'userId is required' });
  }

  try {
    const user = await User.findByPk(userId);
    
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Check if subscribe task exists and is completed
    let task = await Task.findOne({
      where: {
        userId: userId,
        taskId: 'youtube_subscribe'
      }
    });
    
    if (task && task.completed) {
      return res.status(400).json({ error: 'Task already completed' });
    }

    if (!task) {
      task = await Task.create({
        userId: userId,
        taskId: 'youtube_subscribe',
        type: 'social',
        platform: 'youtube',
        xpReward: 250,
        completed: false
      });
    }

    // Trust-based verification (no actual API verification)
    try {
      // Use individual updates instead of a transaction to avoid connection issues
      // Mark task as completed
      await task.update({ completed: true });
      
      // Award XP
      const newXp = user.xp + task.xpReward;
      await user.update({ xp: newXp });
      
      // Update user position
      const position = await calculatePosition(user.id, newXp);
      
      return res.json({ 
        success: true, 
        message: 'Successfully verified YouTube subscription', 
        xpAwarded: task.xpReward,
        newPosition: position
      });
    } catch (error) {
      console.error('Error updating user after YouTube verification:', error);
      return res.status(500).json({ error: 'Failed to update user after verification' });
    }
  } catch (error) {
    console.error('Error verifying YouTube subscription:', error);
    res.status(500).json({ error: 'Failed to verify YouTube subscription status' });
  }
});

// Get YouTube subscription status
router.get('/status/:userId', authenticateToken, async (req, res) => {
  const { userId } = req.params;
  
  try {
    const task = await Task.findOne({
      where: {
        userId: userId,
        taskId: 'youtube_subscribe'
      }
    });
    
    if (!task) {
      return res.json({
        status: 'not_started',
        remainingTime: 0
      });
    }
    
    if (task.completed) {
      return res.json({
        status: 'completed',
        remainingTime: 0
      });
    }
    
    return res.json({
      status: 'pending',
      remainingTime: 0
    });
  } catch (error) {
    console.error('Error checking YouTube status:', error);
    res.status(500).json({ error: 'Failed to check YouTube status' });
  }
});

// Reset YouTube task (admin only)
router.post('/reset-task', authenticateToken, isAdmin, async (req, res) => {
  const { userId } = req.body;
  
  if (!userId) {
    return res.status(400).json({ error: 'userId is required' });
  }

  try {
    const task = await Task.findOne({
      where: {
        userId: userId,
        taskId: 'youtube_subscribe'
      }
    });

    if (task) {
      // If task was completed, subtract XP from user
      if (task.completed) {
        const user = await User.findByPk(userId);
        if (user) {
          await user.update({ xp: user.xp - task.xpReward });
          // Recalculate user position
          await calculatePosition(userId);
        }
      }
      
      // Reset task instead of deleting it
      await task.update({
        completed: false,
        verificationStartedAt: null
      });
      
      return res.json({ 
        success: true, 
        message: 'YouTube subscription task reset successfully' 
      });
    } else {
      return res.status(404).json({ 
        error: 'YouTube subscription task not found for user'
      });
    }
  } catch (error) {
    console.error('Error resetting YouTube task:', error);
    return res.status(500).json({ 
      error: 'Failed to reset YouTube task',
      details: error.message
    });
  }
});

module.exports = router;