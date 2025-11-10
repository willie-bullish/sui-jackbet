const express = require('express');
const router = express.Router();
const { User, Task, TwitterLikePost } = require('../models');
const { calculatePosition } = require('../utils');
const { sequelize } = require('../models');
const authenticateToken = require('../middleware/auth');
const isAdmin = require('../middleware/isAdmin');

// Global variables to store settings (in-memory)
let tweetUrl = '';
let tweetXpReward = 50;
let tweetDisplayName = 'Like and Repost Tweet';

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

// Admin endpoint to create or update a Twitter like/repost task
router.post('/create', authenticateToken, isAdmin, async (req, res) => {
  const { tweetUrl, xpReward = 50, displayName = 'Like and Repost Tweet' } = req.body;
  
  console.log('Creating Twitter like/repost task with:', { tweetUrl, xpReward, displayName });
  
  if (!tweetUrl) {
    return res.status(400).json({ error: 'Tweet URL is required' });
  }

  try {
    // Create new record - all tasks are active by default
    console.log('Creating new tweet task...');
    let tweetTask;
    try {
      tweetTask = await TwitterLikePost.create({
        tweetUrl,
        displayName,
        xpReward,
        active: true
      });
      console.log('Tweet task created successfully:', tweetTask);
    } catch (createError) {
      console.error('Error creating tweet task:', createError);
      throw createError;
    }

    console.log('Sending success response');
    res.json({ 
      success: true, 
      message: 'Twitter like/repost task created successfully',
      data: tweetTask
    });
  } catch (error) {
    console.error('Error creating Twitter like/repost task:', error);
    res.status(500).json({ error: 'Failed to create Twitter like/repost task', details: error.message });
  }
});

// Get current tweet URLs (all active tasks)
router.get('/current', async (req, res) => {
  try {
    console.log('Getting all active Twitter like/repost tasks');
    const activeTweets = await TwitterLikePost.findAll({
      where: { active: true }
    });

    console.log('Active tweets found:', activeTweets.length);

    if (!activeTweets || activeTweets.length === 0) {
      console.log('No active Twitter like/repost tasks found');
      return res.json({
        success: true,
        tasks: []
      });
    }

    console.log('Returning active Twitter like/repost tasks');
    res.json({
      success: true,
      tasks: activeTweets.map(tweet => ({
        id: tweet.id,
        tweetUrl: tweet.tweetUrl,
        xpReward: tweet.xpReward,
        displayName: tweet.displayName
      }))
    });
  } catch (error) {
    console.error('Error getting Twitter like/repost tasks:', error);
    res.status(500).json({ 
      success: false,
      error: 'Failed to get Twitter like/repost tasks' 
    });
  }
});

// Verify Twitter like/repost
router.post('/verify', authenticateToken, async (req, res) => {
  const userId = req.user.id;
  const numericUserId = parseInt(userId, 10);
  const tweetTaskId = req.body.tweetTaskId; // Get the specific tweet task ID from the request
  
  console.log(`Starting Twitter like/repost verification for user: ${numericUserId}, tweetTaskId: ${tweetTaskId}`);
  
  try {
    // Get user
    const user = await User.findByPk(numericUserId);
    
    if (!user) {
      console.log(`User not found: ${numericUserId}`);
      return res.status(404).json({ error: 'User not found' });
    }
    
    // Check if user has connected Twitter by looking at the twitter_connect task
    const twitterTask = await Task.findOne({
      where: {
        userId: numericUserId,
        taskId: 'twitter_connect',
        completed: true
      }
    });
    
    if (!twitterTask) {
      console.log(`User ${numericUserId} has not connected Twitter`);
      return res.status(400).json({ error: 'You must connect your Twitter account first' });
    }
    
    // Create a unique taskId for this specific tweet task
    const specificTaskId = tweetTaskId ? `twitter_likepost_${tweetTaskId}` : 'twitter_likepost';
    
    // Check if this specific like/repost task exists and is completed
    let task = await Task.findOne({
      where: {
        userId: numericUserId,
        taskId: specificTaskId
      }
    });
    
    if (task && task.completed) {
      console.log(`Task already completed for user: ${numericUserId}, taskId: ${specificTaskId}`);
      return res.status(400).json({ error: 'Task already completed' });
    }
    
    // Get the active tweet or the specific tweet if tweetTaskId is provided
    let activeTweet;
    if (tweetTaskId) {
      activeTweet = await TwitterLikePost.findByPk(tweetTaskId);
      if (!activeTweet || !activeTweet.active) {
        return res.status(400).json({ error: 'Specified Twitter like/repost task not found or not active' });
      }
    } else {
      // Fallback to getting any active tweet
      const activeTweets = await TwitterLikePost.findAll({
        where: { active: true }
      });
      
      if (!activeTweets || activeTweets.length === 0) {
        return res.status(400).json({ error: 'No active Twitter like/repost tasks found' });
      }
      
      activeTweet = activeTweets[0];
    }
    
    // Create or update the task
    if (!task) {
      task = await Task.create({
        userId: numericUserId,
        taskId: specificTaskId,
        type: 'social',
        platform: 'twitter',
        xpReward: activeTweet.xpReward,
        completed: true
      });
    } else {
      await task.update({ 
        completed: true,
        xpReward: activeTweet.xpReward
      });
    }
    
    // Award XP
    await user.increment('xp', { by: activeTweet.xpReward });
    
    // Update position
    await calculatePosition(numericUserId);
    
    res.json({ 
      success: true, 
      message: 'Twitter like/repost verified successfully',
      xpAwarded: activeTweet.xpReward
    });
  } catch (error) {
    console.error('Error verifying Twitter like/repost:', error);
    res.status(500).json({ error: 'Failed to verify Twitter like/repost' });
  }
});

// Reset Twitter like/repost task
router.post('/reset-task', authenticateToken, isAdmin, async (req, res) => {
  const { userId } = req.body;
  
  if (!userId) {
    return res.status(400).json({ error: 'userId is required' });
  }

  try {
    // Reset Twitter like/repost task
    await Task.update(
      { 
        completed: false,
        username: null,
        verificationCode: null
      },
      { 
        where: { 
          userId,
          taskId: 'twitter_likepost'
        }
      }
    );

    res.json({ success: true, message: 'Twitter like/repost task reset successfully' });
  } catch (error) {
    console.error('Error resetting Twitter like/repost task:', error);
    res.status(500).json({ error: 'Failed to reset Twitter like/repost task' });
  }
});

// Deactivate Twitter like/repost task
router.post('/deactivate/:id', authenticateToken, isAdmin, async (req, res) => {
  const { id } = req.params;
  
  console.log(`Attempting to deactivate Twitter like/repost task with ID: ${id}`);
  
  if (!id) {
    console.log('No task ID provided');
    return res.status(400).json({ error: 'Task ID is required' });
  }

  try {
    // Find the task
    console.log(`Finding task with ID: ${id}`);
    const tweet = await TwitterLikePost.findByPk(id);
    console.log('Task found:', tweet);

    if (!tweet) {
      console.log(`Task with ID ${id} not found`);
      return res.status(404).json({ error: 'Twitter like/repost task not found' });
    }

    // Deactivate the task
    console.log(`Deactivating task with ID: ${id}`);
    await tweet.update({ active: false });
    console.log(`Task with ID ${id} deactivated successfully`);

    res.json({ 
      success: true, 
      message: 'Twitter like/repost task deactivated successfully'
    });
  } catch (error) {
    console.error('Error deactivating Twitter like/repost task:', error);
    res.status(500).json({ error: 'Failed to deactivate Twitter like/repost task', details: error.message });
  }
});

// Delete Twitter like/repost task
router.post('/delete/:id', authenticateToken, isAdmin, async (req, res) => {
  const { id } = req.params;
  
  console.log(`Attempting to delete Twitter like/repost task with ID: ${id}`);
  
  if (!id) {
    console.log('No task ID provided');
    return res.status(400).json({ error: 'Task ID is required' });
  }

  try {
    // Find the task
    console.log(`Finding task with ID: ${id}`);
    const tweet = await TwitterLikePost.findByPk(id);
    console.log('Task found:', tweet);

    if (!tweet) {
      console.log(`Task with ID ${id} not found`);
      return res.status(404).json({ error: 'Twitter like/repost task not found' });
    }

    // Delete the task
    console.log(`Deleting task with ID: ${id}`);
    await tweet.destroy();
    console.log(`Task with ID ${id} deleted successfully`);

    res.json({ 
      success: true, 
      message: 'Twitter like/repost task deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting Twitter like/repost task:', error);
    res.status(500).json({ error: 'Failed to delete Twitter like/repost task', details: error.message });
  }
});

// Get all Twitter like/repost tasks (for debugging)
router.get('/all', authenticateToken, isAdmin, async (req, res) => {
  try {
    const tasks = await TwitterLikePost.findAll();
    console.log('All Twitter like/repost tasks:', tasks);
    
    res.json(tasks);
  } catch (error) {
    console.error('Error getting all Twitter like/repost tasks:', error);
    res.status(500).json({ error: 'Failed to get all Twitter like/repost tasks' });
  }
});

module.exports = router;
