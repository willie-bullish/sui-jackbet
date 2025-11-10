require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { sequelize } = require('../src/models');

async function checkReferrals() {
  try {
    const userId = 4;
    
    // Direct SQL query to check referrals
    const [results] = await sequelize.query(`
      SELECT 
        r.*,
        u.username as referred_username,
        u.twitter_username
      FROM "Referrals" r
      LEFT JOIN "Users" u ON r."referredId" = u.id
      WHERE r."referrerId" = :userId
    `, {
      replacements: { userId }
    });
    
    console.log('Raw referral data:', JSON.stringify(results, null, 2));
    
    // Count stats
    const verified = results.filter(r => r.status === 'verified');
    const unverified = results.filter(r => r.status === 'unverified');
    const xpAwarded = results.filter(r => r.xpAwarded);
    
    console.log('\nStats:');
    console.log('Total referrals:', results.length);
    console.log('Verified referrals:', verified.length);
    console.log('Unverified referrals:', unverified.length);
    console.log('XP awarded:', xpAwarded.length);
    
    await sequelize.close();
  } catch (error) {
    console.error('Error:', error);
  }
}

checkReferrals(); 