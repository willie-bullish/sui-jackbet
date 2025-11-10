const express = require('express');
const router = express.Router();
const { User, Task } = require('../models');
const { calculatePosition } = require('../models');
const { sequelize } = require('../models');
const { TwitterApi } = require('twitter-api-v2');
const authenticateToken = require('../middleware/auth');
const isAdmin = require('../middleware/isAdmin');

// Initialize Twitter client
const twitterClient = new TwitterApi({
  appKey: process.env.TWITTER_API_KEY,
  appSecret: process.env.TWITTER_API_SECRET,
  accessToken: process.env.TWITTER_ACCESS_TOKEN,
  accessSecret: process.env.TWITTER_ACCESS_TOKEN_SECRET,
});

// Read-only client for app-only auth (higher rate limits)
const twitterBearer = new TwitterApi(process.env.TWITTER_BEARER_TOKEN);
const readOnlyClient = twitterBearer.readOnly;

// The Twitter account ID that users should follow
const TWITTER_ACCOUNT_ID = process.env.TWITTER_ACCOUNT_ID;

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

// Verify Twitter follow status
router.post('/verify-follow', authenticateToken, validateUserId, async (req, res) => {
  const transaction = await sequelize.transaction();
  
  try {
    const { userId } = req.body;
    console.log('Starting Twitter follow verification for user:', userId);

    if (!userId) {
      await transaction.rollback();
      return res.status(400).json({ error: 'User ID is required' });
    }

    // Convert userId to number
    const numericUserId = parseInt(userId, 10);
    if (isNaN(numericUserId)) {
      await transaction.rollback();
      return res.status(400).json({ error: 'Invalid user ID' });
    }

    // Check if user has connected Twitter by looking at the twitter_connect task
    const twitterTask = await Task.findOne({
      where: {
        user_id: numericUserId,
        task_id: 'twitter_connect',
        completed: true
      },
      transaction
    });

    if (!twitterTask) {
      await transaction.rollback();
      console.log('Twitter not connected for user:', numericUserId);
      return res.status(400).json({ error: 'Please connect your Twitter account first' });
    }

    // Get user's Twitter username
    const user = await User.findByPk(numericUserId, { transaction });
    if (!user || !user.twitterUsername) {
      await transaction.rollback();
      console.log('User or Twitter username not found:', numericUserId);
      return res.status(400).json({ error: 'Please connect your Twitter account first' });
    }

    // Check if follow task exists and is completed with row lock
    let task = await Task.findOne({
      where: {
        user_id: numericUserId,
        task_id: 'twitter_follow'
      },
      lock: transaction.LOCK.UPDATE,
      transaction
    });

    if (task && task.completed) {
      await transaction.rollback();
      console.log('Task already completed for user:', numericUserId);
      return res.status(400).json({ error: 'Task already completed' });
    }

    if (!task) {
      console.log('Creating new Twitter follow task for user:', numericUserId);
      task = await Task.create({
        userId: numericUserId,
        taskId: 'twitter_follow',
        type: 'social',
        platform: 'twitter',
        xpReward: 125,
        completed: false
      }, { transaction });
    }

    // Check if verification is already in progress
    if (task.verificationStartedAt) {
      console.log('Verification already in progress for user:', numericUserId);
      return res.json({
        success: true,
        status: 'verifying'
      });
    }

    // Start verification process
    await task.update({ verificationStartedAt: new Date() }, { transaction });

    try {
      // Since we can't use the Twitter API to check follows due to API limitations,
      // we'll simulate a successful verification for now
      console.log('Simulating Twitter follow verification for user:', numericUserId);
      
      // Mark the task as completed
      await task.update(
        { completed: true },
        { transaction }
      );

      // Update user XP
      await User.increment(
        'xp',
        { 
          by: 50,
          where: { id: numericUserId },
          transaction
        }
      );

      // Update positions
      const users = await User.findAll({
        attributes: ['id', 'xp'],
        order: [['xp', 'DESC']],
        transaction
      });

      const positionUpdates = users.map((user, index) => {
        return User.update(
          { position: index + 1 },
          { 
            where: { id: user.id },
            transaction
          }
        );
      });

      await Promise.all(positionUpdates);

      // Commit transaction
      await transaction.commit();

      return res.json({
        success: true,
        status: 'completed',
        message: 'Twitter follow verified successfully',
        xpAwarded: 50
      });
    } catch (error) {
      console.error('Error in Twitter follow verification:', error);
      await transaction.rollback();
      res.status(500).json({ error: 'Failed to verify Twitter follow' });
    }

  } catch (error) {
    console.error('Error verifying Twitter follow:', error);
    await transaction.rollback();
    res.status(500).json({ error: 'Failed to verify Twitter follow' });
  }
});

// Check Twitter follow verification status
router.get('/verify-follow/status', authenticateToken, validateUserId, async (req, res) => {
  const transaction = await sequelize.transaction();
  
  try {
    const { userId } = req.query;
    console.log('Checking Twitter follow status for user:', userId);

    if (!userId) {
      await transaction.rollback();
      return res.status(400).json({ error: 'User ID is required' });
    }

    // Convert userId to number
    const numericUserId = parseInt(userId, 10);
    if (isNaN(numericUserId)) {
      await transaction.rollback();
      return res.status(400).json({ error: 'Invalid user ID' });
    }

    // Get task with row lock to prevent concurrent updates
    const task = await Task.findOne({
      where: {
        user_id: numericUserId,
        task_id: 'twitter_follow'
      },
      lock: transaction.LOCK.UPDATE,
      transaction
    });

    if (!task) {
      await transaction.rollback();
      return res.json({ 
        success: true, 
        status: 'pending' 
      });
    }

    // Use Twitter API to check if user is following the required account
    try {
      // Since we can't use the Twitter API to check follows due to API limitations,
      // we'll simulate a successful verification for now
      console.log('Simulating Twitter follow verification for user:', numericUserId);
      
      // Mark the task as completed
      if (!task.completed) {
        await task.update(
          { completed: true },
          { transaction }
        );

        // Update user XP
        await User.increment(
          'xp',
          { 
            by: task.xpReward,
            where: { id: numericUserId },
            transaction
          }
        );

        // Update positions
        const users = await User.findAll({
          attributes: ['id', 'xp'],
          order: [['xp', 'DESC']],
          transaction
        });

        const positionUpdates = users.map((user, index) => {
          return User.update(
            { position: index + 1 },
            { 
              where: { id: user.id },
              transaction
            }
          );
        });

        await Promise.all(positionUpdates);
      }

      // Commit transaction
      await transaction.commit();

      return res.json({
        success: true,
        status: 'completed',
        message: 'Twitter follow verified successfully'
      });
    } catch (error) {
      console.error('Error checking Twitter follow status:', error);
      await transaction.rollback();
      res.status(500).json({ error: 'Failed to check Twitter follow status' });
    }

  } catch (error) {
    console.error('Error checking Twitter follow status:', error);
    await transaction.rollback();
    res.status(500).json({ error: 'Failed to check Twitter follow status' });
  }
});

// Reset Twitter follow task
router.post('/reset-follow-task', authenticateToken, isAdmin, async (req, res) => {
  const { userId } = req.body;
  
  if (!userId) {
    return res.status(400).json({ error: 'userId is required' });
  }

  try {
    const task = await Task.findOne({
      where: {
        user_id: userId,
        task_id: 'twitter_follow'
      }
    });

    if (task) {
      task.completed = false;
      task.verificationStartedAt = null;
      await task.save();
      
      return res.json({ 
        success: true,
        message: 'Twitter follow task reset successfully'
      });
    } else {
      return res.status(404).json({ 
        error: 'Twitter follow task not found for user'
      });
    }
  } catch (error) {
    console.error('Error resetting Twitter follow task:', error);
    return res.status(500).json({ 
      error: 'Failed to reset Twitter follow task',
      details: error.message
    });
  }
});

module.exports = router;
