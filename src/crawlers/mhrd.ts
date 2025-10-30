import axios from 'axios';
import * as cheerio from 'cheerio';

export interface CrawlItem {
  title: string;
  href: string;
  date?: string;
  dept?: string;
}

export async function crawlMhrd(baseUrl = 'https://www.education.gov.in'): Promise<CrawlItem[]> {
  try {
    // MHRD/Education Ministry website
    const { data: html } = await axios.get(baseUrl, { 
      timeout: 20000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });
    
    const $ = cheerio.load(html);
    const items: CrawlItem[] = [];

    // Look for announcements, circulars, and notifications
    $('article, .views-row, li, .card, .announcement, .circular, .notification').each((_index: number, el: any) => {
      const $el = $(el);
      const a = $el.find('a[href]').first();
      
      if (!a.length) return;
      
      const title = a.text().trim() || $el.find('h1, h2, h3, h4, .title').first().text().trim();
      if (!title) return;
      
      let href = a.attr('href') || '';
      if (!href) return;
      
      try {
        href = new URL(href, baseUrl).toString();
      } catch {
        return;
      }
      
      const dateText = $el.find('time, .date, .published-date, [datetime]').first();
      const date = dateText.attr('datetime') || dateText.text().trim() || undefined;
      
      items.push({ 
        title, 
        href, 
        date, 
        dept: 'Ministry of Education' 
      });
    });

    // Alternative search for policy documents
    if (items.length === 0) {
      $('a[href*="circular"], a[href*="notification"], a[href*="order"], a[href*="policy"]').each((_index: number, el: any) => {
        const $a = $(el);
        const title = $a.text().trim();
        if (title.length < 10) return;
        
        let href = $a.attr('href');
        if (!href) return;
        
        try {
          href = new URL(href, baseUrl).toString();
          items.push({ title, href, dept: 'Ministry of Education' });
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
