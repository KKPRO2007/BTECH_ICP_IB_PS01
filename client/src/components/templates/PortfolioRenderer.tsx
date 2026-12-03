'use client';

import type { PortfolioData, ProjectItem } from '@/types/portfolio';
import { MinimalTemplate } from './MinimalTemplate';
import { BentoTemplate } from './BentoTemplate';
import { TerminalTemplate } from './TerminalTemplate';
import { AuroraTemplate } from './AuroraTemplate';

interface PortfolioRendererProps {
  portfolio: PortfolioData;
  onProjectClick?: (project: ProjectItem) => void;
}

export function PortfolioRenderer({
  portfolio,
  onProjectClick,
}: PortfolioRendererProps) {
  switch (portfolio.templateId) {
    case 'bento':
      return (
        <BentoTemplate portfolio={portfolio} onProjectClick={onProjectClick} />
      );
    case 'terminal':
      return (
        <TerminalTemplate
          portfolio={portfolio}
          onProjectClick={onProjectClick}
        />
      );
    case 'aurora':
      return (
        <AuroraTemplate portfolio={portfolio} onProjectClick={onProjectClick} />
      );
    case 'minimal':
    default:
      return (
        <MinimalTemplate portfolio={portfolio} onProjectClick={onProjectClick} />
      );
  }
}
