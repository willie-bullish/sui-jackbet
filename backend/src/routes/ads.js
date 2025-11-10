const express = require('express');
const router = express.Router();
const authenticateToken = require('../middleware/auth');
const { User, Task, AdView } = require('../models');

// Debug endpoint to check if the ads route is working
router.get('/status', (req, res) => {
  return res.json({
    status: 'ok',
    message: 'Ads API is working'
  });
});

// Verify ad view and award XP
router.post('/verify-view', authenticateToken, async (req, res) => {
  try {
    console.log('Ad verification request received:', req.body);
    console.log('User from token:', req.user);
    
    const userId = req.user.id;
    const { adType, bonusXp } = req.body;
    
    // Check daily ad view limit (10 per day)
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    
    // Count ad views for today
    const todayAdViews = await AdView.count({
      where: {
        userId: userId,
        createdAt: {
          [require('sequelize').Op.gte]: today,
          [require('sequelize').Op.lt]: tomorrow
        }
      }
    });
    
    console.log(`User ${userId} has watched ${todayAdViews} ads today`);
    
    // Check if user has reached the daily limit
    if (todayAdViews >= 10) {
      return res.status(429).json({
        success: false,
        error: 'Daily ad view limit reached. You can only claim ad rewards up to 10 times per day.',
        dailyLimit: 10,
        currentCount: todayAdViews
      });
    }
    
    // Default XP amount for watching an ad - updated to 25 XP
    const xpAmount = adType === 'bonus' ? (bonusXp || 50) : 25;
    
    console.log(`Verifying ad view for user ${userId}, awarding ${xpAmount} XP`);
    
    // Log the ad view first
    await AdView.create({
      userId: userId,
      createdAt: new Date()
    });
    
    // Award XP to user
    await User.increment('xp', { 
      by: xpAmount, 
      where: { id: userId } 
    });
    
    // If this is a task-based ad view, mark the task as completed
    if (adType === 'task') {
      // Find the watch_ad task for this user
      const task = await Task.findOne({
        where: {
          userId: userId,
          taskId: 'watch_ad'
        }
      });
      
      // If the task exists, mark it as completed
      if (task) {
        await task.update({ completed: true });
        console.log(`Marked watch_ad task as completed for user ${userId}`);
      } else {
        // Create the task if it doesn't exist
        await Task.create({
          userId: userId,
          taskId: 'watch_ad',
          type: 'social',
          platform: 'ad',
          completed: true,
          xpReward: 25
        });
        console.log(`Created and completed watch_ad task for user ${userId}`);
      }
    }
    
    // Return success response
    return res.json({
      success: true,
      message: 'Ad view verified successfully',
      xpAwarded: xpAmount,
      dailyAdViews: todayAdViews + 1,
      dailyLimit: 10
    });
  } catch (error) {
    console.error('Error verifying ad view:', error);
    return res.status(500).json({ 
      success: false,
      error: 'Failed to verify ad view',
      details: error.message 
    });
  }
});

module.exports = router;
