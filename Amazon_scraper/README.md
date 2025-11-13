# Amazon Scraper with Bright Data Web Unlocker

A production-ready Amazon product scraper using Bright Data's Web Unlocker API with **concurrent scraping** for maximum performance.

## ✨ Features

- ⚡ **Concurrent scraping** with configurable concurrency (default: 100 requests)
- 🔓 **Web Unlocker API** bypasses anti-bot protection automatically
- 🎯 **Two-phase scraping**: Search results → Product details
- 📦 **Structured data extraction** (title, price, ratings, images, specs, reviews)
- 💾 **Organized output** with ASIN-based folders
- 🛡️ **Robust error handling** with detailed logging
- 📊 **Search metadata** (searchTerm, searchRank, searchPage)
- 🌍 **Multi-region support** (amazon.com, amazon.co.uk, amazon.in, etc.)
- 📦 **Easy integration** - Export `scrapeAmazon()` for use in other projects

## 📋 Prerequisites

- Node.js 18 or higher
- Bright Data account with Web Unlocker zone
- Active Bright Data API token

## 🚀 Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Credentials

Copy `.env.example` to `.env` and add your Bright Data credentials:

```bash
cp .env.example .env
```

Edit `.env`:
```env
BRIGHT_DATA_API_TOKEN=your_api_token_here
WEB_UNLOCKER_ZONE=unlocker
```

**Get credentials from:**
- API Token: [Bright Data Settings](https://brightdata.com/cp/setting/users)
- Zone: [Bright Data Zones](https://brightdata.com/cp/zones)

### 3. Configure Your Search

Edit `src/amazon_scraper.js`:

```javascript
const CONFIG = {
  searchKeyword: 'wireless headphones',  // What to search for
  maxPages: 10,                          // Number of search pages
  amazonDomain: 'amazon.in',             // Amazon marketplace
  maxConcurrent: 100,                    // Max concurrent requests
  delayBetweenBatches: 1000,            // Delay between batches (ms)
};
```

### 4. Run the Scraper

```bash
npm start
# or
npm run scrape
```

## 📂 Output Structure

```
amazon_products/
├── search_pages/              # Search result HTML pages
│   ├── search_page_1.html
│   ├── search_page_2.html
│   └── ...
├── products/
│   ├── B0CS5XW6TN/           # Folder per product (named by ASIN)
│   │   ├── B0CS5XW6TN.html              # Raw HTML
│   │   ├── B0CS5XW6TN_data.json         # ⭐ Extracted data
│   │   └── B0CS5XW6TN_metadata.json     # Scrape metadata
│   └── B09XYZ1234/
├── all_products_data.json     # ⭐ All products in one JSON file
├── product_list.json          # All discovered products with ranks
├── summary.json               # Scraping statistics
└── errors/                    # Error logs (if any)
```

## 📊 Extracted Data Fields

```json
{
  "asin": "B0CS5XW6TN",
  "title": "Product Name",
  "price": "₹899.00",
  "originalPrice": "₹1,299.00",
  "rating": "4.2 out of 5 stars",
  "reviewCount": "1,234 ratings",
  "availability": "In stock",
  "features": ["Feature 1", "Feature 2", "..."],
  "description": "Product description...",
  "images": ["https://m.media-amazon.com/images/..."],
  "specifications": {
    "Brand": "...",
    "Model": "..."
  },
  "productDetails": {
    "ASIN": "...",
    "Manufacturer": "..."
  },
  "searchTerm": "wireless headphones",
  "searchRank": 1,
  "searchPage": 1
}
```

## 🔧 Configuration Options

### Amazon Marketplaces

Change `amazonDomain` to scrape different regions:

```javascript
amazonDomain: 'amazon.com',      // United States
amazonDomain: 'amazon.co.uk',    // United Kingdom
amazonDomain: 'amazon.de',       // Germany
amazonDomain: 'amazon.fr',       // France
amazonDomain: 'amazon.co.jp',    // Japan
amazonDomain: 'amazon.in',       // India
```

### Concurrency Control

```javascript
maxConcurrent: 100,              // Max concurrent requests (pages + products)
delayBetweenBatches: 1000,      // Delay between batches in ms
```

**Performance guidelines:**
- `maxConcurrent: 10` - Conservative (safer, slower)
- `maxConcurrent: 50` - Balanced (recommended for testing)
- `maxConcurrent: 100` - Aggressive (fast, may hit rate limits)
- `maxConcurrent: 200+` - Very aggressive (use with caution)

### Search Parameters

```javascript
searchKeyword: 'wireless headphones',  // Search term
maxPages: 10,                          // Pages to scrape (no product limit!)
```

**Note:** Products are limited by `maxPages`, not by count. With concurrent scraping, all pages are processed in batches.

## ⚡ How Concurrent Scraping Works

### Phase 1: Search Pages (Concurrent)
```
Pages 1-10 → Process in batches of maxConcurrent
│
├─ Batch 1: Pages 1-10 (all at once with maxConcurrent=100)
│
└─ Results sorted by page number
   └─ Cumulative ranking assigned (1, 2, 3... across all pages)
```

### Phase 2: Product Pages (Concurrent)
```
Products 1-N → Process in batches of maxConcurrent
│
├─ Batch 1: Products 1-100
├─ Batch 2: Products 101-200
├─ Batch 3: Products 201-N
│
└─ Each batch processes concurrently with Promise.all()
```

**Benefits:**
- ✅ 10-100x faster than sequential scraping
- ✅ Shared concurrency limit across all operations
- ✅ Automatic batching for large datasets
- ✅ Real-time progress logging

## 🔓 Web Unlocker API

This scraper uses Bright Data's **Web Unlocker API** instead of proxies:

```javascript
async function fetchWithUnlocker(url) {
  const response = await fetch('https://api.brightdata.com/request', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${CONFIG.apiToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      zone: CONFIG.zone,
      url: url,
      format: 'json'
    })
  });

  const data = await response.json();
  return data.body; // HTML content
}
```

**Benefits:**
- ✅ Automatic IP rotation
- ✅ Handles CAPTCHAs and anti-bot
- ✅ No proxy configuration needed
- ✅ Simple API-based approach

## 💡 Use Cases

### Price Monitoring
Track prices over time:
```javascript
searchKeyword: 'iPhone 15 Pro',
maxPages: 1,
```

### Market Research
Analyze product categories:
```javascript
searchKeyword: 'wireless earbuds',
maxPages: 5,
maxConcurrent: 100,  // Fast data collection
```

### Competitor Analysis
Monitor competitor products:
```javascript
searchKeyword: 'brand:competitor-name',
maxPages: 10,
```

### Inventory Tracking
Check stock availability:
```javascript
searchKeyword: 'product-model-number',
maxPages: 3,
```

## 🛠️ Best Practices

1. **Start small**: Test with `maxPages: 1` and `maxConcurrent: 10` first
2. **Monitor success rate**: Check `summary.json` after runs
3. **Adjust concurrency**: Increase if success rate is good, decrease if errors occur
4. **Check errors folder**: Debug issues using error logs
5. **Respect rate limits**: Use `delayBetweenBatches` to avoid overwhelming the API
6. **Organize by ASIN**: Products auto-organized by unique ID

## 📈 Performance Tips

### Success Rate Too Low?
- Decrease `maxConcurrent` (try 50 or 25)
- Increase `delayBetweenBatches` (try 2000-3000ms)
- Reduce `maxPages` to scrape fewer products
- Check `errors/` folder for specific error patterns

### No Products Found?
- Check `search_pages/` folder for HTML
- Verify `amazonDomain` is correct
- Try a more common search keyword
- Open HTML in browser to verify Amazon's structure

### Web Unlocker API Errors?
- Verify `.env` API token is correct
- Check Bright Data dashboard for active zones
- Ensure zone name matches (default: `unlocker`)
- Run `npm test` to test connection

### Want Faster Scraping?
- Increase `maxConcurrent` (try 150-200)
- Reduce or remove `delayBetweenBatches`
- **Warning**: Higher concurrency may trigger rate limits

## 🔍 Testing

Test your Bright Data connection:

```bash
npm test
```

This runs a simple connection test to verify your API credentials.

## 📝 Example Output Summary

```json
{
  "searchKeyword": "wireless headphones",
  "maxPages": 10,
  "maxConcurrent": 100,
  "amazonDomain": "amazon.in",
  "totalProductsFound": 315,
  "totalProductsScraped": 315,
  "successful": 310,
  "failed": 5,
  "timestamp": "2025-11-13T10:30:00.000Z"
}
```

## 🔌 Integration with Other Projects

This scraper is designed for easy integration:

```javascript
// In your project:
const { scrapeAmazon, CONFIG } = require('./src/amazon_scraper.js');

// Use with custom options
async function myScript() {
  const results = await scrapeAmazon({
    searchKeyword: 'laptop',
    maxPages: 5,
    maxConcurrent: 50,
    outputDir: 'my_custom_output',
  });

  console.log(`Scraped ${results.successful} products`);
  return results;
}
```

## 📊 Understanding Search Metadata

Each product includes search context:

- **`searchTerm`**: The keyword used to find this product
- **`searchRank`**: Position in overall search results (1, 2, 3...)
- **`searchPage`**: Which search page contained this product

**Example:**
```json
{
  "asin": "B0CS5XW6TN",
  "title": "Product Name",
  "searchTerm": "wireless headphones",
  "searchRank": 23,
  "searchPage": 2
}
```

This means: Product was ranked #23 overall, found on page 2.

**Note:** Ranks continue across pages automatically. If page 1 has 31 products, page 2 starts at rank 32.

## 🤝 Contributing

Contributions welcome! Please:
1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Open a Pull Request

## ⚖️ Legal & Ethics

- ✅ For personal research and analysis
- ✅ Respects rate limiting (built-in delays)
- ✅ Uses legitimate proxy services (Bright Data)
- ⚠️ Review Amazon's Terms of Service
- ⚠️ Check robots.txt before scraping
- ⚠️ Be respectful with request volume

## 📚 Resources

- [Bright Data Web Unlocker](https://docs.brightdata.com/scraping-automation/web-unlocker/overview)
- [Bright Data API Docs](https://docs.brightdata.com/api-reference)
- [Bright Data Pricing](https://brightdata.com/pricing)
- [Sign up for Bright Data](https://brightdata.com/)

## 🐛 Troubleshooting

### High Failure Rate
**Solution**: Decrease `maxConcurrent` or increase `delayBetweenBatches`

### Amazon Changed HTML Structure
**Solution**: Update selectors in `extractProductData()` function (lines 114-208)

### Rate Limited / 429 Errors
**Solution**: Decrease `maxConcurrent` and increase `delayBetweenBatches`

### Proxy Authentication Error (407)
**Solution**: Check `.env` API token and zone name

### No Data Extracted
**Solution**:
1. Check saved HTML files in `products/[ASIN]/` folder
2. Amazon may have changed their HTML structure
3. Update selectors in extraction functions
4. See comments in code for common selector alternatives

### Concurrent Requests Not Working
**Solution**:
1. Check that Node.js supports `fetch()` (v18+)
2. Verify network can handle concurrent connections
3. Try reducing `maxConcurrent` to 10-20 first

## 📄 License

MIT License - feel free to use for personal and commercial projects.

## 🙋 Support

- Review `errors/` folder for debugging
- Check `summary.json` for success/failure patterns
- Open HTML files in browser to verify Amazon's structure
- Open an issue for bugs or feature requests

---

**⚡ Built with [Bright Data Web Unlocker](https://brightdata.com/) for reliable, scalable web scraping**

*Remember: Start with lower concurrency, monitor success rates, and scrape responsibly! 🚀*
