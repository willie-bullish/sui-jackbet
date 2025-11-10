require('dotenv').config();
const { TwitterApi } = require('twitter-api-v2');

// Initialize Twitter client
const twitterClient = new TwitterApi({
  appKey: process.env.TWITTER_API_KEY,
  appSecret: process.env.TWITTER_API_SECRET,
  accessToken: process.env.TWITTER_ACCESS_TOKEN,
  accessSecret: process.env.TWITTER_ACCESS_TOKEN_SECRET,
});

// Read-only client for app-only auth (higher rate limits)
const twitterBearer = new TwitterApi(process.env.TWITTER_BEARER_TOKEN);
const readOnlyClient = twitterBearer.readOnly;

async function getTwitterUserId(username) {
  try {
    console.log(`Looking up Twitter user ID for: ${username}`);
    const user = await readOnlyClient.v2.userByUsername(username);
    
    if (user && user.data) {
      console.log(`Found user: ${user.data.name}`);
      console.log(`Twitter ID: ${user.data.id}`);
      console.log(`Username: @${user.data.username}`);
      return user.data.id;
    } else {
      console.error('User not found');
      return null;
    }
  } catch (error) {
    console.error('Error fetching Twitter user:', error);
    return null;
  }
}

// Get the Twitter account ID for SuiJackBet
getTwitterUserId('SuiJackBet')
  .then(id => {
    if (id) {
      console.log('\nAdd this to your .env file:');
      console.log(`TWITTER_ACCOUNT_ID=${id}`);
    }
  })
  .catch(error => console.error('Script error:', error));
