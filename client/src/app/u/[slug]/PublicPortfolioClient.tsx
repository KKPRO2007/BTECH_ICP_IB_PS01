'use client';

import { PortfolioRenderer } from '@/components/templates/PortfolioRenderer';
import { getApiBaseUrl } from '@/lib/api';
import type { PortfolioData, ProjectItem } from '@/types/portfolio';

export function PublicPortfolioClient({
  portfolio,
}: {
  portfolio: PortfolioData;
}) {
  function trackProjectClick(project: ProjectItem) {
    fetch(`${getApiBaseUrl()}/public/portfolios/${portfolio.slug}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'PROJECT_CLICK',
        projectId: project.id,
        referrer: typeof window !== 'undefined' ? document.referrer || 'portfolio' : 'portfolio',
      }),
      keepalive: true,
    }).catch(() => {});
  }

  return (
    <PortfolioRenderer
      portfolio={portfolio}
      onProjectClick={trackProjectClick}
    />
  );
}
