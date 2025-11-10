/**
 * Script to set up a Telegram webhook for the production environment
 * This connects your Telegram bot to your production API
 */

require('dotenv').config();
const fetch = require('node-fetch');

async function setupTelegramWebhook() {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const webhookUrl = process.env.TELEGRAM_CALLBACK_URL || 'https://api.suibetplay.fun/api/telegram/webhook';
  
  if (!botToken) {
    console.error('Error: TELEGRAM_BOT_TOKEN is not defined in .env file');
    process.exit(1);
  }

  try {
    // First, delete any existing webhook
    console.log('Removing any existing webhook...');
    const deleteResponse = await fetch(
      `https://api.telegram.org/bot${botToken}/deleteWebhook`
    );
    const deleteResult = await deleteResponse.json();
    console.log('Delete webhook result:', deleteResult);

    // Then set the new webhook
    console.log(`Setting webhook to: ${webhookUrl}`);
    const setResponse = await fetch(
      `https://api.telegram.org/bot${botToken}/setWebhook`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          url: webhookUrl,
          drop_pending_updates: true, // Optional: drop any pending updates
        }),
      }
    );
    
    const setResult = await setResponse.json();
    console.log('Set webhook result:', setResult);

    if (setResult.ok) {
      console.log('✅ Webhook successfully set up!');
      
      // Get webhook info to verify
      console.log('Getting webhook info to verify setup...');
      const infoResponse = await fetch(
        `https://api.telegram.org/bot${botToken}/getWebhookInfo`
      );
      const infoResult = await infoResponse.json();
      console.log('Webhook info:', infoResult);
    } else {
      console.error('❌ Failed to set webhook:', setResult.description);
    }
  } catch (error) {
    console.error('Error setting up webhook:', error);
  }
}

// Run the setup function
setupTelegramWebhook();
