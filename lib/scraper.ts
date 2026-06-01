import * as cheerio from 'cheerio';
import type { ArticleInfo } from './types';

const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

const CONTENT_SELECTORS = [
  'article',
  '[role="main"]',
  '.article-body',
  '.article__body',
  '.story-body',
  '.post-body',
  '.post-content',
  '.entry-content',
  '.content-body',
  '#article-body',
  '#story-body',
  'main',
];

export async function scrapeArticle(url: string): Promise<ArticleInfo> {
  let html: string;
  try {
    const resp = await fetch(url, {
      headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml' },
      redirect: 'follow',
    });
    if (!resp.ok) {
      if (resp.status === 403 || resp.status === 401) {
        throw new Error(
          `Article appears to be behind a paywall (HTTP ${resp.status}). Paste the article text directly instead.`
        );
      }
      throw new Error(`HTTP ${resp.status} when fetching URL.`);
    }
    html = await resp.text();
  } catch (err) {
    if (err instanceof Error) throw err;
    throw new Error('Network error fetching URL.');
  }

  const $ = cheerio.load(html);

  // Remove noise
  $('script, style, nav, header, footer, aside, .ad, .advertisement, .related, .sidebar, .social-share, .comments, figure, figcaption').remove();

  // Title
  const title =
    $('h1').first().text().trim() ||
    $('meta[property="og:title"]').attr('content') ||
    $('title').text().trim() ||
    'Untitled';

  // Extract body text using ordered selectors
  let text = '';
  for (const sel of CONTENT_SELECTORS) {
    const el = $(sel).first();
    if (el.length > 0) {
      const candidate = el
        .find('p')
        .map((_, node) => $(node).text().trim())
        .get()
        .filter((t) => t.length > 40)
        .join('\n\n');
      if (candidate.length > 400) {
        text = candidate;
        break;
      }
    }
  }

  // Fallback: all long paragraphs
  if (text.length < 400) {
    text = $('p')
      .map((_, node) => $(node).text().trim())
      .get()
      .filter((t) => t.length > 40)
      .join('\n\n');
  }

  if (text.length < 100) {
    throw new Error(
      'Could not extract article content — the page may be JavaScript-rendered or paywalled. Try pasting the article text directly.'
    );
  }

  const trimmed = text.slice(0, 7000);
  const wordCount = trimmed.split(/\s+/).length;
  const domain = new URL(url).hostname.replace(/^www\./, '');

  return {
    url,
    title: title.replace(/\s+/g, ' ').trim().slice(0, 200),
    text: trimmed,
    domain,
    wordCount,
  };
}
