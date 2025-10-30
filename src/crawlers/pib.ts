import axios from 'axios';
import * as cheerio from 'cheerio';

export interface CrawlItem {
  title: string;
  href: string;
  date?: string;
  dept?: string;
}

export async function crawlPib(baseUrl = 'https://pib.gov.in'): Promise<CrawlItem[]> {
  try {
    // PIB typically has a press releases section
    const searchUrl = `${baseUrl}/PressReleasePage.aspx`;
    
    const { data: html } = await axios.get(searchUrl, { 
      timeout: 20000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });
    
    const $ = cheerio.load(html);
    const items: CrawlItem[] = [];

    // PIB specific selectors
    $('.press-release, .news-item, .release-item, tr, .list-item').each((_index: number, el: any) => {
      const $el = $(el);
      const a = $el.find('a[href]').first();
      
      if (!a.length) return;
      
      const title = a.text().trim() || $el.find('h1, h2, h3, h4, .title, td').first().text().trim();
      if (!title || title.length < 10) return;
      
      let href = a.attr('href') || '';
      if (!href) return;
      
      try {
        // PIB URLs might be relative or absolute
        if (href.startsWith('http')) {
          href = href;
        } else if (href.startsWith('/')) {
          href = new URL(href, baseUrl).toString();
        } else {
          href = new URL(href, searchUrl).toString();
        }
      } catch {
        return;
      }
      
      const dateText = $el.find('time, .date, [datetime], td').filter((_idx: number, elem: any) => {
        const text = $(elem).text().trim();
        return /^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}$/.test(text);
      }).first();
      
      const date = dateText.attr('datetime') || dateText.text().trim() || undefined;
      
      // Filter for HR-related keywords
      const hrKeywords = ['hr', 'employee', 'staff', 'personnel', 'recruitment', 'policy', 'ministry', 'government employee'];
      const lowerTitle = title.toLowerCase();
      
      if (hrKeywords.some(keyword => lowerTitle.includes(keyword))) {
        items.push({ 
          title, 
          href, 
          date, 
          dept: 'Press Information Bureau' 
        });
      }
    });

    return items.slice(0, 30); // PIB may have more items
  } catch (error) {
    // Error will be handled by caller
    return [];
  }
}
