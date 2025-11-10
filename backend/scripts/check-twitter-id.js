const { TwitterApi } = require('twitter-api-v2');
require('dotenv').config();

// Initialize Twitter client with Bearer token
const twitterBearer = new TwitterApi(process.env.TWITTER_BEARER_TOKEN);
const readOnlyClient = twitterBearer.readOnly;

async function checkTwitterId(username) {
  try {
    // Look up user by username
    const user = await readOnlyClient.v2.userByUsername(username);
    
    if (user && user.data) {
      console.log('Twitter User Information:');
      console.log('------------------------');
      console.log(`Username: ${user.data.username}`);
      console.log(`Name: ${user.data.name}`);
      console.log(`ID: ${user.data.id}`);
      console.log('------------------------');
      
      // Check if this matches your TWITTER_ACCOUNT_ID
      if (user.data.id === process.env.TWITTER_ACCOUNT_ID) {
        console.log('✅ This ID matches your TWITTER_ACCOUNT_ID in .env');
      } else {
        console.log('❌ This ID does NOT match your TWITTER_ACCOUNT_ID in .env');
        console.log(`Your .env has: ${process.env.TWITTER_ACCOUNT_ID}`);
      }
    } else {
      console.log('User not found');
    }
  } catch (error) {
    console.error('Error fetching Twitter user:', error);
  }
}

// Get username from command line or use default
const username = process.argv[2] || process.env.TWITTER_CHANNEL_USERNAME;

if (!username) {
  console.log('Please provide a Twitter username as argument or set TWITTER_CHANNEL_USERNAME in .env');
  process.exit(1);
}

console.log(`Looking up Twitter ID for username: ${username}`);
checkTwitterId(username);
