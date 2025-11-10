const express = require('express');
const router = express.Router();
const { google } = require('googleapis');
const { User, Task } = require('../models');
const { authenticateToken } = require('../middleware/auth');
const isAdmin = require('../middleware/isAdmin');
const { calculatePosition } = require('../utils/waitlistUtils');

// YouTube API setup
const youtube = google.youtube({
  version: 'v3',
  auth: process.env.YOUTUBE_API_KEY
});

// YouTube channel ID to check subscription for
const YOUTUBE_CHANNEL_ID = process.env.YOUTUBE_CHANNEL_ID || 'UCJvlEH-NP_GmgPbJdqpMK9A'; // Default to a placeholder

// Function to check if a user is subscribed to the YouTube channel
const checkYoutubeSubscription = async (accessToken) => {
  try {
    if (!accessToken) {
      console.log('No access token provided');
      return false;
    }

    // Create an OAuth2 client with the access token
    const oauth2Client = new google.auth.OAuth2();
    oauth2Client.setCredentials({ access_token: accessToken });

    // Create a YouTube client with the OAuth2 client
    const youtubeAuth = google.youtube({
      version: 'v3',
      auth: oauth2Client
    });

    // Check if the user is subscribed to the channel
    const response = await youtubeAuth.subscriptions.list({
      part: 'snippet',
      mine: true,
      forChannelId: YOUTUBE_CHANNEL_ID
    });

    // If there are any items in the response, the user is subscribed
    const isSubscribed = response.data.items && response.data.items.length > 0;
    console.log(`User is ${isSubscribed ? 'subscribed' : 'not subscribed'} to the YouTube channel`);
    return isSubscribed;
  } catch (error) {
    console.error('Error checking YouTube subscription:', error);
    return false;
  }
};

// Endpoint to verify YouTube subscription
router.post('/verify-join', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    console.log('Verifying YouTube subscription for user:', userId);

    // Get user from database
    const user = await User.findByPk(userId);
    if (!user) {
      console.log('User not found:', userId);
      return res.status(404).json({ error: 'User not found' });
    }

    // Check if user has connected Gmail account
    if (!user.gmailConnected) {
      console.log('User has not connected Gmail account');
      return res.status(400).json({ error: 'Please connect your Gmail account first' });
    }

    // Get the Gmail access token from the user's session or database
    // This assumes you're storing the access token somewhere after Gmail connection
    const accessToken = user.gmailAccessToken;
    if (!accessToken) {
      console.log('No Gmail access token found for user');
      return res.status(400).json({ error: 'Please reconnect your Gmail account' });
    }

    // Check if user is already subscribed to the channel
    const isSubscribed = await checkYoutubeSubscription(accessToken);
    console.log('Is user subscribed to channel:', isSubscribed);

    if (!isSubscribed) {
      return res.status(400).json({ 
        error: 'You are not subscribed to the YouTube channel. Please subscribe and try again.',
        status: 'pending'
      });
    }

    // Find or create task
    const [task, created] = await Task.findOrCreate({
      where: {
        user_id: userId,
        task_id: 'youtube_subscribe'
      },
      defaults: {
        type: 'social',
        xp_reward: 100,
        completed: false,
        platform: 'youtube'
      }
    });

    if (created) {
      console.log('Created new YouTube subscription task for user:', userId);
    }

    // Mark task as completed
    await task.update({ completed: true });
    console.log('Task completed successfully');

    // Award XP
    await user.increment('xp', { by: task.xp_reward });
    await calculatePosition(userId);

    return res.json({
      success: true,
      message: 'YouTube subscription verified successfully',
      status: 'completed',
      xpAwarded: task.xp_reward
    });
  } catch (error) {
    console.error('Error verifying YouTube subscription:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Endpoint to check YouTube subscription status
router.get('/status/:userId', authenticateToken, async (req, res) => {
  try {
    const userId = req.params.userId;
    if (!userId) {
      return res.status(400).json({ error: 'User ID is required' });
    }

    const user = await User.findByPk(userId);
    if (!user) {
      console.log('User not found:', userId);
      return res.status(404).json({ error: 'User not found' });
    }

    // Check if user has connected Gmail account
    if (!user.gmailConnected) {
      return res.status(400).json({ error: 'Please connect your Gmail account first' });
    }

    // Get the task
    const task = await Task.findOne({
      where: {
        user_id: userId,
        task_id: 'youtube_subscribe'
      }
    });

    if (!task) {
      return res.json({ status: 'pending' });
    }

    if (task.completed) {
      return res.json({ status: 'completed' });
    }

    // Get the Gmail access token
    const accessToken = user.gmailAccessToken;
    if (!accessToken) {
      return res.status(400).json({ error: 'Please reconnect your Gmail account' });
    }

    // Check subscription status
    const isSubscribed = await checkYoutubeSubscription(accessToken);
    if (isSubscribed) {
      // Mark task as completed
      await task.update({ completed: true });
      
      // Award XP
      await user.increment('xp', { by: task.xp_reward });
      await calculatePosition(userId);

      return res.json({ status: 'completed' });
    }

    return res.json({ status: 'pending' });
  } catch (error) {
    console.error('Error checking YouTube subscription status:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Endpoint to reset YouTube subscription task
router.post('/reset', authenticateToken, isAdmin, async (req, res) => {
  try {
    const userId = req.user.id;
    console.log('Resetting YouTube subscription task for user:', userId);

    // Find the task
    const task = await Task.findOne({
      where: {
        user_id: userId,
        task_id: 'youtube_subscribe'
      }
    });

    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    // Reset the task
    await task.update({ completed: false });

    return res.json({
      success: true,
      message: 'YouTube subscription task reset successfully'
    });
  } catch (error) {
    console.error('Error resetting YouTube subscription task:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
