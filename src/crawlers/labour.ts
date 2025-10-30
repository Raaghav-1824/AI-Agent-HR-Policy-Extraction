import axios from 'axios';
import * as cheerio from 'cheerio';

export interface CrawlItem {
  title: string;
  href: string;
  date?: string;
  dept?: string;
}

export async function crawlLabour(listUrl = 'https://labour.gov.in'): Promise<CrawlItem[]> {
  try {
    const { data: html } = await axios.get(listUrl, { 
      timeout: 20000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });
    
    const $ = cheerio.load(html);
    const items: CrawlItem[] = [];

    // Look for policy-related links and content
    $('article, .views-row, li, .card, .news-item, .content-item, .notification-item').each((_index: number, el: any) => {
      const $el = $(el);
      const a = $el.find('a[href]').first();
      
      if (!a.length) return;
      
      const title = a.text().trim() || $el.find('h1, h2, h3, h4, .title').first().text().trim();
      if (!title) return;
      
      let href = a.attr('href') || '';
      if (!href) return;
      
      try {
        href = new URL(href, listUrl).toString();
      } catch {
        return;
      }
      
      const dateText = $el.find('time, .date, .published-date, [datetime], .post-date').first();
      const date = dateText.attr('datetime') || dateText.text().trim() || undefined;
      
      items.push({ 
        title, 
        href, 
        date, 
        dept: 'Ministry of Labour and Employment' 
      });
    });

    // Alternative: search for specific policy-related sections
    if (items.length === 0) {
      $('a[href*="policy"], a[href*="circular"], a[href*="notification"], a[href*="order"], a[href*="act"]').each((_index: number, el: any) => {
        const $a = $(el);
        const title = $a.text().trim();
        if (title.length < 10) return;
        
        let href = $a.attr('href');
        if (!href) return;
        
        try {
          href = new URL(href, listUrl).toString();
          items.push({ title, href, dept: 'Ministry of Labour and Employment' });
        } catch {
          // Skip invalid URLs
        }
      });
    }

    return items.slice(0, 20);
  } catch (error) {
    // Error will be handled by caller
    return [];
  }
}
