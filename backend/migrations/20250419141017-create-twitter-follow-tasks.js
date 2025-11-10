'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('twitter_follow_tasks', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true
      },
      user_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'users',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      twitter_account_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'twitter_accounts',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      completed: {
        type: Sequelize.BOOLEAN,
        defaultValue: false
      },
      verification_started_at: {
        type: Sequelize.DATE,
        allowNull: true
      },
      completed_at: {
        type: Sequelize.DATE,
        allowNull: true
      },
      created_at: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      }
    });

    // Add a unique constraint to prevent duplicate tasks
    await queryInterface.addConstraint('twitter_follow_tasks', {
      fields: ['user_id', 'twitter_account_id'],
      type: 'unique',
      name: 'unique_user_twitter_account'
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('twitter_follow_tasks');
  }
};
