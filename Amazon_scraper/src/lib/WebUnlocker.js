/**
 * WebUnlocker.js
 *
 * Bright Data Web Unlocker API client.
 * Handles API authentication and requests with automatic IP rotation.
 */

class WebUnlocker {
  /**
   * Create a WebUnlocker client
   * @param {Object} options - Configuration options
   * @param {string} options.apiToken - Bright Data API token
   * @param {string} options.zone - Web Unlocker zone name
   */
  constructor(options) {
    this.apiToken = options.apiToken;
    this.zone = options.zone || 'unlocker';
    this.apiEndpoint = 'https://api.brightdata.com/request';

    if (!this.apiToken) {
      throw new Error('API token is required');
    }
  }

  /**
   * Fetch URL through Bright Data Web Unlocker API
   * @param {string} url - Target URL to fetch
   * @returns {Promise<string>} HTML content
   */
  async fetch(url) {
    const response = await fetch(this.apiEndpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        zone: this.zone,
        url: url,
        format: 'json'
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`HTTP ${response.status}: ${errorText}`);
    }

    const data = await response.json();
    return data.body || data.html || '';
  }

  /**
   * Test API connection
   * @returns {Promise<boolean>} True if connection successful
   */
  async testConnection() {
    try {
      await this.fetch('https://lumtest.com/myip.json');
      return true;
    } catch (error) {
      throw new Error(`Connection test failed: ${error.message}`);
    }
  }
}

module.exports = WebUnlocker;
