const express = require('express');
const router = express.Router();
const { User, Task } = require('../models');
const { calculatePosition } = require('../utils');
const { OAuth2Client } = require('google-auth-library');
const { sequelize } = require('../models');
const { google } = require('googleapis');
const authenticateToken = require('../middleware/auth');
const isAdmin = require('../middleware/isAdmin');

// Create OAuth2 client
const oauth2Client = new OAuth2Client(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  process.env.GOOGLE_CALLBACK_URL
);

// Step 1: Start Gmail OAuth - get auth URL
router.get('/login', async (req, res) => {
  const { userId } = req.query;
  if (!userId) {
    return res.status(400).json({ error: 'userId is required' });
  }

  try {
    // Check if task exists, if not create it
    const existingTask = await Task.findOne({
      where: {
        userId: userId,
        taskId: 'gmail_connect'
      }
    });

    if (!existingTask) {
      await Task.create({
        userId: userId,
        taskId: 'gmail_connect',
        type: 'social',
        xpReward: 250,
        completed: false,
        platform: 'gmail'
      });
    } else if (existingTask.completed) {
      return res.status(400).json({ 
        error: 'Gmail already connected',
        details: 'You have already connected your Gmail account'
      });
    }

    const authUrl = oauth2Client.generateAuthUrl({
      access_type: 'offline',
      prompt: 'consent',  
      scope: [
        'https://www.googleapis.com/auth/userinfo.email',
        'https://www.googleapis.com/auth/youtube.readonly'
      ],
      state: userId
    });

    res.json({ url: authUrl });
  } catch (error) {
    console.error('Error in Gmail login:', error);
    res.status(500).json({ error: 'Failed to initiate Gmail login' });
  }
});

// Step 2: Handle Google's callback
router.get('/callback', async (req, res) => {
  const { code, state } = req.query;
  const userId = state;

  if (!code || !userId) {
    return res.status(400).json({ error: 'Missing code or state' });
  }

  try {
    // Exchange code for access token
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        grant_type: 'authorization_code',
        code: code,
        redirect_uri: process.env.GOOGLE_CALLBACK_URL,
      }),
      signal: AbortSignal.timeout(30000)
    });

    const tokenData = await tokenResponse.json();
    if (!tokenData.access_token) {
      throw new Error('Failed to get access token');
    }

    // Get user info
    const userResponse = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
      },
      signal: AbortSignal.timeout(30000)
    });

    const gmailUser = await userResponse.json();
    if (!gmailUser.email) {
      throw new Error('Failed to get Gmail user info');
    }

    // Start transaction
    const transaction = await sequelize.transaction();

    try {
      // Find or create the task
      const [task, created] = await Task.findOrCreate({
        where: {
          user_id: userId,
          task_id: 'gmail_connect'
        },
        defaults: {
          type: 'social',
          xpReward: 250,
          completed: false,
          platform: 'gmail',
          verificationCode: tokenData.access_token
        },
        transaction
      });

      if (!created) {
        await task.update({
          completed: false,
          verificationCode: tokenData.access_token
        }, { transaction });
      }

      // Update user's Gmail status
      const user = await User.findByPk(userId, { transaction });
      if (!user) {
        throw new Error('User not found');
      }
      user.gmailConnected = true;
      user.email = gmailUser.email;
      user.gmailAccessToken = tokenData.access_token;
      // Store refresh token if available
      if (tokenData.refresh_token) {
        user.gmailRefreshToken = tokenData.refresh_token;
      }
      await user.save({ transaction });

      // Award XP
      await user.increment('xp', { by: task.xpReward, transaction });
      await calculatePosition(userId, transaction);

      await transaction.commit();
      res.send(`
        <script>
          window.opener.postMessage({ 
            type: 'GMAIL_AUTH_SUCCESS', 
            success: true,
            email: '${gmailUser.email}'
          }, '*');
          window.close();
        </script>
      `);
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  } catch (error) {
    console.error('Error in Gmail callback:', error);
    res.send(`
      <script>
        window.opener.postMessage({ type: 'GMAIL_AUTH_SUCCESS', success: false }, '*');
        window.close();
      </script>
    `);
  }
});

// Test endpoint to reset Gmail task (only for development)
router.post('/reset-task', authenticateToken, isAdmin, async (req, res) => {
  const { userId } = req.body;
  
  if (!userId) {
    return res.status(400).json({ error: 'userId is required' });
  }

  try {
    // Start a transaction
    const transaction = await sequelize.transaction();

    try {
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

      // Update user's Gmail status
      await User.update(
        {
          gmailConnected: false,
          email: null
        },
        {
          where: { id: userId },
          transaction
        }
      );

      await transaction.commit();

      res.json({ 
        success: true,
        message: 'Gmail task has been reset'
      });
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  } catch (error) {
    console.error('Error resetting Gmail task:', error);
    res.status(500).json({ error: 'Failed to reset Gmail task' });
  }
});

module.exports = router; 