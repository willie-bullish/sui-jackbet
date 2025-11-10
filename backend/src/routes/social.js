const express = require('express');
const router = express.Router();
const { User, Task } = require('../models');
const { calculatePosition } = require('../utils');
const authenticateToken = require('../middleware/auth');
const { Op } = require('sequelize');
const { sequelize } = require('../models');

// Connect social account
router.post('/connect/:platform', async (req, res) => {
  try {
    const { userId, username, code } = req.body;
    const platform = req.params.platform;

    // Find the social connection task
    const task = await Task.findOne({
      where: {
        userId,
        taskId: `${platform}_connect`,
        completed: false
      }
    });

    if (!task) {
      return res.status(404).json({ error: 'Task not found or already completed' });
    }

    // In a real implementation, verify the OAuth code
    // For now, just mark as completed
    await task.update({
      completed: true,
      platform,
      username
    });

    // Award XP
    const user = await User.findByPk(userId);
    await user.increment('xp', { by: task.xpReward });
    await calculatePosition(userId);

    // Get updated user data
    const updatedUser = await User.findByPk(userId, {
      include: ['Tasks']
    });

    res.json(updatedUser);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Verify social follow/join
router.post('/verify/:platform', async (req, res) => {
  try {
    const { userId, action } = req.body;
    const platform = req.params.platform;

    const task = await Task.findOne({
      where: {
        userId,
        taskId: `${platform}_${action}`,
        completed: false
      }
    });

    if (!task) {
      return res.status(404).json({ error: 'Task not found or already completed' });
    }

    // In a real implementation, verify the follow/join status
    // For now, just mark as completed
    await task.update({ completed: true });

    // Award XP
    const user = await User.findByPk(userId);
    await user.increment('xp', { by: task.xpReward });
    await calculatePosition(userId);

    res.json({ success: true });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Reset all social connection tasks
router.post('/reset-tasks', async (req, res) => {
  try {
    const { userId } = req.body;
    if (!userId) {
      return res.status(400).json({ error: 'User ID is required' });
    }

    // Start a transaction
    const transaction = await sequelize.transaction();

    try {
      // Reset Discord task
      await Task.update(
        { 
          completed: false,
          username: null,
          verificationCode: null
        },
        { 
          where: { 
            userId,
            taskId: 'discord_connect'
          },
          transaction 
        }
      );

      // Reset Telegram task
      await Task.update(
        { 
          completed: false,
          username: null,
          verificationCode: null
        },
        { 
          where: { 
            userId,
            taskId: 'telegram_connect'
          },
          transaction 
        }
      );

      // Reset Gmail task
      await Task.update(
        { 
          completed: false,
          username: null,
          verificationCode: null
        },
        { 
          where: { 
            userId,
            taskId: 'gmail_connect'
          },
          transaction 
        }
      );

      // Update user's social connection status
      await User.update(
        {
          discordUsername: null,
          telegramUsername: null,
          gmailConnected: false
        },
        {
          where: { id: userId },
          transaction
        }
      );

      await transaction.commit();

      res.json({ 
        success: true,
        message: 'All social connection tasks have been reset'
      });
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  } catch (error) {
    console.error('Error resetting social tasks:', error);
    res.status(500).json({ error: 'Failed to reset social tasks' });
  }
});

module.exports = router;
