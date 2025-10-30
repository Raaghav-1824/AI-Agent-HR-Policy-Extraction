import axios from 'axios';
import * as cheerio from 'cheerio';

export interface CrawlItem {
  title: string;
  href: string;
  date?: string;
  dept?: string;
}

export async function crawlDopt(listUrl = 'https://dopt.gov.in'): Promise<CrawlItem[]> {
  try {
    const { data: html } = await axios.get(listUrl, { 
      timeout: 20000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });
    
    const $ = cheerio.load(html);
    const items: CrawlItem[] = [];

    // Try multiple selectors for DoPT website structure
    $('article, .views-row, li, .card, .content-item, .policy-item').each((_index: number, el: any) => {
      const $el = $(el);
      const a = $el.find('a[href]').first();
      
      if (!a.length) return;
      
      const title = a.text().trim() || $el.find('h1, h2, h3, h4').first().text().trim();
      if (!title) return;
      
      let href = a.attr('href') || '';
      if (!href) return;
      
      // Handle relative URLs
      try {
        href = new URL(href, listUrl).toString();
      } catch {
        return;
      }
      
      const dateText = $el.find('time, .date, .published-date, [datetime]').first();
      const date = dateText.attr('datetime') || dateText.text().trim() || undefined;
      
      items.push({ 
        title, 
        href, 
        date, 
        dept: 'DoPT' 
      });
    });

    // If no items found, try alternative approach - look for all links with keywords
    if (items.length === 0) {
      $('a[href*="policy"], a[href*="circular"], a[href*="order"], a[href*="notification"]').each((_index: number, el: any) => {
        const $a = $(el);
        const title = $a.text().trim();
        if (title.length < 10) return; // Skip very short links
        
        let href = $a.attr('href');
        if (!href) return;
        
        try {
          href = new URL(href, listUrl).toString();
          items.push({ title, href, dept: 'DoPT' });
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
