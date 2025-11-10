'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    await queryInterface.bulkInsert('twitter_accounts', [
      {
        username: 'Willie_Bullish',
        twitter_id: '887223155156189186',
        display_name: 'Follow Willie Bullish on Twitter',
        description: 'Follow our founder to stay updated on the latest news and developments.',
        xp_reward: 50,
        active: true,
        created_at: new Date()
      },
      {
        username: 'SuiJackBet',
        twitter_id: '1696595902113210368',
        display_name: 'Follow SuiJack on Twitter',
        description: 'Follow our official Twitter account for announcements, giveaways, and more!',
        xp_reward: 50,
        active: true,
        created_at: new Date()
      }
    ]);
  },

  async down (queryInterface, Sequelize) {
    await queryInterface.bulkDelete('twitter_accounts', null, {});
  }
};
