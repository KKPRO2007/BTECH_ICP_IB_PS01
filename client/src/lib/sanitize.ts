import DOMPurify from 'dompurify';

export function sanitizeText(input: string | undefined | null): string {
  if (!input) return '';
  if (typeof window === 'undefined') {
    return String(input).replace(/<[^>]*>/g, '').trim();
  }
  return DOMPurify.sanitize(String(input), {
    ALLOWED_TAGS: [],
    ALLOWED_ATTR: [],
  }).trim();
}

export function safeUrl(url: string | undefined | null): string {
  if (!url) return '';
  const trimmed = String(url).trim();
  if (/^(https?:\/\/|mailto:)/i.test(trimmed)) {
    return trimmed;
  }
  return '';
}
