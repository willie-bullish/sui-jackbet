const express = require('express');
const router = express.Router();
const { User, Task, sequelize } = require('../models');
const { calculatePosition } = require('../utils');
const { Op } = require('sequelize');
const authenticateToken = require('../middleware/auth');
const validateUserId = require('../middleware/validateUserId');
const redisClient = require('../utils/redis');

// Middleware to check if user is admin
const isAdmin = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.user.id);
    if (user && user.isAdmin) {
      next();
    } else {
      res.status(403).json({ error: 'Unauthorized: Admin access required' });
    }
  } catch (error) {
    console.error('Error checking admin status:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Middleware to check and reset daily tasks
const checkAndResetDailyTasks = async (req, res, next) => {
  try {
    const { userId } = req.body;
    if (!userId) {
      return next();
    }

    const now = new Date();
    const todayMidnight = new Date();
    todayMidnight.setUTCHours(0, 0, 0, 0);

    // Find all daily tasks for the user
    const dailyTasks = await Task.findAll({
      where: {
        user_id: userId,
        type: 'daily'
      }
    });

    // Check each task and reset if needed
    for (const task of dailyTasks) {
      const lastCheckin = task.next_claim_time ? new Date(task.next_claim_time) : null;
      const hasNextClaimTimePassed = lastCheckin ? lastCheckin <= now : true;
      
      // Reset task if next claim time has passed
      if (hasNextClaimTimePassed) {
        console.log('Resetting daily task:', {
          taskId: task.task_id,
          nextClaimTime: task.next_claim_time,
          now: now.toISOString()
        });
        await task.update({
          completed: false,
          next_claim_time: null
        });
      }
    }

    next();
  } catch (error) {
    console.error('Error checking daily tasks:', error);
    next();
  }
};

// Complete a task
router.post('/:taskId/complete', authenticateToken, validateUserId, checkAndResetDailyTasks, async (req, res) => {
  try {
    console.log('Task completion request:', {
      taskId: req.params.taskId,
      userId: req.body.userId,
      timestamp: new Date().toISOString()
    });

    const { userId, platform = null, username = null } = req.body;
    
    if (!userId) {
      return res.status(400).json({ error: 'userId is required' });
    }

    // Find user and task
    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const task = await Task.findOne({
      where: { 
        user_id: userId,
        task_id: req.params.taskId
      }
    });

    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    // For daily tasks, check if already completed today
    if (task.type === 'daily') {
      const now = new Date();
      const lastCheckin = user.last_daily_checkin ? new Date(user.last_daily_checkin) : null;
      
      // Get today's UTC midnight
      const todayMidnight = new Date();
      todayMidnight.setUTCHours(0, 0, 0, 0);
      
      // If last checkin was after today's UTC midnight, user has already claimed today
      if (lastCheckin && lastCheckin >= todayMidnight) {
        console.log('Daily task already claimed today:', {
          lastCheckin: lastCheckin.toISOString(),
          todayMidnight: todayMidnight.toISOString(),
          now: now.toISOString()
        });
        return res.status(400).json({ 
          error: 'Task cannot be claimed yet',
          nextAvailable: new Date(todayMidnight.getTime() + 24 * 60 * 60 * 1000).toISOString()
        });
      }

      // Set next claim time to tomorrow at UTC midnight
      const tomorrow = new Date();
      tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
      tomorrow.setUTCHours(0, 0, 0, 0);
      
      console.log('Completing daily task:', {
        userId,
        taskId: req.params.taskId,
        xpReward: task.xp_reward,
        nextClaimTime: tomorrow.toISOString()
      });

      await task.update({
        completed: true,
        next_claim_time: tomorrow
      });

      // Update user's lastDailyCheckin
      await user.update({
        last_daily_checkin: now
      });
    } else {
      await task.update({
        completed: true,
        platform,
        username
      });
    }

    // Award XP
    console.log('Awarding XP:', {
      userId,
      currentXp: user.xp,
      xpReward: task.xp_reward,
      newXp: user.xp + task.xp_reward
    });

    await user.increment('xp', { by: task.xp_reward });
    await calculatePosition(userId);

    // Return updated user data with tasks
    const updatedUser = await User.findByPk(userId, {
      include: [
        {
          model: Task,
          attributes: ['id', 'task_id', 'type', 'completed', 'next_claim_time', 'platform', 'username', 'xp_reward']
        }
      ]
    });
    
    console.log('Task completion successful:', {
      userId,
      taskId: req.params.taskId,
      newXp: updatedUser.xp
    });

    res.json(updatedUser);
  } catch (error) {
    console.error('Error completing task:', error);
    res.status(400).json({ error: error.message });
  }
});

// Daily check-in endpoint
router.post('/daily-checkin', authenticateToken, async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { userId } = req.body;
    if (!userId) return res.status(400).json({ error: 'userId is required' });

    // Lock user row
    const user = await User.findByPk(userId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!user) {
      await t.rollback();
      return res.status(404).json({ error: 'User not found' });
    }

    // Lock task row
    let task = await Task.findOne({
      where: { userId, taskId: 'daily_checkin' },
      transaction: t,
      lock: t.LOCK.UPDATE
    });
    if (!task) {
      task = await Task.create({
        userId,
        taskId: 'daily_checkin',
        type: 'daily',
        platform: 'app',
        xpReward: 10,
        completed: false
      }, { transaction: t });
    }

    // Get today's UTC midnight
    const now = new Date();
    const todayMidnight = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

    // Only allow if lastDailyCheckin is before today
    if (user.lastDailyCheckin && new Date(user.lastDailyCheckin) >= todayMidnight) {
      await t.rollback();
      return res.status(400).json({ error: 'Already claimed today' });
    }

    // Update user and task
    user.lastDailyCheckin = now;
    await user.save({ transaction: t });

    task.completed = true;
    task.nextClaimTime = new Date(todayMidnight.getTime() + 24 * 60 * 60 * 1000);
    await task.save({ transaction: t });

    await t.commit();
    return res.json({
      success: true,
      lastDailyCheckin: user.lastDailyCheckin,
      nextClaimTime: task.nextClaimTime
    });
  } catch (error) {
    await t.rollback();
    return res.status(500).json({ error: error.message });
  }
});

// Daily check-in with spinner XP - Step 1: Prepare spinner
router.post('/daily-checkin-spinner/prepare', authenticateToken, validateUserId, async (req, res) => {
  try {
    const { userId } = req.body;
    
    if (!userId) {
      return res.status(400).json({ error: 'userId is required' });
    }

    // Find the user
    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Get today's UTC midnight
    const todayMidnight = new Date();
    todayMidnight.setUTCHours(0, 0, 0, 0);

    // Find the daily check-in task
    const task = await Task.findOne({
      where: { 
        userId: userId,
        taskId: 'daily_checkin'
      }
    });

    // If task exists, check if it needs to be reset for a new day
    if (task && task.completed) {
      // If the user's last check-in was before today's midnight, reset the task
      if (user.lastDailyCheckin) {
        const lastCheckin = new Date(user.lastDailyCheckin);
        
        console.log('Daily check-in validation:', {
          userId,
          lastCheckin: lastCheckin.toISOString(),
          todayMidnight: todayMidnight.toISOString(),
          hasClaimedToday: lastCheckin >= todayMidnight
        });
        
        // If last check-in is before today's midnight, reset the task
        if (lastCheckin < todayMidnight) {
          await task.update({ completed: false });
          console.log(`Reset daily check-in task for user ${userId} as it's a new day`);
        }
      }
    }

    // Check if the user has already claimed their daily reward today
    if (user.lastDailyCheckin) {
      const lastCheckin = new Date(user.lastDailyCheckin);
      const today = new Date();
      
      // If last check-in is after today's midnight, they've already claimed today
      if (lastCheckin >= todayMidnight) {
        // Get tomorrow's UTC midnight for next claim time
        const tomorrowMidnight = new Date(todayMidnight);
        tomorrowMidnight.setUTCDate(tomorrowMidnight.getUTCDate() + 1);
        
        const timeUntilNextClaim = tomorrowMidnight.getTime() - today.getTime();
        const hoursRemaining = Math.floor(timeUntilNextClaim / (1000 * 60 * 60));
        const minutesRemaining = Math.floor((timeUntilNextClaim % (1000 * 60 * 60)) / (1000 * 60));
        
        return res.status(400).json({ 
          error: `You've already claimed your daily reward. Next claim available in ${hoursRemaining}h ${minutesRemaining}m.`,
          nextClaimTime: tomorrowMidnight.getTime()
        });
      }
    }

    // Server-side spinner logic with proper probabilities
    const xpValues = [2, 5, 10, 20, 50, 100];
    const probabilities = [0.549, 0.29, 0.10, 0.05, 0.01, 0.001];
    
    // Generate a random number between 0 and 1
    const rand = Math.random();
    
    // Determine which XP amount was selected based on the random value
    let cumulativeProbability = 0;
    let xpAmount = xpValues[0]; // Default to the first value
    let spinnerSegmentIndex = 0;
    
    for (let i = 0; i < probabilities.length; i++) {
      cumulativeProbability += probabilities[i];
      if (rand <= cumulativeProbability) {
        xpAmount = xpValues[i];
        spinnerSegmentIndex = i;
        break;
      }
    }
    
    console.log('Server-side spinner result:', {
      randomValue: rand,
      selectedXpAmount: xpAmount,
      spinnerSegmentIndex
    });

    // Store the spinner result in Redis
    const spinnerResult = {
      xpAmount,
      spinnerSegmentIndex,
      timestamp: Date.now(),
      expiresAt: Date.now() + (10 * 60 * 1000) // 10 minutes expiration
    };
    
    // Set key with 10 minute expiration
    await redisClient.set(`spinner:${userId}`, JSON.stringify(spinnerResult), {
      EX: 600 // 10 minutes in seconds
    });

    res.json({
      success: true,
      message: 'Spinner prepared successfully',
      spinnerSegmentIndex,
      xpAmount,
      // Don't award XP yet, just return the spinner result
      pendingXp: xpAmount
    });
  } catch (error) {
    console.error('Error preparing daily check-in spinner:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Daily check-in with spinner XP - Step 2: Confirm spin and award XP
router.post('/daily-checkin-spinner/confirm', authenticateToken, validateUserId, async (req, res) => {
  try {
    const { userId } = req.body;
    
    if (!userId) {
      return res.status(400).json({ error: 'userId is required' });
    }

    // Find the user
    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Check if the user has already claimed their daily reward today
    if (user.lastDailyCheckin) {
      const lastCheckin = new Date(user.lastDailyCheckin);
      const today = new Date();
      
      // Get today's UTC midnight
      const todayMidnight = new Date();
      todayMidnight.setUTCHours(0, 0, 0, 0);
      
      console.log('Daily check-in validation:', {
        userId,
        lastCheckin: lastCheckin.toISOString(),
        todayMidnight: todayMidnight.toISOString(),
        hasClaimedToday: lastCheckin >= todayMidnight
      });
      
      // If last check-in is after today's midnight, they've already claimed today
      if (lastCheckin >= todayMidnight) {
        // Get tomorrow's UTC midnight for next claim time
        const tomorrowMidnight = new Date(todayMidnight);
        tomorrowMidnight.setUTCDate(tomorrowMidnight.getUTCDate() + 1);
        
        const timeUntilNextClaim = tomorrowMidnight.getTime() - today.getTime();
        const hoursRemaining = Math.floor(timeUntilNextClaim / (1000 * 60 * 60));
        const minutesRemaining = Math.floor((timeUntilNextClaim % (1000 * 60 * 60)) / (1000 * 60));
        
        return res.status(400).json({ 
          error: `You've already claimed your daily reward. Next claim available in ${hoursRemaining}h ${minutesRemaining}m.`,
          nextClaimTime: tomorrowMidnight.getTime()
        });
      }
    }

    // Get spinner result from Redis
    const spinnerResultJson = await redisClient.get(`spinner:${userId}`);
    if (!spinnerResultJson) {
      return res.status(400).json({ 
        error: 'No pending spinner result found. Please prepare the spinner first.' 
      });
    }

    // Parse the stored spinner result
    const spinnerResult = JSON.parse(spinnerResultJson);
    
    // Check if the result has expired
    if (Date.now() > spinnerResult.expiresAt) {
      // Delete from Redis
      await redisClient.del(`spinner:${userId}`);
      return res.status(400).json({ 
        error: 'Spinner result has expired. Please try again.' 
      });
    }

    const { xpAmount, spinnerSegmentIndex } = spinnerResult;

    // Find task
    const task = await Task.findOne({
      where: { 
        user_id: userId,
        task_id: 'daily_checkin'
      }
    });

    if (!task) {
      // Create the task if it doesn't exist
      await Task.create({
        user_id: userId,
        task_id: 'daily_checkin',
        type: 'daily',
        platform: 'app',
        xp_reward: xpAmount,
        completed: true
      });
    } else {
      // Update existing task
      await task.update({
        completed: true,
        xp_reward: xpAmount
      });
    }

    // Get today's UTC midnight
    const todayMidnight = new Date();
    todayMidnight.setUTCHours(0, 0, 0, 0);

    // Get tomorrow's UTC midnight for next claim time
    const tomorrowMidnight = new Date(todayMidnight);
    tomorrowMidnight.setUTCDate(tomorrowMidnight.getUTCDate() + 1);

    // Update task with next claim time
    if (task) {
      await task.update({
        next_claim_time: tomorrowMidnight
      });
    }

    // Update user XP and last check-in time
    const now = new Date();
    const updatedUser = await user.update({
      xp: user.xp + xpAmount,
      last_daily_checkin: now
    });

    // Recalculate leaderboard positions
    await calculatePosition();

    // Clean up the spinner result from Redis
    await redisClient.del(`spinner:${userId}`);

    res.json({
      success: true,
      message: 'Daily check-in completed successfully',
      xpAwarded: xpAmount,
      spinnerSegmentIndex,
      data: {
        user: {
          id: updatedUser.id,
          username: updatedUser.username,
          xp: updatedUser.xp,
          position: updatedUser.position,
          lastDailyCheckin: updatedUser.last_daily_checkin
        }
      }
    });
  } catch (error) {
    console.error('Error confirming daily check-in spinner:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Keep the original endpoint for backward compatibility, but make it call the prepare endpoint
router.post('/daily-checkin-spinner', authenticateToken, validateUserId, async (req, res) => {
  try {
    const { userId } = req.body;
    
    if (!userId) {
      return res.status(400).json({ error: 'userId is required' });
    }

    // Server-side spinner logic with proper probabilities
    const xpValues = [2, 5, 10, 20, 50, 100];
    const probabilities = [0.549, 0.29, 0.10, 0.05, 0.01, 0.001];
    
    // Generate a random number between 0 and 1
    const rand = Math.random();
    
    // Determine the XP amount based on the random number and probabilities
    let cumulativeProbability = 0;
    let xpAmount = xpValues[0]; // Default to lowest amount
    let spinnerSegmentIndex = 0; // Initialize spinner segment index
    
    for (let i = 0; i < probabilities.length; i++) {
      cumulativeProbability += probabilities[i];
      if (rand <= cumulativeProbability) {
        xpAmount = xpValues[i];
        spinnerSegmentIndex = i;
        break;
      }
    }
    
    console.log('Server-side spinner result:', {
      randomValue: rand,
      selectedXpAmount: xpAmount,
      spinnerSegmentIndex
    });

    // Find user and task
    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const task = await Task.findOne({
      where: { 
        user_id: userId,
        task_id: 'daily_checkin'
      }
    });

    if (!task) {
      return res.status(404).json({ error: 'Daily check-in task not found' });
    }

    // For daily tasks, check if already completed today
    const now = new Date(); // Server time, not client time
    const lastCheckin = user.last_daily_checkin ? new Date(user.last_daily_checkin) : null;
    
    // Get today's UTC midnight
    const todayMidnight = new Date();
    todayMidnight.setUTCHours(0, 0, 0, 0);
    
    console.log('Daily check-in time validation:', {
      serverTime: now.toISOString(),
      lastCheckin: lastCheckin?.toISOString(),
      todayMidnight: todayMidnight.toISOString(),
      hasClaimedToday: lastCheckin && lastCheckin >= todayMidnight
    });
    
    // If last checkin was after today's UTC midnight, user has already claimed today
    if (lastCheckin && lastCheckin >= todayMidnight) {
      return res.status(400).json({ 
        error: 'Daily check-in already completed today',
        nextClaimTime: new Date(todayMidnight.getTime() + 24 * 60 * 60 * 1000).toISOString()
      });
    }

    // Get tomorrow's UTC midnight for next claim time
    const tomorrowMidnight = new Date(todayMidnight);
    tomorrowMidnight.setUTCDate(tomorrowMidnight.getUTCDate() + 1);

    // Update task
    await task.update({
      completed: true,
      next_claim_time: tomorrowMidnight,
      xp_reward: xpAmount // Update with the spinner result
    });

    // Update user XP and last check-in time
    const updatedUser = await user.update({
      xp: user.xp + xpAmount,
      last_daily_checkin: now
    });

    // Recalculate leaderboard positions
    await calculatePosition();

    res.json({
      success: true,
      message: 'Daily check-in completed successfully',
      xpAwarded: xpAmount,
      spinnerSegmentIndex,
      data: {
        user: {
          id: updatedUser.id,
          username: updatedUser.username,
          xp: updatedUser.xp,
          position: updatedUser.position,
          lastDailyCheckin: updatedUser.last_daily_checkin
        }
      }
    });
  } catch (error) {
    console.error('Error in daily check-in with spinner:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Test endpoint to reset daily check-in task (only for development)
router.post('/reset-daily-task', authenticateToken, isAdmin, async (req, res) => {
  const { userId } = req.body;
  
  if (!userId) {
    return res.status(400).json({ error: 'userId is required' });
  }

  try {
    // Use a transaction to ensure all updates are atomic
    const transaction = await sequelize.transaction();

    try {
      // Find the task
      const task = await Task.findOne({
        where: {
          user_id: userId,
          task_id: 'daily_checkin'
        },
        transaction
      });

      if (task) {
        console.log('Before task reset:', {
          taskId: task.task_id,
          completed: task.completed,
          nextClaimTime: task.next_claim_time
        });
        
        // Reset the task
        await task.update({
          completed: false,
          next_claim_time: null
        }, { transaction });
        
        console.log('After task reset:', {
          taskId: task.task_id,
          completed: task.completed,
          nextClaimTime: task.next_claim_time
        });
        
        // Clear last daily check-in from user table
        // Use direct SQL update to ensure the field is properly reset
        await sequelize.query(
          `UPDATE users SET last_daily_checkin = NULL WHERE id = ?`,
          {
            replacements: [userId],
            type: sequelize.QueryTypes.UPDATE,
            transaction
          }
        );
        
        console.log(`Reset lastDailyCheckin for user ${userId} using direct SQL`);
        
        // Also clear any pending spinner results for this user
        try {
          await redisClient.del(`spinner:${userId}`);
          console.log(`Cleared pending spinner results for user ${userId}`);
        } catch (error) {
          console.error(`Error clearing spinner results for user ${userId}:`, error);
        }
        
        await transaction.commit();
        
        // Force clear the user's cache in memory
        const cachedUser = await User.findByPk(userId, { raw: true });
        console.log('User after reset:', {
          userId: cachedUser.id,
          lastDailyCheckin: cachedUser.last_daily_checkin
        });
        
        return res.json({ 
          success: true,
          message: 'Daily check-in task reset successfully'
        });
      } else {
        await transaction.rollback();
        return res.status(404).json({ 
          error: 'Daily check-in task not found for user'
        });
      }
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  } catch (error) {
    console.error('Error resetting daily check-in task:', error);
    return res.status(500).json({ 
      error: 'Failed to reset daily check-in task',
      details: error.message
    });
  }
});

// Admin endpoint to reset any task for a user
router.post('/reset-task', authenticateToken, isAdmin, async (req, res) => {
  const { userId, taskId } = req.body;
  
  if (!userId || !taskId) {
    return res.status(400).json({ error: 'userId and taskId are required' });
  }

  try {
    console.log(`Admin requested reset of task ${taskId} for user ${userId}`);
    
    // Find the task
    const task = await Task.findOne({
      where: {
        user_id: userId,
        task_id: taskId
      }
    });

    if (!task) {
      return res.status(404).json({ error: `Task ${taskId} not found for user ${userId}` });
    }

    // Reset the task
    console.log('Before task reset:', {
      taskId: task.task_id,
      completed: task.completed,
      nextClaimTime: task.next_claim_time
    });
    
    task.completed = false;
    task.next_claim_time = null;
    await task.save();
    
    console.log('After task reset:', {
      taskId: task.task_id,
      completed: task.completed,
      nextClaimTime: task.next_claim_time
    });
    
    // For specific tasks, we may need additional resets
    if (taskId === 'daily_checkin') {
      // Clear last daily check-in from user table using direct SQL
      // This ensures the field is properly set to NULL in the database
      await sequelize.query(
        `UPDATE users SET last_daily_checkin = NULL WHERE id = ?`,
        {
          replacements: [userId],
          type: sequelize.QueryTypes.UPDATE
        }
      );
      
      console.log(`Reset lastDailyCheckin for user ${userId} using direct SQL`);
      
      // Also clear any pending spinner results for this user
      try {
        await redisClient.del(`spinner:${userId}`);
        console.log(`Cleared pending spinner results for user ${userId}`);
      } catch (error) {
        console.error(`Error clearing spinner results for user ${userId}:`, error);
      }
      
      // Force clear the user's cache in memory
      const cachedUser = await User.findByPk(userId, { raw: true });
      console.log('User after reset:', {
        userId: cachedUser.id,
        lastDailyCheckin: cachedUser.last_daily_checkin
      });
    }
    
    return res.json({ 
      success: true, 
      message: `Task ${taskId} reset successfully for user ${userId}`
    });
  } catch (error) {
    console.error('Error resetting task:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Reset daily tasks
router.post('/reset-daily', authenticateToken, isAdmin, async (req, res) => {
  try {
    const now = new Date();
    await Task.update(
      { 
        completed: false,
        next_claim_time: null
      },
      {
        where: {
          type: 'daily',
          next_claim_time: { [Op.lt]: now }
        }
      }
    );
    res.json({ message: 'Daily tasks reset successfully' });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Get all tasks for a user
router.get('/', authenticateToken, validateUserId, checkAndResetDailyTasks, async (req, res) => {
  try {
    const { userId } = req.body;
    const tasks = await Task.findAll({
      where: { user_id: userId },
      order: [['created_at', 'DESC']]
    });
    res.json(tasks);
  } catch (error) {
    console.error('Error fetching tasks:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
