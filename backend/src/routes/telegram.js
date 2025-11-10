const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const { User, Task } = require('../models');
const { calculatePosition } = require('../utils');
const { sequelize } = require('../models');
const authenticateToken = require('../middleware/auth');
const isAdmin = require('../middleware/isAdmin');
const validateUserId = require('../middleware/validateUserId');

// Step 1: Start Telegram OAuth - get auth URL
router.get('/login', async (req, res) => {
  const { userId } = req.query;
  if (!userId) {
    return res.status(400).json({ error: 'userId is required' });
  }

  try {
    const botUsername = process.env.TELEGRAM_BOT_USERNAME;
    const botId = process.env.TELEGRAM_BOT_ID;

    if (!botUsername || !botId) {
      throw new Error('Telegram bot configuration is missing');
    }

    const authUrl = `https://t.me/${botUsername}?start=${userId}`;
    res.json({ url: authUrl });
  } catch (error) {
    console.error('Error in Telegram login:', error);
    res.status(500).json({ error: 'Failed to initiate Telegram login' });
  }
});

// Handle incoming Telegram messages
router.post('/webhook', async (req, res) => {
  // Send immediate response to Telegram
  res.status(200).send('OK');

  try {
    console.log('Received Telegram webhook:', JSON.stringify(req.body, null, 2));
    
    // Validate that this is a real Telegram webhook
    const { message } = req.body;
    if (!message || !message.from || !message.from.id) {
      console.log('Invalid Telegram webhook payload');
      return;
    }

    const { text, chat, from } = message;
    if (!text || !chat) {
      console.log('Missing required message fields');
      return;
    }

    console.log('Processing message:', { 
      text, 
      chatId: chat.id, 
      username: from.username || `user_${from.id}` 
    });
    
    if (text.startsWith('/start')) {
      const userId = text.split(' ')[1];
      if (!userId) {
        console.log('No userId in start command');
        return;
      }

      const verificationCode = Math.random().toString(36).substring(2, 8).toUpperCase();
      
      console.log('Generating verification code:', {
        userId,
        verificationCode,
        chatId: chat.id,
        username: from.username || `user_${from.id}`
      });

      // Send verification code immediately
      const botToken = process.env.TELEGRAM_BOT_TOKEN;
      if (!botToken) {
        console.error('Telegram bot token not configured');
        return;
      }

      try {
        const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            chat_id: chat.id,
            text: `Your verification code is: ${verificationCode}\n\nPlease enter this code in the popup on the website to complete the connection.`
          })
        });

        const result = await response.json();
        console.log('Telegram API response:', result);

        if (!result.ok) {
          console.error('Failed to send verification code:', result);
          return;
        }

        // Store verification code in database
        if (userId) {
          // Find or create the task
          const [task, created] = await Task.findOrCreate({
            where: {
              user_id: userId,
              task_id: 'telegram_connect'
            },
            defaults: {
              type: 'social',
              xpReward: 250,
              completed: false,
              platform: 'telegram',
              verificationCode: verificationCode
            }
          });

          if (created) {
            console.log('Created new task:', {
              id: task.id,
              userId: task.user_id,
              taskId: task.task_id,
              completed: task.completed,
              verificationCode: task.verificationCode
            });
          } else {
            // If task exists, update it
            await task.update({
              completed: false,
              verificationCode: verificationCode
            });
          }

          // Store Telegram username and ID in user table
          const user = await User.findByPk(userId);
          if (user) {
            user.telegramUsername = from.username || `user_${from.id}`;
            user.telegramId = from.id.toString();
            await user.save();
          }

          console.log('Task state:', {
            id: task.id,
            userId: task.user_id,
            taskId: task.task_id,
            completed: task.completed,
            verificationCode: task.verificationCode
          });
        }
      } catch (error) {
        console.error('Error sending verification code:', error);
      }
    }
  } catch (error) {
    console.error('Error handling Telegram message:', error);
  }
});

// Verify Telegram code
router.post('/verify', async (req, res) => {
  const { userId, code } = req.body;
  const transaction = await sequelize.transaction();

  try {
    // Find the task
    const task = await Task.findOne({
      where: {
        userId,
        taskId: 'telegram_connect',
        completed: false
      },
      transaction
    });

    if (!task) {
      await transaction.rollback();
      return res.status(400).json({ error: 'No pending Telegram verification found' });
    }

    // Verify the code
    if (task.verificationCode !== code) {
      await transaction.rollback();
      return res.status(400).json({ error: 'Invalid verification code' });
    }

    // Get the user to award XP
    const user = await User.findByPk(userId, { transaction });
    if (!user) {
      await transaction.rollback();
      return res.status(400).json({ error: 'User not found' });
    }

    // Update task as completed
    await task.update({
      completed: true,
      verificationCode: null
    }, { transaction });

    // Award XP
    await user.increment('xp', { by: task.xpReward, transaction });

    await transaction.commit();
    res.json({ success: true });
  } catch (error) {
    await transaction.rollback();
    console.error('Error verifying Telegram code:', error);
    res.status(500).json({ error: 'Failed to verify Telegram code' });
  }
});

// Test endpoint to reset Telegram task (only for development)
router.post('/reset-task', authenticateToken, isAdmin, async (req, res) => {
  const { userId } = req.body;
  
  if (!userId) {
    return res.status(400).json({ error: 'userId is required' });
  }

  try {
    const task = await Task.findOne({
      where: {
        user_id: userId,
        task_id: 'telegram_connect'
      }
    });

    if (task) {
      task.completed = false;
      task.username = null;
      task.verificationCode = null;
      await task.save();
      
      // Clear Telegram username from user table
      const user = await User.findByPk(userId);
      if (user) {
        user.telegramUsername = null;
        await user.save();
      }
      
      return res.json({ 
        success: true,
        message: 'Telegram task reset successfully'
      });
    } else {
      return res.status(404).json({ 
        error: 'Telegram task not found for user'
      });
    }
  } catch (error) {
    console.error('Error resetting Telegram task:', error);
    return res.status(500).json({ 
      error: 'Failed to reset Telegram task',
      details: error.message
    });
  }
});

// Reset Telegram subscription task
router.post('/reset-subscribe-task', authenticateToken, isAdmin, async (req, res) => {
  const { userId } = req.body;
  
  if (!userId) {
    return res.status(400).json({ error: 'userId is required' });
  }

  try {
    const task = await Task.findOne({
      where: {
        user_id: userId,
        task_id: 'telegram_subscribe'
      }
    });

    if (task) {
      task.completed = false;
      await task.save();
      
      return res.json({ 
        success: true,
        message: 'Telegram subscription task reset successfully'
      });
    } else {
      return res.status(404).json({ 
        error: 'Telegram subscription task not found for user'
      });
    }
  } catch (error) {
    console.error('Error resetting Telegram subscription task:', error);
    return res.status(500).json({ 
      error: 'Failed to reset Telegram subscription task',
      details: error.message
    });
  }
});

// Verify Telegram channel subscription
router.post('/verify-subscribe', authenticateToken, validateUserId, async (req, res) => {
  const { userId } = req.body;
  
  if (!userId) {
    return res.status(400).json({ error: 'userId is required' });
  }

  try {
    // Check if subscribe task exists and is completed
    let task = await Task.findOne({
      where: {
        user_id: userId,
        task_id: 'telegram_subscribe'
      }
    });

    if (task && task.completed) {
      return res.status(400).json({ error: 'Task already completed' });
    }

    if (!task) {
      task = await Task.create({
        user_id: userId,
        task_id: 'telegram_subscribe',
        type: 'social',
        platform: 'telegram',
        xp_reward: 50,
        completed: false
      });
    }

    // Mark task as completed and award XP
    await sequelize.transaction(async (t) => {
      // Double-check task completion status within transaction
      await task.reload({ transaction });
      if (task.completed) {
        throw new Error('Task already completed');
      }
      
      await task.update({ completed: true }, { transaction: t });
      const user = await User.findByPk(userId, { transaction });
      await user.increment('xp', { by: 50, transaction: t });
      await calculatePosition(userId, t);
    });

    return res.json({ success: true, message: 'Successfully verified Telegram channel subscription' });
  } catch (error) {
    console.error('Error verifying Telegram channel subscription:', error);
    if (error.message === 'Task already completed') {
      return res.status(400).json({ error: error.message });
    }
    res.status(500).json({ error: 'Failed to verify channel subscription status' });
  }
});

// Check Telegram subscription status
router.get('/verify-subscribe/status', authenticateToken, validateUserId, async (req, res) => {
  const { userId } = req.query;
  
  if (!userId) {
    return res.status(400).json({ error: 'userId is required' });
  }

  try {
    // Check if subscribe task exists and is completed
    let task = await Task.findOne({
      where: {
        user_id: userId,
        task_id: 'telegram_subscribe'
      }
    });

    if (task && task.completed) {
      return res.json({ status: true });
    } else {
      return res.json({ status: false });
    }
  } catch (error) {
    console.error('Error checking Telegram subscription status:', error);
    res.status(500).json({ error: 'Failed to check subscription status' });
  }
});

// Reset Telegram connection for a user
router.post('/reset-connection', authenticateToken, isAdmin, async (req, res) => {
  try {
    const { userId } = req.body;
    
    if (!userId) {
      return res.status(400).json({ error: 'User ID is required' });
    }

    // Start a transaction
    const transaction = await sequelize.transaction();

    try {
      // Clear Telegram username from user
      await User.update(
        { telegramUsername: null, telegramId: null },
        { where: { id: userId }, transaction }
      );

      // Reset Telegram connect task
      await Task.update(
        { 
          completed: false,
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

      // Commit the transaction
      await transaction.commit();

      res.json({ success: true, message: 'Telegram connection reset successfully' });
    } catch (error) {
      // Rollback the transaction if there's an error
      await transaction.rollback();
      throw error;
    }
  } catch (error) {
    console.error('Error resetting Telegram connection:', error);
    res.status(500).json({ error: 'Failed to reset Telegram connection' });
  }
});

// Reset Telegram join task for a user
router.post('/reset-join-task', authenticateToken, isAdmin, async (req, res) => {
  try {
    const { userId } = req.body;
    
    if (!userId) {
      return res.status(400).json({ error: 'User ID is required' });
    }

    // Reset Telegram join task
    const result = await Task.update(
      { 
        completed: false
      },
      { 
        where: { 
          userId,
          taskId: 'telegram_join'
        }
      }
    );

    if (result[0] === 0) {
      return res.status(404).json({ error: 'Telegram join task not found for user' });
    }

    res.json({ success: true, message: 'Telegram join task reset successfully' });
  } catch (error) {
    console.error('Error resetting Telegram join task:', error);
    res.status(500).json({ error: 'Failed to reset Telegram join task' });
  }
});


// Set up Telegram webhook - admin only
router.post('/setup-webhook', authenticateToken, isAdmin, async (req, res) => {
  try {
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    const webhookUrl = process.env.TELEGRAM_CALLBACK_URL || 'https://api.suibetplay.fun/api/telegram/webhook';
    
    if (!botToken) {
      return res.status(400).json({ error: 'Telegram bot token not configured' });
    }

    console.log('Setting up Telegram webhook:', webhookUrl);

    // Call Telegram API to set webhook
    const response = await fetch(`https://api.telegram.org/bot${botToken}/setWebhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        url: webhookUrl
      })
    });

    const result = await response.json();
    console.log('Telegram setWebhook response:', result);

    if (!result.ok) {
      return res.status(400).json({ 
        error: 'Failed to set webhook',
        details: result.description
      });
    }

    res.json({ 
      success: true, 
      message: 'Webhook set successfully',
      webhookInfo: result.result
    });
  } catch (error) {
    console.error('Error setting webhook:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get current webhook info - admin only
router.get('/webhook-info', authenticateToken, isAdmin, async (req, res) => {
  try {
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    
    if (!botToken) {
      return res.status(400).json({ error: 'Telegram bot token not configured' });
    }

    // Call Telegram API to get webhook info
    const response = await fetch(`https://api.telegram.org/bot${botToken}/getWebhookInfo`);
    const result = await response.json();

    if (!result.ok) {
      return res.status(400).json({ 
        error: 'Failed to get webhook info',
        details: result.description
      });
    }

    res.json({ 
      success: true, 
      webhookInfo: result.result
    });
  } catch (error) {
    console.error('Error getting webhook info:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router; 
