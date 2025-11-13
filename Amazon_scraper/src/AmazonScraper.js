/**
 * AmazonScraper.js
 *
 * Main Amazon Scraper class with worker pool implementation.
 * Orchestrates scraping, extraction, and file management.
 */

const WorkerPool = require('./lib/WorkerPool');
const WebUnlocker = require('./lib/WebUnlocker');
const AmazonExtractor = require('./lib/AmazonExtractor');
const FileManager = require('./lib/FileManager');
const defaultConfig = require('./config/default');

class AmazonScraper {
  /**
   * Create an AmazonScraper instance
   * @param {Object} options - Configuration options (overrides defaults)
   */
  constructor(options = {}) {
    this.config = { ...defaultConfig, ...options };

    // Validate required configuration
    if (!this.config.apiToken) {
      throw new Error('BRIGHT_DATA_API_TOKEN is required in .env file');
    }

    // Initialize components
    this.webUnlocker = new WebUnlocker({
      apiToken: this.config.apiToken,
      zone: this.config.zone
    });

    this.fileManager = new FileManager(this.config.outputDir);
  }

  /**
   * Main scrape function
   * @returns {Promise<Object>} Scraping summary
   */
  async scrape() {
    console.log(`Amazon Scraper - "${this.config.searchKeyword}" on ${this.config.amazonDomain}`);
    console.log(`Worker Pool: ${this.config.maxConcurrent} workers, ${this.config.workerTimeout}ms timeout, ${this.config.maxRetries} retries\n`);

    await this.fileManager.initialize();

    // Phase 1: Scrape search pages
    const products = await this.scrapeSearchPages();

    if (products.length === 0) {
      console.log('⚠ No products found. Check search_pages/ folder.');
      return { totalProducts: 0, successful: 0, failed: 0, results: [] };
    }

    // Phase 2: Scrape product pages
    const results = await this.scrapeProductPages(products);

    // Generate and save summary
    const summary = this.generateSummary(products, results);
    await this.fileManager.saveSummary(summary);

    console.log(`\n✅ Complete: ${summary.successful} successful, ${summary.failed} failed`);
    console.log(`Output: ${this.config.outputDir}/`);

    return summary;
  }

  /**
   * Scrape search pages using worker pool
   * @returns {Promise<Array>} Array of products with metadata
   */
  async scrapeSearchPages() {
    console.log(`Phase 1: Scraping ${this.config.maxPages} search page(s)...`);

    const pageResults = [];
    let completedPages = 0;

    const pool = new WorkerPool(
      this.config.maxConcurrent,
      async (taskData) => this.fetchSearchPage(taskData),
      { timeout: this.config.workerTimeout, maxRetries: this.config.maxRetries }
    );

    await pool.start();

    // Add all search page tasks
    for (let page = 1; page <= this.config.maxPages; page++) {
      pool.addTask(
        { page },
        {
          onSuccess: (taskResult) => {
            completedPages++;
            pageResults.push(taskResult);

            if (taskResult.result.success) {
              console.log(`[${completedPages}/${this.config.maxPages}] ✓ Page ${taskResult.page}: Found ${taskResult.result.products.length} products`);
            } else {
              console.error(`[${completedPages}/${this.config.maxPages}] ✗ Page ${taskResult.page}: ${taskResult.result.error}`);
            }
          },
          onFailure: (error, attempts) => {
            completedPages++;
            console.error(`[${completedPages}/${this.config.maxPages}] ✗ Page ${page}: Failed after ${attempts} attempts - ${error.message}`);
          },
          onRetry: (error, attempt) => {
            console.log(`⟳ Page ${page}: Retry ${attempt}/${this.config.maxRetries} - ${error.message}`);
          }
        }
      );
    }

    await pool.waitForCompletion();
    await pool.stop();

    console.log(`\nCompleted: ${pageResults.length}/${this.config.maxPages} pages`);

    // Process results
    return this.processSearchResults(pageResults);
  }

  /**
   * Fetch and process a single search page
   * @param {Object} taskData - Task data containing page number
   * @returns {Promise<Object>} Page result with products
   */
  async fetchSearchPage(taskData) {
    const { page } = taskData;
    const searchUrl = `https://www.${this.config.amazonDomain}/s?k=${encodeURIComponent(this.config.searchKeyword)}&page=${page}`;

    try {
      const html = await this.webUnlocker.fetch(searchUrl);
      await this.fileManager.saveSearchPage(page, html);

      const products = AmazonExtractor.extractProductUrls(html, this.config.amazonDomain);

      // Add search metadata
      products.forEach(product => {
        product.searchTerm = this.config.searchKeyword;
        product.searchPage = page;
      });

      return { page, result: { success: true, products } };
    } catch (error) {
      await this.fileManager.saveSearchPageError(page, error);
      return { page, result: { success: false, error: error.message, products: [] } };
    }
  }

  /**
   * Process search results and assign ranks
   * @param {Array} pageResults - Array of page results
   * @returns {Array} Processed products with ranks
   */
  processSearchResults(pageResults) {
    // Sort by page number
    pageResults.sort((a, b) => a.page - b.page);

    let cumulativeRank = 0;
    const allProducts = [];

    pageResults.forEach(({ result }) => {
      if (result.success) {
        result.products.forEach((product, index) => {
          product.searchRank = cumulativeRank + index + 1;
        });
        cumulativeRank += result.products.length;
        allProducts.push(...result.products);
      }
    });

    // Remove duplicates (keep first occurrence)
    const uniqueProducts = Array.from(
      new Map(allProducts.map(p => [p.asin, p])).values()
    );

    console.log(`\nTotal unique products found: ${uniqueProducts.length}`);

    // Save product list
    this.fileManager.saveProductList(uniqueProducts);

    return uniqueProducts;
  }

  /**
   * Scrape product pages using worker pool
   * @param {Array} products - Array of products to scrape
   * @returns {Promise<Array>} Array of scraping results
   */
  async scrapeProductPages(products) {
    console.log(`\nPhase 2: Scraping ${products.length} product page(s)...`);

    const results = [];
    const allProductData = [];
    let completedProducts = 0;

    const pool = new WorkerPool(
      this.config.maxConcurrent,
      async (taskData) => this.fetchProductPage(taskData),
      { timeout: this.config.workerTimeout, maxRetries: this.config.maxRetries }
    );

    await pool.start();

    // Add all product page tasks
    products.forEach((product, index) => {
      pool.addTask(
        { product, index: index + 1, total: products.length },
        {
          onSuccess: (result) => {
            completedProducts++;
            results.push(result);

            if (result.success) {
              allProductData.push(result.data);
              console.log(`[${completedProducts}/${products.length}] ✓ ${result.asin}`);
            } else {
              console.error(`[${completedProducts}/${products.length}] ✗ ${result.asin}: ${result.error}`);
            }
          },
          onFailure: (error, attempts) => {
            completedProducts++;
            console.error(`[${completedProducts}/${products.length}] ✗ ${product.asin}: Failed after ${attempts} attempts - ${error.message}`);
          },
          onRetry: (error, attempt) => {
            console.log(`⟳ ${product.asin}: Retry ${attempt}/${this.config.maxRetries} - ${error.message}`);
          }
        }
      );
    });

    await pool.waitForCompletion();
    await pool.stop();

    console.log(`\nCompleted: ${completedProducts}/${products.length} products`);

    // Save all product data
    if (allProductData.length > 0) {
      await this.fileManager.saveAllProductsData(allProductData);
    }

    return results;
  }

  /**
   * Fetch and process a single product page
   * @param {Object} taskData - Task data containing product info
   * @returns {Promise<Object>} Product scraping result
   */
  async fetchProductPage(taskData) {
    const { product } = taskData;

    try {
      const html = await this.webUnlocker.fetch(product.url);
      const productData = AmazonExtractor.extractProductData(html, product.asin);

      // Add search metadata
      productData.searchTerm = product.searchTerm;
      productData.searchRank = product.searchRank;
      productData.searchPage = product.searchPage;

      await this.fileManager.saveProductPage(product.asin, html, productData);

      return { success: true, asin: product.asin, data: productData };
    } catch (error) {
      await this.fileManager.saveProductPageError(product.asin, product.url, error);
      return { success: false, asin: product.asin, error: error.message };
    }
  }

  /**
   * Generate scraping summary
   * @param {Array} products - Array of products
   * @param {Array} results - Array of scraping results
   * @returns {Object} Summary object
   */
  generateSummary(products, results) {
    const successful = results.filter(r => r.success).length;
    const failed = results.filter(r => !r.success).length;

    return {
      searchKeyword: this.config.searchKeyword,
      maxPages: this.config.maxPages,
      maxConcurrent: this.config.maxConcurrent,
      amazonDomain: this.config.amazonDomain,
      totalProductsFound: products.length,
      totalProductsScraped: products.length,
      successful,
      failed,
      timestamp: new Date().toISOString(),
      results
    };
  }
}

module.exports = AmazonScraper;
