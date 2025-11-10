const express = require('express');
const router = express.Router();
const { TwitterAccount, TwitterFollowTask, User } = require('../models');
const { sequelize } = require('../models');
const { TwitterApi } = require('twitter-api-v2');
const authenticateToken = require('../middleware/auth');

// Initialize Twitter client with Bearer token for API calls
const twitterBearer = new TwitterApi(process.env.TWITTER_BEARER_TOKEN);
const readOnlyClient = twitterBearer.readOnly;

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

// Get all Twitter accounts
router.get('/accounts', authenticateToken, isAdmin, async (req, res) => {
  try {
    const accounts = await TwitterAccount.findAll({
      order: [['createdAt', 'DESC']]
    });
    res.json(accounts);
  } catch (error) {
    console.error('Error fetching Twitter accounts:', error);
    res.status(500).json({ error: 'Failed to fetch Twitter accounts' });
  }
});

// Get a single Twitter account
router.get('/accounts/:id', authenticateToken, isAdmin, async (req, res) => {
  try {
    const account = await TwitterAccount.findByPk(req.params.id);
    if (!account) {
      return res.status(404).json({ error: 'Twitter account not found' });
    }
    res.json(account);
  } catch (error) {
    console.error('Error fetching Twitter account:', error);
    res.status(500).json({ error: 'Failed to fetch Twitter account' });
  }
});

// Create a new Twitter account
router.post('/accounts', authenticateToken, isAdmin, async (req, res) => {
  const transaction = await sequelize.transaction();
  
  try {
    const { username, displayName, description, xpReward, skipVerification } = req.body;
    
    if (!username || !displayName) {
      await transaction.rollback();
      return res.status(400).json({ error: 'Username and display name are required' });
    }
    
    // If skipVerification is true, bypass Twitter API verification
    if (skipVerification) {
      console.log('Skipping Twitter API verification due to skipVerification flag');
      
      // Create the Twitter account without verification
      const account = await TwitterAccount.create({
        username,
        twitterId: `manual_${Date.now()}`, // Use a placeholder ID
        displayName,
        description: description || '',
        xpReward: xpReward || 50,
        active: true,
        verificationSkipped: true
      }, { transaction });
      
      await transaction.commit();
      return res.status(201).json({
        ...account.toJSON(),
        note: 'Twitter API verification was skipped. The account was created with a placeholder Twitter ID.'
      });
    }
    
    // Verify the Twitter username exists and get its ID
    try {
      const user = await readOnlyClient.v2.userByUsername(username);
      if (!user || !user.data) {
        await transaction.rollback();
        return res.status(400).json({ error: 'Twitter username not found' });
      }
      
      // Create the Twitter account
      const account = await TwitterAccount.create({
        username,
        twitterId: user.data.id,
        displayName,
        description: description || '',
        xpReward: xpReward || 50,
        active: true,
        verificationSkipped: false
      }, { transaction });
      
      await transaction.commit();
      res.status(201).json(account);
    } catch (error) {
      await transaction.rollback();
      console.error('Error verifying Twitter username:', error);
      
      // Check if it's a rate limit error
      if (error.code === 429) {
        return res.status(429).json({ 
          error: 'Twitter API rate limit exceeded. Try again later or use skipVerification=true to bypass verification.',
          isRateLimited: true,
          resetTime: error.rateLimit?.reset ? new Date(error.rateLimit.reset * 1000).toISOString() : null
        });
      }
      
      res.status(400).json({ error: 'Failed to verify Twitter username' });
    }
  } catch (error) {
    await transaction.rollback();
    console.error('Error creating Twitter account:', error);
    res.status(500).json({ error: 'Failed to create Twitter account' });
  }
});

// Update a Twitter account
router.put('/accounts/:id', authenticateToken, isAdmin, async (req, res) => {
  const transaction = await sequelize.transaction();
  
  try {
    const { displayName, description, xpReward, active } = req.body;
    
    const account = await TwitterAccount.findByPk(req.params.id, { transaction });
    if (!account) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Twitter account not found' });
    }
    
    // Update fields
    if (displayName !== undefined) account.displayName = displayName;
    if (description !== undefined) account.description = description;
    if (xpReward !== undefined) account.xpReward = xpReward;
    if (active !== undefined) account.active = active;
    
    await account.save({ transaction });
    await transaction.commit();
    
    res.json(account);
  } catch (error) {
    await transaction.rollback();
    console.error('Error updating Twitter account:', error);
    res.status(500).json({ error: 'Failed to update Twitter account' });
  }
});

// Delete a Twitter account
router.delete('/accounts/:id', authenticateToken, isAdmin, async (req, res) => {
  const transaction = await sequelize.transaction();
  
  try {
    const account = await TwitterAccount.findByPk(req.params.id, { transaction });
    if (!account) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Twitter account not found' });
    }
    
    // Delete the account (this will cascade delete all follow tasks)
    await account.destroy({ transaction });
    await transaction.commit();
    
    res.json({ success: true, message: 'Twitter account deleted successfully' });
  } catch (error) {
    await transaction.rollback();
    console.error('Error deleting Twitter account:', error);
    res.status(500).json({ error: 'Failed to delete Twitter account' });
  }
});

// Get statistics for a Twitter account
router.get('/accounts/:id/stats', authenticateToken, isAdmin, async (req, res) => {
  try {
    const accountId = req.params.id;
    
    // Get total tasks and completed tasks
    const totalTasks = await TwitterFollowTask.count({
      where: { twitterAccountId: accountId }
    });
    
    const completedTasks = await TwitterFollowTask.count({
      where: { 
        twitterAccountId: accountId,
        completed: true
      }
    });
    
    res.json({
      totalTasks,
      completedTasks,
      completionRate: totalTasks > 0 ? (completedTasks / totalTasks * 100).toFixed(2) + '%' : '0%'
    });
  } catch (error) {
    console.error('Error fetching Twitter account stats:', error);
    res.status(500).json({ error: 'Failed to fetch Twitter account statistics' });
  }
});

module.exports = router;
