/**
 * default.js
 *
 * Default configuration for Amazon Scraper
 */

require('dotenv').config({ path: require('path').join(__dirname, '..', '..', '.env') });

module.exports = {
  // Scraping parameters
  searchKeyword: 'wireless headphones',
  maxPages: 10,
  amazonDomain: 'amazon.com',
  outputDir: 'amazon_products',

  // Bright Data Web Unlocker API
  apiToken: process.env.BRIGHT_DATA_API_TOKEN,
  zone: process.env.WEB_UNLOCKER_ZONE || 'unlocker',

  // Worker pool settings
  maxConcurrent: 100,
  workerTimeout: 30000, // 30s
  maxRetries: 2,

  // Advanced options
  delayBetweenBatches: 100, // ms delay between batches (currently unused with workers)
};
