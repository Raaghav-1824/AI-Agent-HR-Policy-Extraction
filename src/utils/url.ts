/**
 * URL utility to ensure URL constructor is available
 */
export function createUrl(href: string, base?: string): URL {
  if (typeof URL !== 'undefined') {
    return new URL(href, base);
  }
  // Fallback for environments without URL (shouldn't happen in Node.js)
  throw new Error('URL constructor not available');
}
