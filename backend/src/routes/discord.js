const express = require('express');
const router = express.Router();
const { User, Task } = require('../models');
const { calculatePosition } = require('../utils');
const { sequelize } = require('../models');
const { Op } = require('sequelize');
const fetch = require('node-fetch');
const { Client, Intents, GatewayIntentBits } = require('discord.js');
const authenticateToken = require('../middleware/auth');
const isAdmin = require('../middleware/isAdmin'); // Assuming isAdmin middleware is defined in this file

// Step 1: Start Discord OAuth - get auth URL
router.get('/login', async (req, res) => {
  const { userId } = req.query;
  if (!userId) {
    return res.status(400).json({ error: 'userId is required' });
  }

  try {
    console.log('Discord callback URL from env:', process.env.DISCORD_CALLBACK_URL);
    const authUrl = `https://discord.com/api/oauth2/authorize?client_id=${process.env.DISCORD_CLIENT_ID}&redirect_uri=${encodeURIComponent(process.env.DISCORD_CALLBACK_URL)}&response_type=code&scope=identify&state=${userId}`;
    console.log('Generated Discord auth URL:', authUrl);
    res.json({ url: authUrl });
  } catch (error) {
    console.error('Error in Discord login:', error);
    res.status(500).json({ error: 'Failed to initiate Discord login' });
  }
});

// Step 2: Handle Discord's callback
router.get('/callback', async (req, res) => {
  const { code, state } = req.query;
  const userId = state;

  if (!code || !userId) {
    return res.status(400).json({ error: 'Missing code or state' });
  }

  try {
    // Exchange code for access token
    const tokenResponse = await fetch('https://discord.com/api/oauth2/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: process.env.DISCORD_CLIENT_ID,
        client_secret: process.env.DISCORD_CLIENT_SECRET,
        grant_type: 'authorization_code',
        code: code,
        redirect_uri: process.env.DISCORD_CALLBACK_URL,
      }),
    });

    const tokenData = await tokenResponse.json();
    if (!tokenData.access_token) {
      throw new Error('Failed to get access token');
    }

    // Get user info
    const userResponse = await fetch('https://discord.com/api/users/@me', {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
      },
    });

    const discordUser = await userResponse.json();
    if (!discordUser.username || !discordUser.id) {
      throw new Error('Failed to get Discord user info');
    }

    // Check if this Discord ID is already connected to another account
    const existingUser = await User.findOne({
      where: {
        discordId: discordUser.id,
        id: { [Op.ne]: userId } // Not the current user
      }
    });

    if (existingUser) {
      return res.send(`
        <script>
          window.opener.postMessage({ 
            type: 'DISCORD_AUTH_SUCCESS', 
            success: false,
            error: 'This Discord account is already connected to another user'
          }, '*');
          window.close();
        </script>
      `);
    }

    // Start transaction
    const transaction = await sequelize.transaction();

    try {
      // Find or create the task
      const [task, created] = await Task.findOrCreate({
        where: {
          user_id: userId,
          task_id: 'discord_connect'
        },
        defaults: {
          type: 'social',
          xpReward: 250,
          completed: true,
          platform: 'discord',
          username: discordUser.username,
          discordVerificationCode: tokenData.access_token
        },
        transaction
      });

      if (!created) {
        await task.update({
          completed: true,
          username: discordUser.username,
          discordVerificationCode: tokenData.access_token
        }, { transaction });
      }

      // Update user's Discord info
      const user = await User.findByPk(userId, { transaction });
      if (!user) {
        throw new Error('User not found');
      }
      user.discordUsername = discordUser.username;
      user.discordId = discordUser.id;
      await user.save({ transaction });

      // Award XP
      await user.increment('xp', { by: task.xpReward, transaction });
      await calculatePosition(userId, transaction);

      await transaction.commit();
      res.send(`
        <script>
          window.opener.postMessage({ 
            type: 'DISCORD_AUTH_SUCCESS', 
            success: true,
            username: '${discordUser.username}'
          }, '*');
          window.close();
        </script>
      `);
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  } catch (error) {
    console.error('Error in Discord callback:', error);
    res.send(`
      <script>
        window.opener.postMessage({ type: 'DISCORD_AUTH_SUCCESS', success: false }, '*');
        window.close();
      </script>
    `);
  }
});

// Test endpoint to reset Discord task (only for development)
router.post('/reset-task', authenticateToken, isAdmin, async (req, res) => {
  const { userId } = req.body;
  
  if (!userId) {
    return res.status(400).json({ error: 'userId is required' });
  }

  try {
    const task = await Task.findOne({
      where: {
        user_id: userId,
        task_id: 'discord_connect'
      }
    });

    if (task) {
      task.completed = false;
      task.username = null;
      await task.save();
      
      // Clear Discord username from user table
      const user = await User.findByPk(userId);
      if (user) {
        user.discordUsername = null;
        user.discordId = null;
        await user.save();
      }
      
      return res.json({ 
        success: true,
        message: 'Discord task reset successfully'
      });
    } else {
      return res.status(404).json({ 
        error: 'Discord task not found for user'
      });
    }
  } catch (error) {
    console.error('Error resetting Discord task:', error);
    return res.status(500).json({ 
      error: 'Failed to reset Discord task',
      details: error.message
    });
  }
});

// Verify Discord server join status
router.post('/verify-join', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.body;
    if (!userId) {
      return res.status(400).json({ error: 'User ID is required' });
    }

    // Check if user has connected Discord by looking at the discord_connect task
    const discordTask = await Task.findOne({
      where: {
        user_id: userId,
        task_id: 'discord_connect',
        completed: true
      }
    });

    if (!discordTask) {
      return res.status(400).json({ error: 'Please connect your Discord account first' });
    }

    // Get user's Discord username
    const user = await User.findByPk(userId);
    if (!user || !user.discordUsername) {
      return res.status(400).json({ error: 'Please connect your Discord account first' });
    }

    // Check if join task exists and is completed
    let task = await Task.findOne({
      where: {
        user_id: userId,
        task_id: 'discord_join'
      }
    });

    if (task && task.completed) {
      return res.status(400).json({ error: 'Task already completed' });
    }

    if (!task) {
      task = await Task.create({
        userId: userId,
        taskId: 'discord_join',
        type: 'social',
        platform: 'discord',
        xpReward: 125,
        completed: false
      });
    }

    // Verify join status using Discord API
    const discordClient = new Client({ intents: [Intents.FLAGS.GUILDS] });
    await discordClient.login(process.env.DISCORD_BOT_TOKEN);

    const guildId = process.env.DISCORD_GUILD_ID;
    const guild = await discordClient.guilds.fetch(guildId);
    const member = await guild.members.fetch(user.discordUsername);

    if (!member) {
      return res.status(400).json({ error: 'You are not a member of our Discord server' });
    }

    // Update task as completed
    await task.update({ completed: true });

    // Award XP
    await User.increment('xp', { by: task.xpReward, where: { id: userId } });

    res.json({ success: true, message: 'Discord join verified successfully', xpAwarded: task.xpReward });
  } catch (error) {
    console.error('Error verifying Discord join:', error);
    if (error.message === 'Task already completed') {
      return res.status(400).json({ error: error.message });
    }
    res.status(500).json({ error: 'Failed to verify Discord server join' });
  }
});

// Reset Discord connection for a user
router.post('/reset-connection', authenticateToken, isAdmin, async (req, res) => {
  try {
    const { userId } = req.body;
    
    if (!userId) {
      return res.status(400).json({ error: 'User ID is required' });
    }

    // Start a transaction
    const transaction = await sequelize.transaction();

    try {
      // Clear Discord username from user
      await User.update(
        { discordUsername: null, discordId: null },
        { where: { id: userId }, transaction }
      );

      // Reset Discord connect task
      await Task.update(
        { 
          completed: false,
          username: null,
          discordVerificationCode: null
        },
        { 
          where: { 
            userId,
            taskId: 'discord_connect'
          },
          transaction 
        }
      );

      // Commit the transaction
      await transaction.commit();

      res.json({ success: true, message: 'Discord connection reset successfully' });
    } catch (error) {
      // Rollback the transaction if there's an error
      await transaction.rollback();
      throw error;
    }
  } catch (error) {
    console.error('Error resetting Discord connection:', error);
    res.status(500).json({ error: 'Failed to reset Discord connection' });
  }
});

// Reset Discord join task for a user
router.post('/reset-join-task', authenticateToken, isAdmin, async (req, res) => {
  try {
    const { userId } = req.body;
    
    if (!userId) {
      return res.status(400).json({ error: 'User ID is required' });
    }

    // Reset Discord join task
    const result = await Task.update(
      { 
        completed: false
      },
      { 
        where: { 
          userId,
          taskId: 'discord_join'
        }
      }
    );

    if (result[0] === 0) {
      return res.status(404).json({ error: 'Discord join task not found for user' });
    }

    res.json({ success: true, message: 'Discord join task reset successfully' });
  } catch (error) {
    console.error('Error resetting Discord join task:', error);
    res.status(500).json({ error: 'Failed to reset Discord join task' });
  }
});

module.exports = router;