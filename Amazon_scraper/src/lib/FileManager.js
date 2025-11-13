/**
 * FileManager.js
 *
 * Handles all file system operations for the scraper.
 * Manages directory creation, file writing, and data organization.
 */

const fs = require('fs').promises;
const path = require('path');

class FileManager {
  /**
   * Create a FileManager instance
   * @param {string} outputDir - Base output directory
   */
  constructor(outputDir) {
    this.outputDir = outputDir;
  }

  /**
   * Initialize output directory structure
   */
  async initialize() {
    await fs.mkdir(this.outputDir, { recursive: true });
    await fs.mkdir(path.join(this.outputDir, 'search_pages'), { recursive: true });
    await fs.mkdir(path.join(this.outputDir, 'products'), { recursive: true });
    await fs.mkdir(path.join(this.outputDir, 'errors'), { recursive: true });
  }

  /**
   * Save search page HTML
   * @param {number} pageNumber - Page number
   * @param {string} html - HTML content
   */
  async saveSearchPage(pageNumber, html) {
    const searchDir = path.join(this.outputDir, 'search_pages');
    const filePath = path.join(searchDir, `search_page_${pageNumber}.html`);
    await fs.writeFile(filePath, html);
  }

  /**
   * Save search page error
   * @param {number} pageNumber - Page number
   * @param {Error} error - Error object
   */
  async saveSearchPageError(pageNumber, error) {
    const errorDir = path.join(this.outputDir, 'errors');
    const filePath = path.join(errorDir, `search_page_${pageNumber}_error.json`);
    const errorData = {
      page: pageNumber,
      error: error.message,
      timestamp: new Date().toISOString()
    };
    await fs.writeFile(filePath, JSON.stringify(errorData, null, 2));
  }

  /**
   * Save product page data
   * @param {string} asin - Product ASIN
   * @param {string} html - HTML content
   * @param {Object} productData - Extracted product data
   */
  async saveProductPage(asin, html, productData) {
    const productDir = path.join(this.outputDir, 'products', asin);
    await fs.mkdir(productDir, { recursive: true });

    // Save HTML
    await fs.writeFile(
      path.join(productDir, `${asin}.html`),
      html
    );

    // Save extracted data
    await fs.writeFile(
      path.join(productDir, `${asin}_data.json`),
      JSON.stringify(productData, null, 2)
    );

    // Save metadata
    const metadata = {
      asin,
      url: `https://www.amazon.com/dp/${asin}/`,
      scrapedAt: new Date().toISOString(),
      htmlSize: html.length
    };
    await fs.writeFile(
      path.join(productDir, `${asin}_metadata.json`),
      JSON.stringify(metadata, null, 2)
    );
  }

  /**
   * Save product page error
   * @param {string} asin - Product ASIN
   * @param {string} url - Product URL
   * @param {Error} error - Error object
   */
  async saveProductPageError(asin, url, error) {
    const errorDir = path.join(this.outputDir, 'errors');
    const filePath = path.join(errorDir, `${asin}_error.json`);
    const errorData = {
      asin,
      url,
      error: error.message,
      timestamp: new Date().toISOString()
    };
    await fs.writeFile(filePath, JSON.stringify(errorData, null, 2));
  }

  /**
   * Save product list
   * @param {Array} products - Array of product objects
   */
  async saveProductList(products) {
    const filePath = path.join(this.outputDir, 'product_list.json');
    await fs.writeFile(filePath, JSON.stringify(products, null, 2));
  }

  /**
   * Save all products data
   * @param {Array} productsData - Array of product data objects
   */
  async saveAllProductsData(productsData) {
    const filePath = path.join(this.outputDir, 'all_products_data.json');
    await fs.writeFile(filePath, JSON.stringify(productsData, null, 2));
  }

  /**
   * Save summary
   * @param {Object} summary - Summary data
   */
  async saveSummary(summary) {
    const filePath = path.join(this.outputDir, 'summary.json');
    await fs.writeFile(filePath, JSON.stringify(summary, null, 2));
  }
}

module.exports = FileManager;
