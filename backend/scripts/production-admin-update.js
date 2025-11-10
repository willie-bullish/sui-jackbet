// Production-ready script to update admin status
// This script connects directly to the production database
// Usage: node production-admin-update.js <userId> <true|false>

// Import required modules
const { Sequelize, DataTypes } = require('sequelize');

// Get command line arguments
const userId = process.argv[2];
const adminStatus = process.argv[3] === 'true';

if (!userId) {
  console.log('Usage: node production-admin-update.js <userId> <true|false>');
  process.exit(1);
}

// Production database configuration
// These should match your production environment
const config = {
  database: 'suijack',
  username: 'postgres',
  password: 'IamWilliamz',  // Using the password from your .env file
  host: '69.30.204.110',
  port: '6432',
  dialect: 'postgres',
  logging: console.log
};

// Create Sequelize instance
const sequelize = new Sequelize(
  config.database,
  config.username,
  config.password,
  {
    host: config.host,
    port: config.port,
    dialect: config.dialect,
    logging: config.logging
  }
);

// Define User model to match your production schema
const User = sequelize.define('User', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  walletAddress: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
    field: 'wallet_address'
  },
  username: {
    type: DataTypes.STRING,
    allowNull: true
  },
  isAdmin: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    field: 'is_admin'
  },
  disabled: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  }
}, {
  tableName: 'users',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

async function updateAdminStatus() {
  try {
    console.log(`Connecting to production database at ${config.host}:${config.port}...`);
    await sequelize.authenticate();
    console.log('Connection established successfully.');

    console.log(`Updating admin status for user ${userId} to ${adminStatus}`);
    
    // Find the user
    const user = await User.findByPk(userId);
    
    if (!user) {
      console.error(`User with ID ${userId} not found in production database`);
      return false;
    }
    
    // Update both admin status and disabled status
    user.isAdmin = adminStatus;
    
    // If enabling admin, also make sure the account is not disabled
    if (adminStatus) {
      user.disabled = false;
    }
    
    await user.save();
    
    console.log(`Successfully updated user ${userId} (${user.username})`);
    console.log('User details:', {
      id: user.id,
      username: user.username,
      walletAddress: user.walletAddress,
      isAdmin: user.isAdmin,
      disabled: user.disabled
    });
    
    return true;
  } catch (error) {
    console.error('Error updating admin status:', error);
    return false;
  } finally {
    // Close the database connection
    await sequelize.close();
    console.log('Database connection closed.');
  }
}

// Run the update function
updateAdminStatus()
  .then(success => {
    if (success) {
      console.log('Operation completed successfully');
    } else {
      console.log('Operation failed');
    }
    process.exit(0);
  })
  .catch(err => {
    console.error('Unhandled error:', err);
    process.exit(1);
  });
