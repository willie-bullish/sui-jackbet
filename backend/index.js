const express = require('express');
const cors = require('cors');
const path = require('path');
const cluster = require('cluster');
const os = require('os');

// Get the number of available CPU cores
const numCPUs = os.cpus().length;

// Check if this is the master process
if (cluster.isMaster) {
  console.log(`Master process ${process.pid} is running`);
  console.log(`Setting up ${numCPUs} workers...`);

  // Fork workers for each available CPU core
  for (let i = 0; i < numCPUs; i++) {
    cluster.fork();
  }

  // Log when a worker process exits and fork a new one
  cluster.on('exit', (worker, code, signal) => {
    console.log(`Worker ${worker.process.pid} died with code: ${code} and signal: ${signal}`);
    console.log('Starting a new worker');
    cluster.fork();
  });
} else {
  // Worker processes share the same port
  require('dotenv').config({ path: path.join(__dirname, '.env') });

  // Debug: Log environment variables
  console.log('Loading environment variables:', {
    TWITTER_CLIENT_ID: process.env.TWITTER_CLIENT_ID,
    TWITTER_CALLBACK_URL: process.env.TWITTER_CALLBACK_URL,
    TELEGRAM_BOT_ID: process.env.TELEGRAM_BOT_ID,
    TELEGRAM_BOT_USERNAME: process.env.TELEGRAM_BOT_USERNAME,
    TELEGRAM_CALLBACK_URL: process.env.TELEGRAM_CALLBACK_URL
  });

  const { sequelize } = require('./src/models');
  const userRoutes = require('./src/routes/users');
  const taskRoutes = require('./src/routes/tasks');
  const authRoutes = require('./src/routes/auth');
  const socialRoutes = require('./src/routes/social');
  const referralRoutes = require('./src/routes/referrals');
  const leaderboardRoutes = require('./src/routes/leaderboard');
  const twitterRoutes = require('./src/routes/twitter');
  const twitterFollowRouter = require('./src/routes/twitterfollow');
  const gmailRoutes = require('./src/routes/gmail');
  const discordRoutes = require('./src/routes/discord');
  const discordJoinRouter = require('./src/routes/discordjoin');
  const telegramRoutes = require('./src/routes/telegram');
  const telegramJoinRouter = require('./src/routes/telegramjoin');
  const youtubeRoutes = require('./src/routes/youtube');
  const twitterDynamicRoutes = require('./src/routes/twitterDynamic');
  const twitterAdminRoutes = require('./src/routes/twitterAdmin');
  const twitterLikePostRouter = require('./src/routes/twitterlikepost');
  const adsRoutes = require('./src/routes/ads');

  const app = express();
  const port = process.env.PORT || 5051;

  // Middleware

  app.use(cors({
    origin: ['https://preseason.suijackbet.fun', 'http://localhost:5173'],
    credentials: true
  }));

  app.use(express.json());

  // Logging middleware
  app.use((req, res, next) => {
    console.log(`Worker ${process.pid} - ${new Date().toISOString()} - ${req.method} ${req.url}`);
    next();
  });

  // Routes
  app.use('/api/users', userRoutes);
  app.use('/api/tasks', taskRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/social', socialRoutes);
  app.use('/api/referrals', referralRoutes);
  app.use('/api/leaderboard', leaderboardRoutes);
  app.use('/api/twitter', twitterRoutes);
  app.use('/api/twitterfollow', twitterFollowRouter);
  app.use('/api/discord', discordRoutes);
  app.use('/api/discordjoin', discordJoinRouter);
  app.use('/api/telegram', telegramRoutes);
  app.use('/api/telegramjoin', telegramJoinRouter);
  app.use('/api/youtube', youtubeRoutes);
  app.use('/api/gmail', gmailRoutes);
  app.use('/api/twitter-dynamic', twitterDynamicRoutes);
  app.use('/api/twitter-admin', twitterAdminRoutes);
  app.use('/api/twitterlikepost', twitterLikePostRouter);
  app.use('/api/ads', adsRoutes);

  // Error handling middleware
  app.use((err, req, res, next) => {
    console.error(`Worker ${process.pid} - Error:`, err);
    res.status(500).json({ error: 'Internal server error' });
  });

  // Sync database and start server
  sequelize.sync({ force: false })
    .then(() => {
      console.log(`Worker ${process.pid} - Database synced successfully`);
      app.listen(port, () => {
        console.log(`Worker ${process.pid} - Server is running on port ${port}`);
      });
    })
    .catch(err => {
      console.error(`Worker ${process.pid} - Error syncing database:`, err);
    });

  console.log(`Worker ${process.pid} started`);
}
