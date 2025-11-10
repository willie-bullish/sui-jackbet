// Script to check and set up Telegram webhook
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const fetch = require('node-fetch');

const botToken = process.env.TELEGRAM_BOT_TOKEN;
const webhookUrl = process.env.TELEGRAM_CALLBACK_URL;

if (!botToken) {
  console.error('Error: TELEGRAM_BOT_TOKEN not found in .env file');
  process.exit(1);
}

if (!webhookUrl) {
  console.error('Error: TELEGRAM_CALLBACK_URL not found in .env file');
  process.exit(1);
}

async function getWebhookInfo() {
  try {
    console.log('Checking current webhook status...');
    const response = await fetch(`https://api.telegram.org/bot${botToken}/getWebhookInfo`);
    const result = await response.json();
    
    console.log('Current webhook info:');
    console.log(JSON.stringify(result, null, 2));
    
    return result;
  } catch (error) {
    console.error('Error getting webhook info:', error);
    return null;
  }
}

async function setWebhook() {
  try {
    console.log(`Setting webhook to: ${webhookUrl}`);
    const response = await fetch(`https://api.telegram.org/bot${botToken}/setWebhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        url: webhookUrl
      })
    });
    
    const result = await response.json();
    console.log('Webhook setup result:');
    console.log(JSON.stringify(result, null, 2));
    
    return result;
  } catch (error) {
    console.error('Error setting webhook:', error);
    return null;
  }
}

async function deleteWebhook() {
  try {
    console.log('Deleting current webhook...');
    const response = await fetch(`https://api.telegram.org/bot${botToken}/deleteWebhook`);
    const result = await response.json();
    
    console.log('Webhook deletion result:');
    console.log(JSON.stringify(result, null, 2));
    
    return result;
  } catch (error) {
    console.error('Error deleting webhook:', error);
    return null;
  }
}

async function main() {
  const command = process.argv[2];
  
  if (!command) {
    console.log('Usage: node telegram-webhook.js [get|set|delete]');
    process.exit(1);
  }
  
  switch (command.toLowerCase()) {
    case 'get':
      await getWebhookInfo();
      break;
    case 'set':
      await setWebhook();
      break;
    case 'delete':
      await deleteWebhook();
      break;
    default:
      console.log('Unknown command. Use get, set, or delete');
  }
}

main().catch(console.error);
