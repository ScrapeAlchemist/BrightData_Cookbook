/**
 * AmazonExtractor.js
 *
 * HTML extraction logic for Amazon product pages.
 * Handles extraction of product URLs, titles, prices, ratings, and more.
 */

const cheerio = require('cheerio');

class AmazonExtractor {
  /**
   * Extract product URLs and ASINs from search results HTML
   *
   * NOTE: Amazon frequently changes their HTML structure. If products aren't found:
   * - Check saved search_pages/*.html files
   * - Update selectors: [data-asin], h2 a span, .a-size-medium
   *
   * @param {string} html - Search results HTML
   * @param {string} domain - Amazon domain (e.g., 'amazon.com')
   * @returns {Array} Array of product objects with ASIN, URL, and title
   */
  static extractProductUrls(html, domain) {
    const $ = cheerio.load(html);
    const products = [];
    const asins = new Set();

    $('[data-asin]').each((_, element) => {
      const asin = $(element).attr('data-asin');

      if (asin && asin.length === 10 && !asins.has(asin)) {
        asins.add(asin);

        let title = $(element).find('h2 a span').first().text().trim();
        if (!title) {
          title = $(element).find('.a-size-medium').first().text().trim();
        }

        products.push({
          asin,
          url: `https://www.${domain}/dp/${asin}/`,
          title: title || 'Unknown'
        });
      }
    });

    return products;
  }

  /**
   * Extract product data from product page HTML
   *
   * IMPORTANT: Selectors may need updates as Amazon changes their structure.
   * Check saved HTML files and update selectors accordingly:
   * - Title: #productTitle, h1.a-size-large
   * - Price: .a-price .a-offscreen, #priceblock_ourprice
   * - Rating: span[data-hook="rating-out-of-text"], .a-icon-alt
   * - Images: #altImages img, #imageBlock img
   * - Features: #feature-bullets li span.a-list-item
   *
   * @param {string} html - Product page HTML
   * @param {string} asin - Product ASIN
   * @returns {Object} Extracted product data
   */
  static extractProductData(html, asin) {
    const $ = cheerio.load(html);

    const data = {
      asin,
      title: '',
      price: '',
      originalPrice: '',
      rating: '',
      reviewCount: '',
      availability: '',
      features: [],
      description: '',
      images: [],
      specifications: {},
      productDetails: {}
    };

    try {
      // Title
      data.title = $('#productTitle').text().trim() ||
                   $('h1.a-size-large').first().text().trim();

      // Price - Get the main price (first visible price)
      data.price = $('.a-price .a-offscreen').first().text().trim() ||
                   $('#priceblock_ourprice').first().text().trim() ||
                   $('#priceblock_dealprice').first().text().trim() ||
                   $('.a-price-whole').first().text().trim();

      // Original price (if on sale) - Look for strikethrough price
      const strikePriceElement = $('.a-price.a-text-price .a-offscreen').first();
      data.originalPrice = strikePriceElement.length > 0 ? strikePriceElement.text().trim() : '';

      // Fallback: Check for list price
      if (!data.originalPrice) {
        data.originalPrice = $('#priceblock_saleprice').first().text().trim() ||
                            $('span.a-price[data-a-strike="true"] .a-offscreen').first().text().trim();
      }

      // Rating
      data.rating = $('span[data-hook="rating-out-of-text"]').first().text().trim() ||
                    $('.a-icon-alt').first().text().trim();

      // Review count
      data.reviewCount = $('span[data-hook="total-review-count"]').first().text().trim() ||
                        $('#acrCustomerReviewText').first().text().trim();

      // Availability
      data.availability = $('#availability span').first().text().trim();

      // Features
      $('#feature-bullets li:not(.aok-hidden) span.a-list-item').each((_, el) => {
        const feature = $(el).text().trim();
        if (feature) data.features.push(feature);
      });

      // Description - Join paragraphs with proper spacing
      const descriptionParagraphs = [];
      $('#productDescription p').each((_, el) => {
        const text = $(el).text().trim();
        if (text) descriptionParagraphs.push(text);
      });
      data.description = descriptionParagraphs.length > 0
        ? descriptionParagraphs.join('\n\n')
        : $('#productDescription').text().trim();

      // Images
      $('#altImages img, #imageBlock img').each((_, el) => {
        const src = $(el).attr('src');
        if (src && !src.includes('pixel') && !src.includes('transparent')) {
          const highResSrc = src.replace(/\._.*?_\./, '.');
          if (!data.images.includes(highResSrc)) {
            data.images.push(highResSrc);
          }
        }
      });

      // Product details
      $('#productDetails_detailBullets_sections1 tr').each((_, el) => {
        const label = $(el).find('th').text().trim();
        const value = $(el).find('td').text().trim();
        if (label && value) data.productDetails[label] = value;
      });

      // Technical specifications
      $('#prodDetails table tr, #productDetails_techSpec_section_1 tr').each((_, el) => {
        const label = $(el).find('th').text().trim();
        const value = $(el).find('td').text().trim();
        if (label && value) data.specifications[label] = value;
      });

      // Additional information
      $('#detailBullets_feature_div li').each((_, el) => {
        const text = $(el).text().trim();
        const match = text.match(/^(.*?):\s*(.*)$/);
        if (match) {
          const [, label, value] = match;
          data.productDetails[label.trim()] = value.trim();
        }
      });

    } catch (error) {
      console.error(`Extraction error for ${asin}:`, error.message);
    }

    return data;
  }
}

module.exports = AmazonExtractor;
