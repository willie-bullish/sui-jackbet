const { Task } = require('../models');

async function updateSocialTaskXP() {
  try {
    console.log('Starting to update social task XP rewards...');
    
    // Connection tasks - 250 XP
    // Update Twitter connect task
    const twitterConnectResult = await Task.update(
      { xpReward: 250 },
      { where: { taskId: 'twitter_connect' } }
    );
    
    // Update Discord connect task
    const discordConnectResult = await Task.update(
      { xpReward: 250 },
      { where: { taskId: 'discord_connect' } }
    );
    
    // Update Telegram connect task
    const telegramConnectResult = await Task.update(
      { xpReward: 250 },
      { where: { taskId: 'telegram_connect' } }
    );
    
    // Action tasks - 125 XP (previously 50 XP)
    // Update Twitter follow task
    const twitterFollowResult = await Task.update(
      { xpReward: 125 },
      { where: { taskId: 'twitter_follow' } }
    );
    
    // Update Discord join task
    const discordJoinResult = await Task.update(
      { xpReward: 125 },
      { where: { taskId: 'discord_join' } }
    );
    
    // Update Telegram join task
    const telegramJoinResult = await Task.update(
      { xpReward: 125 },
      { where: { taskId: 'telegram_join' } }
    );
    
    // Update YouTube subscribe task
    const youtubeSubscribeResult = await Task.update(
      { xpReward: 125 },
      { where: { taskId: 'youtube_subscribe' } }
    );
    
    console.log('Connection tasks updated:');
    console.log(`- ${twitterConnectResult[0]} Twitter connect tasks`);
    console.log(`- ${discordConnectResult[0]} Discord connect tasks`);
    console.log(`- ${telegramConnectResult[0]} Telegram connect tasks`);
    
    console.log('\nAction tasks updated:');
    console.log(`- ${twitterFollowResult[0]} Twitter follow tasks`);
    console.log(`- ${discordJoinResult[0]} Discord join tasks`);
    console.log(`- ${telegramJoinResult[0]} Telegram join tasks`);
    console.log(`- ${youtubeSubscribeResult[0]} YouTube subscribe tasks`);
    
    console.log('\nAll social task XP updates completed successfully');
  } catch (error) {
    console.error('Error updating social task XP:', error);
  }
}

// Run the function
updateSocialTaskXP();
