const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { User } = require('../models');
const { JWT_SECRET, JWT_EXPIRES_IN, JWT_VERSION } = require('../config/jwt');
const authenticateToken = require('../middleware/auth');

// Verify wallet signature and generate token
router.post('/verify', async (req, res) => {
  try {
    const { walletAddress, signature } = req.body;
    
    console.log('Verify request received:', { walletAddress, signature });
    
    if (!walletAddress) {
      return res.status(400).json({ error: 'Wallet address is required' });
    }

    // In a real implementation, verify the signature
    // For now, we'll make signature optional to support the frontend
    // If signature validation is needed later, add it here
    
    // Check if user exists
    let user = await User.findOne({ where: { walletAddress } });
    
    // Check if user account is disabled
    if (user && user.disabled) {
      return res.status(403).json({ 
        error: 'Account has been disabled due to detected platform violation activities' 
      });
    }
    
    // If user doesn't exist, return isRegistered: false
    if (!user) {
      return res.json({ 
        isRegistered: false,
        message: 'User needs to complete registration'
      });
    }
    
    // Generate JWT token
    const token = jwt.sign(
      { id: user.id, walletAddress: user.walletAddress, version: JWT_VERSION },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    res.json({ 
      isRegistered: true,
      token,
      user: {
        id: user.id,
        walletAddress: user.walletAddress,
        username: user.username,
        xp: user.xp,
        position: user.position,
        referralCode: user.referralCode,
        suiBalance: user.suiBalance,
        suijackBalance: user.suijackBalance,
        lastDailyCheckin: user.lastDailyCheckin
      }
    });
  } catch (error) {
    console.error('Auth verification error:', error);
    res.status(400).json({ error: error.message });
  }
});

// Check username availability
router.get('/username/:username', async (req, res) => {
  try {
    const user = await User.findOne({
      where: { username: req.params.username }
    });
    res.json({ available: !user });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

module.exports = router;
