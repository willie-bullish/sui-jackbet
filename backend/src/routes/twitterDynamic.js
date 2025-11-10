const express = require('express');
const router = express.Router();
const { User, TwitterAccount, TwitterFollowTask } = require('../models');
const { sequelize } = require('../models');
const { TwitterApi } = require('twitter-api-v2');
const authenticateToken = require('../middleware/auth');
const validateUserId = require('../middleware/validateUserId');
const isAdmin = require('../middleware/isAdmin');

// Initialize Twitter client with Bearer token for API calls
const twitterBearer = new TwitterApi(process.env.TWITTER_BEARER_TOKEN);
const readOnlyClient = twitterBearer.readOnly;

// Get all available Twitter follow tasks for a user
router.get('/tasks', authenticateToken, validateUserId, async (req, res) => {
  try {
    const { userId } = req.query;
    const numericUserId = parseInt(userId, 10);
    
    // Get all active Twitter accounts
    const accounts = await TwitterAccount.findAll({
      where: { active: true }
    });
    
    // Get user's existing follow tasks
    const existingTasks = await TwitterFollowTask.findAll({
      where: { userId: numericUserId },
      include: [{ model: TwitterAccount }]
    });
    
    // Map existing tasks by account ID for easy lookup
    const taskMap = {};
    existingTasks.forEach(task => {
      taskMap[task.twitterAccountId] = task;
    });
    
    // Format response with task status for each account
    const tasks = accounts.map(account => {
      const task = taskMap[account.id];
      return {
        accountId: account.id,
        username: account.username,
        displayName: account.displayName,
        description: account.description,
        xpReward: account.xpReward,
        taskId: task ? task.id : null,
        completed: task ? task.completed : false,
        verificationStartedAt: task ? task.verificationStartedAt : null
      };
    });
    
    res.json(tasks);
  } catch (error) {
    console.error('Error fetching Twitter follow tasks:', error);
    res.status(500).json({ error: 'Failed to fetch Twitter follow tasks' });
  }
});

// Start verification for a Twitter follow task
router.post('/verify/:accountId', authenticateToken, validateUserId, async (req, res) => {
  const transaction = await sequelize.transaction();
  
  try {
    const { userId } = req.body;
    const { accountId } = req.params;
    
    if (!userId || !accountId) {
      await transaction.rollback();
      return res.status(400).json({ error: 'User ID and Account ID are required' });
    }
    
    const numericUserId = parseInt(userId, 10);
    const numericAccountId = parseInt(accountId, 10);
    
    // Check if the Twitter account exists and is active
    const account = await TwitterAccount.findOne({
      where: { 
        id: numericAccountId,
        active: true
      },
      transaction
    });
    
    if (!account) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Twitter account not found or inactive' });
    }
    
    // Check if user has connected Twitter by looking at the twitter_connect task
    const twitterTask = await sequelize.models.Task.findOne({
      where: {
        user_id: numericUserId,
        task_id: 'twitter_connect',
        completed: true
      },
      transaction
    });

    if (!twitterTask) {
      await transaction.rollback();
      return res.status(400).json({ error: 'Please connect your Twitter account first' });
    }
    
    // Get user's Twitter ID
    const user = await User.findByPk(numericUserId, { transaction });
    if (!user || !user.twitterId) {
      await transaction.rollback();
      return res.status(400).json({ error: 'Twitter ID not found for user' });
    }
    
    // Find or create the follow task
    let task = await TwitterFollowTask.findOne({
      where: {
        userId: numericUserId,
        twitterAccountId: numericAccountId
      },
      lock: transaction.LOCK.UPDATE,
      transaction
    });
    
    if (task && task.completed) {
      await transaction.rollback();
      return res.status(400).json({ error: 'Task already completed' });
    }
    
    if (!task) {
      task = await TwitterFollowTask.create({
        userId: numericUserId,
        twitterAccountId: numericAccountId,
        completed: false
      }, { transaction });
    }
    
    // Check if verification is already in progress
    if (task.verificationStartedAt) {
      console.log('Verification already in progress for user:', numericUserId);
      await transaction.commit();
      return res.json({
        success: true,
        status: 'verifying'
      });
    }
    
    // Start verification process
    await task.update({ verificationStartedAt: new Date() }, { transaction });
    
    // Mark as completed immediately without checking follow status
    // Update task completion
    await task.update({
      completed: true,
      completedAt: new Date()
    }, { transaction });
    
    // Award XP to user
    await User.increment(
      'xp',
      { 
        by: account.xpReward,
        where: { id: numericUserId },
        transaction
      }
    );
    
    // Update user positions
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
    
    await transaction.commit();
    
    return res.json({
      success: true,
      status: 'completed',
      xpAwarded: account.xpReward
    });
  } catch (error) {
    console.error('Error verifying Twitter follow:', error);
    await transaction.rollback();
    res.status(500).json({ error: 'Failed to verify Twitter follow' });
  }
});

// Check status of a Twitter follow verification
router.get('/verify/:accountId/status', authenticateToken, validateUserId, async (req, res) => {
  const transaction = await sequelize.transaction();
  
  try {
    const { userId } = req.query;
    const { accountId } = req.params;
    
    if (!userId || !accountId) {
      await transaction.rollback();
      return res.status(400).json({ error: 'User ID and Account ID are required' });
    }
    
    const numericUserId = parseInt(userId, 10);
    const numericAccountId = parseInt(accountId, 10);
    
    // Get the task
    const task = await TwitterFollowTask.findOne({
      where: {
        userId: numericUserId,
        twitterAccountId: numericAccountId
      },
      include: [{ model: TwitterAccount }],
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
    
    if (task.completed) {
      await transaction.commit();
      return res.json({
        success: true,
        status: 'completed',
        xpAwarded: task.TwitterAccount.xpReward
      });
    }
    
    // Get user's Twitter ID
    const user = await User.findByPk(numericUserId, { transaction });
    if (!user || !user.twitterId) {
      await transaction.rollback();
      return res.status(400).json({ error: 'Twitter ID not found for user' });
    }
    
    // Check follow status with Twitter API
    try {
      const isFollowing = await readOnlyClient.v2.friendship({
        source_user_id: user.twitterId,
        target_user_id: task.TwitterAccount.twitterId
      });
      
      if (isFollowing.data && isFollowing.data.following) {
        // Update task completion
        await task.update({
          completed: true,
          completedAt: new Date()
        }, { transaction });
        
        // Award XP to user
        await User.increment(
          'xp',
          { 
            by: task.TwitterAccount.xpReward,
            where: { id: numericUserId },
            transaction
          }
        );
        
        // Update user positions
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
        
        await transaction.commit();
        
        return res.json({
          success: true,
          status: 'completed',
          xpAwarded: task.TwitterAccount.xpReward
        });
      } else {
        // Not following yet
        await transaction.commit();
        
        return res.json({
          success: true,
          status: 'verifying'
        });
      }
    } catch (error) {
      console.error('Error checking Twitter follow status:', error);
      await transaction.rollback();
      return res.status(500).json({ error: 'Failed to check Twitter follow status' });
    }
  } catch (error) {
    console.error('Error checking Twitter follow status:', error);
    await transaction.rollback();
    res.status(500).json({ error: 'Failed to check Twitter follow status' });
  }
});

// Reset a Twitter follow task
router.post('/reset/:accountId', authenticateToken, isAdmin, async (req, res) => {
  try {
    const { userId } = req.body;
    const { accountId } = req.params;
    
    if (!userId || !accountId) {
      return res.status(400).json({ error: 'User ID and Account ID are required' });
    }
    
    const numericUserId = parseInt(userId, 10);
    const numericAccountId = parseInt(accountId, 10);
    
    const task = await TwitterFollowTask.findOne({
      where: {
        userId: numericUserId,
        twitterAccountId: numericAccountId
      }
    });
    
    if (task) {
      await task.update({
        completed: false,
        verificationStartedAt: null,
        completedAt: null
      });
      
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
