#!/usr/bin/env node
/**
 * index.js
 *
 * CLI entry point for Amazon Scraper
 */

const AmazonScraper = require('./AmazonScraper');

// Run scraper if executed directly
if (require.main === module) {
  const scraper = new AmazonScraper();

  scraper.scrape()
    .then(summary => {
      process.exit(0);
    })
    .catch(error => {
      console.error('\n❌ Fatal error:', error.message);
      process.exit(1);
    });
}

// Export for use as a module
module.exports = AmazonScraper;
