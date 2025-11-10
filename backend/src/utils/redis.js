const { createClient } = require('redis');

// Create Redis client using separate connection parameters
const redisClient = createClient({
  socket: {
    host: process.env.REDIS_HOST || 'localhost',
    port: process.env.REDIS_PORT || 6379
  },
  username: process.env.REDIS_USERNAME,
  password: process.env.REDIS_PASSWORD
});

// Handle connection errors
redisClient.on('error', (err) => {
  console.error('Redis error:', err);
});

// Connect to Redis
(async () => {
  await redisClient.connect();
  console.log('Connected to Redis');
})();

// Helper functions to add prefixes to keys to avoid conflicts with other applications
const KEY_PREFIX = 'suibet:';

// Enhanced Redis client with key prefixing
const enhancedRedisClient = {
  // Wrap the original set method with prefixing
  set: async (key, value, options) => {
    return await redisClient.set(KEY_PREFIX + key, value, options);
  },
  
  // Wrap the original get method with prefixing
  get: async (key) => {
    return await redisClient.get(KEY_PREFIX + key);
  },
  
  // Wrap the original del method with prefixing
  del: async (key) => {
    return await redisClient.del(KEY_PREFIX + key);
  },
  
  // Add any other Redis methods you need with prefixing
  
  // Access to the original client if needed
  client: redisClient
};

module.exports = enhancedRedisClient;
