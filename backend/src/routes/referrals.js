const express = require('express');
const router = express.Router();
const { User, Referral } = require('../models');
const { calculatePosition } = require('../utils');
const authenticateToken = require('../middleware/auth');
const { sequelize } = require('../models');

/**
 * @route   GET /api/referrals/stats/:userId
 * @desc    Get referral statistics for a user
 * @access  Private (requires authentication)
 */
router.get('/stats/:userId', authenticateToken, async (req, res) => {
  try {
    const userId = req.params.userId;
    
    // Get all referrals for this user
    const referrals = await Referral.findAll({
      where: { referrerId: userId },
      include: [{
        model: User,
        as: 'referred',
        attributes: ['id', 'username', 'xp', 'twitterUsername', 'createdAt'],
        required: false
      }]
    });

    // For debugging
    console.log(`Found ${referrals.length} referrals for user ${userId}`);
    
    // Return empty stats if no referrals
    if (referrals.length === 0) {
      return res.json({
        totalReferrals: 0,
        verifiedReferrals: 0,
        unverifiedReferrals: 0,
        totalXpEarned: 0,
        pendingXp: 0,
        recentReferrals: []
      });
    }
    
    // Count verified and unverified referrals
    const verifiedReferrals = referrals.filter(r => r.status === 'verified');
    const unverifiedReferrals = referrals.filter(r => r.status === 'unverified');
    
    console.log(`User ${userId} has ${verifiedReferrals.length} verified referrals and ${unverifiedReferrals.length} unverified referrals`);

    const stats = {
      totalReferrals: referrals.length,
      verifiedReferrals: verifiedReferrals.length,
      unverifiedReferrals: unverifiedReferrals.length,
      totalXpEarned: verifiedReferrals.filter(r => r.xpAwarded).length * 500,
      pendingXp: unverifiedReferrals.length * 500,
      recentReferrals: referrals.slice(0, 5).map(r => ({
        id: r.id,
        username: r.referred ? r.referred.username : 'Unknown User',
        status: r.status,
        xpAwarded: r.xpAwarded,
        createdAt: r.createdAt
      })),
      verifiedReferralsList: verifiedReferrals.map(r => ({
        id: r.id,
        username: r.referred ? r.referred.username : 'Unknown User',
        xpAwarded: r.xpAwarded,
        createdAt: r.createdAt
      })),
      unverifiedReferralsList: unverifiedReferrals.map(r => ({
        id: r.id,
        username: r.referred ? r.referred.username : 'Unknown User',
        createdAt: r.createdAt
      }))
    };

    res.json(stats);
  } catch (error) {
    console.error('Error fetching referral stats:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * @route   GET /api/referrals/verify/:code
 * @desc    Verify if a referral code is valid
 * @access  Public
 */
router.get('/verify/:code', async (req, res) => {
  try {
    const referrer = await User.findOne({
      where: { referralCode: req.params.code }
    });

    res.json({
      valid: !!referrer,
      referrerId: referrer?.id
    });
  } catch (error) {
    console.error('Error verifying referral code:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * @route   POST /api/referrals/claim/:referralId
 * @desc    Claim referral rewards (mark as XP awarded)
 * @access  Private (requires authentication)
 */
router.post('/claim/:referralId', authenticateToken, async (req, res) => {
  const transaction = await sequelize.transaction();
  
  try {
    const referral = await Referral.findByPk(req.params.referralId, { transaction });
    
    if (!referral) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Referral not found' });
    }
    
    if (referral.xpAwarded) {
      await transaction.rollback();
      return res.status(400).json({ error: 'Referral rewards already claimed' });
    }
    
    // Referral must be verified before claiming rewards
    if (referral.status !== 'verified') {
      await transaction.rollback();
      return res.status(400).json({ 
        error: 'Referral must be verified before claiming rewards',
        message: 'The referred user must connect their Twitter account to verify this referral'
      });
    }

    // Get the referrer
    const referrer = await User.findByPk(referral.referrerId, { transaction });
    if (!referrer) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Referrer not found' });
    }

    // Mark as claimed without awarding XP (since it was already awarded during Twitter connection)
    await referral.update({ xpAwarded: true }, { transaction });

    await transaction.commit();
    res.json({ success: true, message: 'Referral rewards claimed successfully' });
  } catch (error) {
    await transaction.rollback();
    console.error('Error claiming referral rewards:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * @route   POST /api/referrals/create
 * @desc    Manually create a referral record (admin only)
 * @access  Private (requires admin authentication)
 */
router.post('/create', authenticateToken, async (req, res) => {
  const { referrerId, referredId } = req.body;
  
  if (!referrerId || !referredId) {
    return res.status(400).json({ error: 'Both referrerId and referredId are required' });
  }
  
  const transaction = await sequelize.transaction();
  
  try {
    // Check if users exist
    const referrer = await User.findByPk(referrerId, { transaction });
    const referred = await User.findByPk(referredId, { transaction });
    
    if (!referrer) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Referrer not found' });
    }
    
    if (!referred) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Referred user not found' });
    }
    
    // Check if referral already exists
    const existingReferral = await Referral.findOne({
      where: { referredId },
      transaction
    });
    
    if (existingReferral) {
      await transaction.rollback();
      return res.status(400).json({ 
        error: 'Referral already exists for this user',
        existingReferral
      });
    }
    
    // Create the referral
    const referral = await Referral.create({
      referrerId,
      referredId,
      referralCode: referrer.referralCode,
      status: 'unverified',
      xpAwarded: false
    }, { transaction });
    
    await transaction.commit();
    
    res.json({ 
      success: true, 
      message: 'Referral created successfully',
      referral
    });
  } catch (error) {
    await transaction.rollback();
    console.error('Error creating referral:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * @route   PUT /api/referrals/:id/verify
 * @desc    Manually verify a referral (admin only)
 * @access  Private (requires admin authentication)
 */
router.put('/:id/verify', authenticateToken, async (req, res) => {
  const referralId = req.params.id;
  const transaction = await sequelize.transaction();
  
  try {
    const referral = await Referral.findByPk(referralId, { transaction });
    
    if (!referral) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Referral not found' });
    }
    
    if (referral.status === 'verified') {
      await transaction.rollback();
      return res.status(400).json({ error: 'Referral is already verified' });
    }
    
    // Update the referral
    await referral.update({ status: 'verified' }, { transaction });
    
    await transaction.commit();
    
    res.json({ 
      success: true, 
      message: 'Referral verified successfully',
      referral
    });
  } catch (error) {
    await transaction.rollback();
    console.error('Error verifying referral:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * @route   GET /api/referrals/all
 * @desc    Get all referrals (admin only)
 * @access  Private (requires admin authentication)
 */
router.get('/all', authenticateToken, async (req, res) => {
  try {
    // Check if user is admin
    if (!req.user.isAdmin) {
      return res.status(403).json({ error: 'Admin access required' });
    }
    
    const referrals = await Referral.findAll({
      include: [
        {
          model: User,
          as: 'referrer',
          attributes: ['id', 'username', 'walletAddress']
        },
        {
          model: User,
          as: 'referred',
          attributes: ['id', 'username', 'walletAddress', 'twitterUsername']
        }
      ]
    });
    
    // Group by verification status
    const verified = referrals.filter(r => r.status === 'verified');
    const unverified = referrals.filter(r => r.status === 'unverified');
    const xpAwarded = referrals.filter(r => r.xpAwarded);
    
    res.json({
      total: referrals.length,
      verified: verified.length,
      unverified: unverified.length,
      xpAwarded: xpAwarded.length,
      referrals
    });
  } catch (error) {
    console.error('Error fetching all referrals:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
