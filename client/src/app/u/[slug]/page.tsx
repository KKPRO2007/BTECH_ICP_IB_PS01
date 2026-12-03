import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PublicPortfolioClient } from './PublicPortfolioClient';
import type { PortfolioData } from '@/types/portfolio';

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1'
).replace(/\/+$/, '');

async function fetchPublishedPortfolio(
  slug: string
): Promise<PortfolioData | null> {
  try {
    const res = await fetch(
      `${API_BASE}/public/portfolios/${encodeURIComponent(slug)}`,
      { cache: 'no-store' }
    );
    if (!res.ok) return null;
    const json = await res.json();
    return json?.data?.portfolio || null;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const portfolio = await fetchPublishedPortfolio(slug);

  if (!portfolio) {
    return { title: 'Portfolio Not Found | GitFolio' };
  }

  const title = `${portfolio.displayName || portfolio.githubUsername} — Developer Portfolio`;
  const description =
    portfolio.headline?.value ||
    portfolio.bio?.value ||
    'Generated from public GitHub data.';

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'profile',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  };
}

export default async function PublicPortfolioPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const portfolio = await fetchPublishedPortfolio(slug);
  if (!portfolio) {
    notFound();
  }

  return <PublicPortfolioClient portfolio={portfolio} />;
}
