import { CrawlItem } from './crawlers/dopt';
import { summarizePolicy, policyKey } from './services/groq';
import { upsertPolicy } from './services/db';
import axios from 'axios';
import * as cheerio from 'cheerio';
import pRetry from 'p-retry';
import PQueue from 'p-queue';
import pino from 'pino';

const log = pino({
  level: process.env.LOG_LEVEL || 'info',
  transport: {
    target: 'pino-pretty',
    options: {
      colorize: true
    }
  }
});

interface CrawlerSeed {
  site: string;
  fn: () => Promise<CrawlItem[]>;
}

export interface RunStats {
  inserted: number;
  updated: number;
  skipped: number;
  errors: number;
}

export async function run(): Promise<RunStats> {
  const stats: RunStats = {
    inserted: 0,
    updated: 0,
    skipped: 0,
    errors: 0
  };

  // Import crawlers dynamically
  const { crawlDopt } = await import('./crawlers/dopt');
  const { crawlLabour } = await import('./crawlers/labour');
  const { crawlPib } = await import('./crawlers/pib');

  const seeds: CrawlerSeed[] = [
    { site: 'dopt', fn: crawlDopt },
    { site: 'labour', fn: crawlLabour },
    { site: 'pib', fn: crawlPib },
    // { site: 'mhrd', fn: crawlMhrd },
  ];

  // Rate limiting: 3 requests per second
  const queue = new PQueue({ 
    interval: 1000, 
    intervalCap: 3,
    concurrency: 2
  });

  log.info({ sites: seeds.length }, 'Starting crawl');

  for (const s of seeds) {
    try {
      log.info({ site: s.site }, 'Fetching items from site');
      const items = await s.fn();
      log.info({ site: s.site, count: items.length }, 'Items found');

      for (const it of items) {
        queue.add(() => 
          pRetry(async () => {
            try {
              log.debug({ url: it.href }, 'Processing item');

              // Fetch detail page
              const { data: detailHtml } = await axios.get(it.href, { 
                timeout: 20000,
                headers: {
                  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
                }
              });
              
              const $d = cheerio.load(detailHtml);
              
              // Extract description from various possible selectors
              const descriptionSelectors = [
                'article p',
                '.field--name-body p',
                '.content-body p',
                '.main-content p',
                '.post-content p',
                'p'
              ];
              
              let desc = '';
              for (const selector of descriptionSelectors) {
                const paragraphs = $d(selector).map((_idx: number, p: any) => $d(p).text().trim()).get();
                if (paragraphs.length > 0) {
                  desc = paragraphs.join('\n\n');
                  break;
                }
              }

              // If no description found, try getting all text content
              if (!desc || desc.length < 50) {
                desc = $d('article, .content, .main-content, body').first().text().trim();
              }

              // Combine title, description, and date for processing
              const text = [it.title, desc, it.date].filter(Boolean).join('\n\n');
              
              if (text.length < 50) {
                log.warn({ url: it.href }, 'Content too short, skipping');
                return;
              }

              // Get Groq summaries
              log.debug({ url: it.href }, 'Calling Groq API');
              const [summary, key] = await Promise.all([
                summarizePolicy(text),
                policyKey(text)
              ]);

              // Parse date if available
              let publicationDate: Date | undefined;
              if (it.date) {
                try {
                  publicationDate = new Date(it.date);
                  if (isNaN(publicationDate.getTime())) {
                    publicationDate = undefined;
                  }
                } catch {
                  publicationDate = undefined;
                }
              }

              // Upsert to database
              const res = await upsertPolicy({
                policyTitle: it.title,
                policyDescription: desc || undefined,
                publicationDate,
                department: it.dept,
                sourceUrl: it.href,
                groqSummary: summary,
                policyKey: key
              });

              // Update stats
              if (res.action === 'inserted') {
                stats.inserted++;
                log.info({ site: s.site, action: res.action, url: it.href, title: it.title }, 'Inserted');
              } else if (res.action === 'updated') {
                stats.updated++;
                log.info({ site: s.site, action: res.action, url: it.href, title: it.title }, 'Updated');
              } else {
                stats.skipped++;
                log.info({ site: s.site, action: res.action, url: it.href, title: it.title }, 'Skipped (no changes)');
              }

            } catch (error) {
              log.error({ url: it.href, error: error instanceof Error ? error.message : 'Unknown error' }, 'Failed to process item');
              throw error;
            }
          }, { 
            retries: 2,
            onFailedAttempt: (error: any) => {
              log.warn({ 
                attempt: error.attemptNumber, 
                retriesLeft: error.retriesLeft,
                url: it.href 
              }, 'Retrying after error');
            }
          })
        ).catch(() => { 
          stats.errors++;
          log.error({ url: it.href }, 'Failed after retries');
        });
      }
    } catch (error) {
      log.error({ 
        site: s.site, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      }, 'Failed to crawl site');
      stats.errors++;
    }
  }

  // Wait for all queued items to complete
  await queue.onIdle();
  
  log.info(stats, 'Crawl completed');
  return stats;
}
