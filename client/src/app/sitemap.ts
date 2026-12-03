import type { MetadataRoute } from 'next';

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1'
).replace(/\/+$/, '');
const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'
).replace(/\/+$/, '');

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, lastModified: new Date() },
  ];

  try {
    const res = await fetch(`${API_BASE}/public/portfolios`, {
      cache: 'no-store',
    });
    if (res.ok) {
      const json = await res.json();
      const items = json?.data?.items || [];
      for (const item of items) {
        if (item.slug) {
          entries.push({
            url: `${SITE_URL}/u/${item.slug}`,
            lastModified: item.updatedAt ? new Date(item.updatedAt) : new Date(),
          });
        }
      }
    }
  } catch {
    // Graceful fallback when API is offline during static build
  }

  return entries;
}
