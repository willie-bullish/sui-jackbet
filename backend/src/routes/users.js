const express = require('express');
const router = express.Router();
const { User, Task, Referral } = require('../models');
const { generateReferralCode, calculatePosition } = require('../utils');
const authenticateToken = require('../middleware/auth');
const isAdmin = require('../middleware/isAdmin'); // Assuming you have this middleware
const { Op } = require('sequelize');

// Register new user
router.post('/', async (req, res) => {
  try {
    console.log('\n=== New User Registration ===');
    console.log('Request body:', JSON.stringify(req.body, null, 2));
    const { walletAddress, username, email, referralCode } = req.body;
    
    // Validate required fields
    if (!walletAddress) {
      console.error('Missing wallet address');
      return res.status(400).json({ error: 'Wallet address is required' });
    }
    if (!username) {
      console.error('Missing username');
      return res.status(400).json({ error: 'Username is required' });
    }
    if (!email) {
      console.error('Missing email');
      return res.status(400).json({ error: 'Email is required' });
    }

    // Check if user already exists
    const existingUser = await User.findOne({ where: { walletAddress } });
    if (existingUser) {
      console.error('User already exists:', existingUser.toJSON());
      return res.status(400).json({ error: 'User already exists' });
    }

    // Check if username is taken
    const userWithUsername = await User.findOne({ where: { username } });
    if (userWithUsername) {
      console.error('Username already taken:', username);
      return res.status(400).json({ error: 'Username already taken' });
    }

    // Generate new referral code for the user
    const newReferralCode = generateReferralCode();
    console.log(`Generated new referral code for user: ${newReferralCode}`);

    // Create user with referral code and welcome XP
    const user = await User.create({
      walletAddress,
      username,
      email,
      referralCode: newReferralCode,
      xp: 100, // Welcome XP for new users
      position: 0
    });

    console.log('User created successfully:', {
      id: user.id,
      username: user.username,
      referralCode: user.referralCode
    });

    // If user was referred, create referral record
    if (referralCode) {
      try {
        console.log(`\nProcessing referral code: ${referralCode}`);
        const referrer = await User.findOne({ 
          where: { referralCode },
          attributes: ['id', 'username', 'referralCode']
        });
        
        if (referrer) {
          console.log(`Found referrer: ID=${referrer.id}, Username=${referrer.username}`);
          console.log(`Creating unverified referral: User ${user.id} was referred by ${referrer.id} with code ${referralCode}`);
          
          // Create the referral with status=unverified
          const referral = await Referral.create({
            referrerId: referrer.id,
            referredId: user.id,
            referralCode: referralCode,
            status: 'unverified',
            xpAwarded: false
          });
          
          if (referral) {
            console.log(`Unverified referral created successfully:`, {
              id: referral.id,
              referrerId: referral.referrerId,
              referredId: referral.referredId,
              status: referral.status,
              xpAwarded: referral.xpAwarded
            });
          } else {
            console.error('Failed to create referral record - returned null');
          }
        } else {
          console.warn(`Invalid referral code: ${referralCode} - No user found with this code`);
        }
      } catch (error) {
        console.error('Error creating referral:', error.message);
        console.error(error.stack);
        // Continue with user creation even if referral creation fails
      }
    } else {
      console.log('No referral code provided');
    }

    // Verify the user's referral status
    const userWithReferral = await User.findOne({
      where: { id: user.id },
      include: [{
        model: Referral,
        as: 'referredBy',
        include: [{
          model: User,
          as: 'referrer',
          attributes: ['id', 'username', 'referralCode']
        }]
      }]
    });

    console.log('\nFinal user state:', {
      id: userWithReferral.id,
      username: userWithReferral.username,
      referralCode: userWithReferral.referralCode,
      referredBy: userWithReferral.referredBy ? {
        id: userWithReferral.referredBy.id,
        referrer: userWithReferral.referredBy.referrer?.username,
        referrerId: userWithReferral.referredBy.referrerId,
        status: userWithReferral.referredBy.status,
        xpAwarded: userWithReferral.referredBy.xpAwarded
      } : null
    });

    res.status(201).json(user);
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get user by wallet address
router.get('/wallet/:walletAddress', authenticateToken, async (req, res) => {
  try {
    console.log('Fetching user by wallet address:', req.params.walletAddress);
    const user = await User.findOne({
      where: { walletAddress: req.params.walletAddress },
      include: [
        {
          model: Task,
          attributes: ['id', 'taskId', 'type', 'completed', 'nextClaimTime', 'platform', 'username', 'xpReward']
        }
      ]
    });
    
    if (!user) {
      console.log('User not found:', req.params.walletAddress);
      return res.status(404).json({ error: 'User not found' });
    }

    // Ensure position is up to date
    await calculatePosition(user.id);
    
    // Reload user to get updated position
    await user.reload();
    
    console.log('Returning user:', user.toJSON());
    res.json(user);
  } catch (err) {
    console.error('Error fetching user by wallet address:', err);
    res.status(500).json({ error: 'Failed to fetch user' });
  }
});

// Get current user from token
router.get('/me', authenticateToken, async (req, res) => {
  try {
    console.log('Fetching current user from token, userId:', req.user.id);
    
    const user = await User.findByPk(req.user.id, {
      include: [
        {
          model: Task,
          attributes: ['id', 'taskId', 'type', 'completed', 'nextClaimTime', 'platform', 'username', 'xpReward']
        }
      ]
    });
    
    if (!user) {
      console.log('User not found for token, userId:', req.user.id);
      return res.status(404).json({ error: 'User not found' });
    }

    // Ensure position is up to date
    await calculatePosition(user.id);
    
    // Reload user to get updated position
    await user.reload();
    
    console.log('Returning user from token:', user.toJSON());
    res.json(user);
  } catch (err) {
    console.error('Error fetching user from token:', err);
    res.status(500).json({ error: 'Failed to fetch user' });
  }
});

// Get user's position
router.get('/:userId/position', authenticateToken, async (req, res) => {
  try {
    console.log('Getting position for user:', req.params.userId);
    const { userId } = req.params;

    // Find the user
    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Count users with more XP
    const usersAhead = await User.count({
      where: {
        xp: {
          [Op.gt]: user.xp
        }
      }
    });

    // Position is usersAhead + 1 (since positions are 1-based)
    const currentPosition = usersAhead + 1;
    console.log('Position calculated:', currentPosition);

    res.json({ currentPosition });
  } catch (error) {
    console.error('Error getting user position:', error);
    res.status(400).json({ error: error.message });
  }
});

// Complete task
router.post('/:userId/tasks/:taskId/complete', authenticateToken, async (req, res) => {
  try {
    console.log('Completing task:', req.params.taskId, 'for user:', req.params.userId);
    const { userId, taskId } = req.params;

    // Verify the user matches the token
    if (req.user.id !== parseInt(userId)) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    // Find user and task
    const user = await User.findByPk(userId, {
      include: [Task]
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const task = await Task.findOne({
      where: {
        userId: userId,
        taskId: taskId
      }
    });

    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    // For daily tasks, check if already completed today
    if (task.type === 'daily') {
      const now = new Date();
      const lastClaim = task.nextClaimTime ? new Date(task.nextClaimTime) : null;
      
      if (lastClaim && now < lastClaim) {
        return res.status(400).json({ error: 'Task cannot be claimed yet' });
      }

      // Set next claim time to tomorrow at midnight
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(0, 0, 0, 0);
      
      await task.update({
        completed: true,
        nextClaimTime: tomorrow.getTime()
      });

      // Update user's lastDailyCheckin
      await user.update({
        lastDailyCheckin: new Date().toISOString()
      });
    } else {
      await task.update({
        completed: true
      });
    }

    // Award XP
    await user.increment('xp', { by: task.xpReward });
    await calculatePosition(user.id);

    // Reload user to get updated data
    await user.reload({
      include: [Task]
    });

    console.log('Task completed successfully:', task.toJSON());
    res.json(user);
  } catch (error) {
    console.error('Error completing task:', error);
    res.status(400).json({ error: error.message });
  }
});

// Update user balances
router.put('/:walletAddress/balance', authenticateToken, async (req, res) => {
  try {
    console.log('Updating user balances:', req.params.walletAddress);
    const { suiBalance, suiJackBalance } = req.body;
    const user = await User.findOne({
      where: { walletAddress: req.params.walletAddress }
    });
    
    if (!user) {
      console.log('User not found:', req.params.walletAddress);
      return res.status(404).json({ error: 'User not found' });
    }
    
    await user.update({ suiBalance, suiJackBalance });
    console.log('User balances updated:', user.toJSON());
    res.json(user);
  } catch (error) {
    console.error('Error updating user balances:', error);
    res.status(400).json({ error: error.message });
  }
});

// Get detailed user information for admin
router.get('/admin/user/:userId', authenticateToken, isAdmin, async (req, res) => {
  try {
    const userId = req.params.userId;
    
    // Get user details
    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    // Get all user tasks
    const tasks = await Task.findAll({
      where: { user_id: userId }
    });
    
    // Count completed daily check-ins
    const dailyCheckinCount = tasks.filter(task => 
      task.task_id === 'daily_checkin' && task.completed
    ).length;
    
    // Get user referrals
    let referralStats = {
      totalReferrals: 0,
      verifiedReferrals: 0,
      unverifiedReferrals: 0,
      totalXpEarned: 0,
      pendingXp: 0,
      recentReferrals: []
    };
    
    try {
      // Get referrals using the same endpoint that dashboard uses
      const referrals = await Referral.findAll({
        where: { referrerId: userId },
        include: [{
          model: User,
          as: 'referred',
          attributes: ['id', 'username', 'xp', 'twitter_username', 'created_at'],
          required: false
        }]
      });
      
      // Count verified and unverified referrals using the same logic as in referrals.js
      const verifiedReferrals = referrals.filter(r => r.status === 'verified');
      const unverifiedReferrals = referrals.filter(r => r.status === 'unverified');
      
      referralStats = {
        totalReferrals: referrals.length,
        verifiedReferrals: verifiedReferrals.length,
        unverifiedReferrals: unverifiedReferrals.length,
        totalXpEarned: verifiedReferrals.filter(r => r.xpAwarded).length * 500,
        pendingXp: unverifiedReferrals.length * 500,
        referralXP: verifiedReferrals.filter(r => r.xpAwarded).length * 500,
        recentReferrals: referrals.slice(0, 5).map(r => ({
          id: r.id,
          username: r.referred ? r.referred.username : 'Unknown User',
          status: r.status,
          xpAwarded: r.xpAwarded,
          createdAt: r.createdAt
        }))
      };
    } catch (error) {
      console.error('Error fetching referral stats in admin user details:', error);
      // Continue with empty stats if there's an error
    }
    
    // Get connected social accounts
    const connectedAccounts = {};
    if (user.twitter_username) connectedAccounts.twitter = user.twitter_username;
    if (user.discord_username) connectedAccounts.discord = user.discord_username;
    if (user.telegram_username) connectedAccounts.telegram = user.telegram_username;
    if (user.gmail_connected) connectedAccounts.gmail = 'Connected';
    
    // Compile user stats
    const userStats = {
      totalXP: user.xp,
      position: user.position,
      totalTasks: tasks.length,
      completedTasks: tasks.filter(task => task.completed).length,
      dailyCheckins: dailyCheckinCount,
      totalReferrals: referralStats.totalReferrals,
      verifiedReferrals: referralStats.verifiedReferrals,
      unverifiedReferrals: referralStats.unverifiedReferrals,
      referralXP: referralStats.referralXP,
      connectedAccounts
    };
    
    res.json({
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        walletAddress: user.wallet_address,
        xp: user.xp,
        position: user.position,
        referralCode: user.referral_code,
        suiBalance: user.sui_balance,
        suijackBalance: user.suijack_balance,
        lastDailyCheckin: user.last_daily_checkin,
        isAdmin: user.is_admin,
        createdAt: user.created_at,
        disabled: user.disabled || false
      },
      stats: userStats,
      tasks,
      referrals: referralStats.recentReferrals
    });
  } catch (error) {
    console.error('Error fetching user details:', error);
    res.status(500).json({ error: 'Failed to fetch user details' });
  }
});

// Update user XP (admin only)
router.put('/admin/user/:userId/xp', authenticateToken, isAdmin, async (req, res) => {
  try {
    const userId = req.params.userId;
    const { xp } = req.body;
    
    if (xp === undefined) {
      return res.status(400).json({ error: 'XP value is required' });
    }
    
    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    user.xp = parseInt(xp);
    await user.save();
    
    // Recalculate user position
    await calculatePosition();
    
    res.json({ 
      success: true, 
      message: `User XP updated to ${xp}`,
      user: {
        id: user.id,
        username: user.username,
        xp: user.xp
      }
    });
  } catch (error) {
    console.error('Error updating user XP:', error);
    res.status(500).json({ error: 'Failed to update user XP' });
  }
});

// Update user account status (enable/disable)
router.put('/admin/user/:userId/status', authenticateToken, isAdmin, async (req, res) => {
  try {
    const userId = req.params.userId;
    const { disabled } = req.body;
    
    if (disabled === undefined) {
      return res.status(400).json({ error: 'Disabled status is required' });
    }
    
    const user = await User.findByPk(userId);
    
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    user.disabled = disabled;
    await user.save();
    
    res.json({ 
      success: true, 
      message: `User account ${disabled ? 'disabled' : 'enabled'} successfully`,
      user: {
        id: user.id,
        username: user.username,
        disabled: user.disabled
      }
    });
  } catch (error) {
    console.error('Error updating user status:', error);
    res.status(500).json({ error: 'Failed to update user status' });
  }
});

module.exports = router;
