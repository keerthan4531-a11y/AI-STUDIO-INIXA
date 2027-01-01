export interface ScrapedKeyEntry {
  key: string;
  model: string;
}

const SCRAPE_URL = 'https://raw.githubusercontent.com/alistaitsacle/free-llm-api-keys/main/README.md';
const SCRAPE_INTERVAL = 5 * 60 * 1000; // 5 minutes

let cachedScrapedKeys: ScrapedKeyEntry[] = [];
let lastScrapeTime = 0;

async function scrapeKeys(): Promise<ScrapedKeyEntry[]> {
  try {
    const res = await fetch(SCRAPE_URL, {
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const text = await res.text();
    const entries: ScrapedKeyEntry[] = [];

    // Parse table rows: | `sk-XXX` | model-name | ... |
    const tableRowRegex = /\|\s*`(sk-[a-zA-Z0-9_-]+)`\s*\|\s*([a-zA-Z0-9._\/-]+)\s*\|/g;
    let match;
    while ((match = tableRowRegex.exec(text)) !== null) {
      entries.push({ key: match[1], model: match[2] });
    }
    return entries;
  } catch (e) {
    console.error('Failed to scrape keys:', e);
    return [];
  }
}

export async function getAllScrapedKeys(targetModel?: string): Promise<ScrapedKeyEntry[]> {
  const now = Date.now();
  if (now - lastScrapeTime > SCRAPE_INTERVAL || cachedScrapedKeys.length === 0) {
    const fresh = await scrapeKeys();
    if (fresh.length > 0) {
      cachedScrapedKeys = fresh;
      lastScrapeTime = now;
      console.log(
        `[Scraper] Loaded ${fresh.length} keys for models: ${[...new Set(fresh.map((e) => e.model))].join(', ')}`
      );
    }
  }

  if (cachedScrapedKeys.length === 0) return [];

  if (targetModel) {
    const modelKeys = cachedScrapedKeys.filter((e) => e.model.endsWith(targetModel));
    if (modelKeys.length > 0) {
      return modelKeys;
    }
    // Strictly NO fallback: do NOT return other models' keys if specific model not found
    return [];
  }

  return cachedScrapedKeys;
}
