const express = require('express');
const router = express.Router();
const { User, Task, Referral } = require('../models');
const { calculatePosition } = require('../utils');
const { sequelize } = require('../models');
const { Op } = require('sequelize');
const { TwitterApi } = require('twitter-api-v2');
const authenticateToken = require('../middleware/auth');
const validateUserId = require('../middleware/validateUserId');
const isAdmin = require('../middleware/isAdmin'); 
const redisClient = require('../utils/redis');

// Initialize Twitter client with OAuth 2.0
const twitterClient = new TwitterApi({
  clientId: process.env.TWITTER_OAUTH2_CLIENT_ID,
  clientSecret: process.env.TWITTER_OAUTH2_CLIENT_SECRET,
});

// Helper function to store OAuth data in Redis
async function storeOAuthData(state, data) {
  await redisClient.set(`oauth:${state}`, JSON.stringify(data), {
    EX: 3600 // 1 hour expiration
  });
}

// Helper function to get OAuth data from Redis
async function getOAuthData(state) {
  const data = await redisClient.get(`oauth:${state}`);
  return data ? JSON.parse(data) : null;
}

// Helper function to delete OAuth data from Redis
async function deleteOAuthData(state) {
  await redisClient.del(`oauth:${state}`);
}

// Helper function to refresh access token if needed
async function refreshAccessTokenIfNeeded(task) {
  if (!task.twitterVerificationCode) return null;
  
  const [accessToken, refreshToken] = task.twitterVerificationCode.split(':');
  if (!refreshToken) return accessToken;

  try {
    const { accessToken: newAccessToken, refreshToken: newRefreshToken } = await twitterClient.refreshOAuth2Token(refreshToken);
    
    // Update the task with new tokens
    task.twitterVerificationCode = `${newAccessToken}:${newRefreshToken}`;
    await task.save();
    
    return newAccessToken;
  } catch (error) {
    console.error('Error refreshing token:', error);
    return accessToken; // Return existing token if refresh fails
  }
}

// Step 1: Start Twitter OAuth 2.0 - get authorization URL
router.get('/login', async (req, res) => {
  const { userId } = req.query;
  if (!userId) {
    return res.status(400).json({ error: 'userId is required' });
  }

  try {
    console.log('Starting Twitter OAuth 2.0 with callback URL:', process.env.TWITTER_CALLBACK_URL);
    
    // Generate OAuth 2.0 authorization URL with offline.access scope for refresh token
    const { url, codeVerifier, state } = twitterClient.generateOAuth2AuthLink(
      process.env.TWITTER_CALLBACK_URL,
      { scope: ['tweet.read', 'users.read', 'follows.read', 'offline.access'] }
    );

    // Store code verifier and state in Redis
    await storeOAuthData(state, {
      codeVerifier,
      userId
    });

    console.log('Generated Twitter OAuth 2.0 URL:', url);
    res.json({ url });
  } catch (error) {
    console.error('Error in Twitter login:', error);
    res.status(500).json({ 
      error: 'Failed to initiate Twitter login',
      details: error.message 
    });
  }
});

// Step 2: Handle Twitter's OAuth 2.0 callback
router.get('/callback', async (req, res) => {
  const { code, state } = req.query;
  console.log('Received Twitter OAuth 2.0 callback with state:', state);

  try {
    // Get stored code verifier and userId from Redis
    const storedData = await getOAuthData(state);
    
    if (!storedData) {
      console.error('No stored state found for:', state);
      return res.send(`
        <script>
          window.opener.postMessage({ 
            type: 'TWITTER_AUTH_SUCCESS', 
            success: false, 
            error: 'Authentication session expired. Please try connecting again.'
          }, '*');
          window.close();
        </script>
      `);
    }

    const { codeVerifier, userId } = storedData;
    console.log('Found stored data for user:', userId);

    // Exchange code for access token with refresh token
    const { accessToken, refreshToken, expiresIn } = await twitterClient.loginWithOAuth2({
      code,
      codeVerifier,
      redirectUri: process.env.TWITTER_CALLBACK_URL
    });

    // Create a new client with the access token
    const userClient = new TwitterApi(accessToken);

    // Get user's Twitter info
    const { data: twitterUser } = await userClient.v2.me({
      'user.fields': ['username', 'name', 'profile_image_url', 'id']
    });

    const twitterUsername = twitterUser.username;
    const twitterId = twitterUser.id;
    console.log('Got Twitter username:', twitterUsername, 'and ID:', twitterId);

    // Check if this Twitter username is already connected to another account
    const existingUser = await User.findOne({
      where: {
        twitterUsername: twitterUsername,
        id: { [Op.ne]: userId } // Not the current user
      }
    });

    if (existingUser) {
      console.log('Twitter username already connected to another user:', existingUser.id);
      return res.send(`
        <script>
          window.opener.postMessage({ 
            type: 'TWITTER_AUTH_SUCCESS', 
            success: false,
            error: 'This Twitter account is already connected to another user'
          }, '*');
          window.close();
        </script>
      `);
    }

    try {
      let task;
      let user;
      
      try {
        // First transaction: Update user and task
        const transaction1 = await sequelize.transaction();
        try {
          const [foundTask, created] = await Task.findOrCreate({
            where: {
              userId: userId,
              taskId: 'twitter_connect'
            },
            defaults: {
              userId: userId,
              taskId: 'twitter_connect',
              type: 'social',
              xpReward: 250,
              completed: false,
              platform: 'twitter'
            },
            transaction: transaction1
          });
          
          task = foundTask;

          if (!created && task.completed) {
            await transaction1.commit();
            console.log('Task already completed, returning success');
            return res.send(`
              <script>
                window.opener.postMessage({ 
                  type: 'TWITTER_AUTH_SUCCESS', 
                  success: true,
                  username: '${twitterUsername}'
                }, '*');
                window.close();
              </script>
            `);
          }

          console.log('Found task to update:', task);

          if (task.xpReward === null || task.xpReward === undefined) {
            console.error('Invalid task configuration: xpReward is not set', {
              taskId: task.taskId,
              userId: task.userId,
              fullTask: task
            });
            await transaction1.rollback();
            throw new Error('Invalid task configuration');
          }

          // Update user with Twitter username
          user = await User.findByPk(userId, { transaction: transaction1 });
          if (!user) {
            await transaction1.rollback();
            throw new Error('User not found');
          }
          user.twitterUsername = twitterUsername;
          user.twitterId = twitterId;
          await user.save({ transaction: transaction1 });

          // Update task with OAuth 2.0 tokens
          task.completed = true;
          task.username = twitterUsername;
          task.verificationCode = `${accessToken}:${refreshToken}`;
          console.log('Storing Twitter OAuth 2.0 tokens');
          await task.save({ transaction: transaction1 });

          // Award XP
          await user.increment('xp', { by: task.xpReward, transaction: transaction1 });
          
          await transaction1.commit();
          console.log('User and task updated successfully');
        } catch (error) {
          console.error('Error in first transaction:', error);
          try {
            await transaction1.rollback();
          } catch (rollbackError) {
            console.error('Error rolling back first transaction:', rollbackError);
          }
          throw error;
        }
        
        // Update positions (outside transaction to avoid long-running transaction)
        await calculatePosition(userId);
        
        // Second transaction: Handle referral
        try {
          // Check if this user was referred and verify the referral
          const referral = await Referral.findOne({
            where: { referredId: userId, status: 'unverified' }
          });

          if (referral) {
            console.log(`Found unverified referral for user ${userId}, verifying...`);
            
            // Mark the referral as verified
            referral.status = 'verified';
            await referral.save();
            console.log(`Referral verified successfully for user ${userId}`);

            // If XP hasn't been awarded to the referrer yet, award it now
            if (!referral.xpAwarded) {
              // Get the referrer
              const referrer = await User.findByPk(referral.referrerId);
              if (referrer) {
                // Award 500 XP to the referrer
                console.log(`Awarding 500 XP to referrer ${referrer.id} for verified referral of user ${userId}`);
                await referrer.increment('xp', { by: 500 });
                await calculatePosition(referrer.id);
                
                // Mark XP as awarded
                referral.xpAwarded = true;
                await referral.save();
                
                console.log(`Awarded 500 XP to referrer ${referrer.id} for verified referral of user ${userId}`);
              }
            } else {
              console.log(`XP already awarded for referral of user ${userId}`);
            }
          } else {
            console.log(`No unverified referral found for user ${userId}`);
          }
        } catch (referralError) {
          console.error('Error handling referral:', referralError);
          // Continue execution even if referral processing fails
        }
        
        console.log('Task updated and XP awarded successfully');

        // Clean up stored state
        await deleteOAuthData(state);

        // Send success response with script to close window
        return res.send(`
          <script>
            window.opener.postMessage({ 
              type: 'TWITTER_AUTH_SUCCESS', 
              success: true,
              username: '${twitterUsername}'
            }, '*');
            window.close();
          </script>
        `);
      } catch (error) {
        console.error('Error processing Twitter connection:', error);
        return res.send(`
          <script>
            window.opener.postMessage({ 
              type: 'TWITTER_AUTH_SUCCESS', 
              success: false, 
              error: '${error.message || 'Database error'}'
            }, '*');
            window.close();
          </script>
        `);
      }
    } catch (error) {
      console.error('Error in transaction:', error);
      return res.send(`
        <script>
          window.opener.postMessage({ 
            type: 'TWITTER_AUTH_SUCCESS', 
            success: false, 
            error: '${error.message || 'Unknown error'}'
          }, '*');
          window.close();
        </script>
      `);
    }
  } catch (error) {
    console.error('Error in Twitter callback:', error);
    return res.send(`
      <script>
        window.opener.postMessage({ type: 'TWITTER_AUTH_SUCCESS', success: false }, '*');
        window.close();
      </script>
    `);
  }
});

// Test endpoint to reset Twitter task (only for development)
router.post('/reset-task', authenticateToken, isAdmin, async (req, res) => {
  const { userId } = req.body;
  
  if (!userId) {
    return res.status(400).json({ error: 'userId is required' });
  }

  try {
    const task = await Task.findOne({
      where: {
        user_id: userId,
        task_id: 'twitter_connect'
      }
    });

    if (task) {
      task.completed = false;
      task.username = null;
      task.twitterVerificationCode = null;
      await task.save();
      
      // Clear Twitter username and ID from user table
      const user = await User.findByPk(userId);
      if (user) {
        user.twitterUsername = null;
        user.twitterId = null;
        await user.save();
      }
      
      return res.json({ 
        success: true,
        message: 'Twitter task reset successfully'
      });
    } else {
      return res.status(404).json({ 
        error: 'Twitter task not found for user'
      });
    }
  } catch (error) {
    console.error('Error resetting Twitter task:', error);
    return res.status(500).json({ 
      error: 'Failed to reset Twitter task',
      details: error.message
    });
  }
});

// Reset Twitter connection for a user
router.post('/reset', authenticateToken, isAdmin, async (req, res) => {
  try {
    const { userId } = req.body;
    
    if (!userId) {
      return res.status(400).json({ error: 'User ID is required' });
    }

    // Start a transaction
    const transaction = await sequelize.transaction();

    try {
      // Clear Twitter username from user
      await User.update(
        { twitterUsername: null, twitterId: null },
        { where: { id: userId }, transaction }
      );

      // Reset Twitter connect task
      await Task.update(
        { 
          completed: false,
          verificationCode: null,
          twitterVerificationCode: null
        },
        { 
          where: { 
            userId,
            taskId: 'twitter_connect'
          },
          transaction 
        }
      );

      // Commit the transaction
      await transaction.commit();

      res.json({ success: true, message: 'Twitter data reset successfully' });
    } catch (error) {
      // Rollback the transaction if there's an error
      await transaction.rollback();
      throw error;
    }
  } catch (error) {
    console.error('Error resetting Twitter data:', error);
    res.status(500).json({ error: 'Failed to reset Twitter data' });
  }
});

module.exports = router;
