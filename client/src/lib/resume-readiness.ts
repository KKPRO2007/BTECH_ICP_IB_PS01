import type { PortfolioData, SectionType } from '@/types/portfolio';

export type ResumeEditorTab = 'profile' | 'projects' | 'sections';

export interface ResumeReadinessCheck {
  id: string;
  label: string;
  hint: string;
  complete: boolean;
  points: number;
  tab: ResumeEditorTab;
}

export interface ResumeReadiness {
  score: number;
  checks: ResumeReadinessCheck[];
  completeCount: number;
}

function hasSection(portfolio: PortfolioData, type: SectionType): boolean {
  return (portfolio.sections || []).some((section) =>
    section.type === type && section.items.some((item) =>
      Boolean(item.title?.trim() || item.subtitle?.trim() || item.description?.trim())
    )
  );
}

/** Scores the content represented in the generated PDF; it is guidance, not an ATS guarantee. */
export function getResumeReadiness(portfolio: PortfolioData): ResumeReadiness {
  const visibleProjects = (portfolio.projects || []).filter(
    (project) => project.visible !== false && !project.isMissing
  );
  const describedProjects = visibleProjects.filter(
    (project) => Boolean(project.title.trim() && project.description?.value?.trim())
  );
  const languages = Object.keys(portfolio.snapshot?.languages || {});
  const checks: ResumeReadinessCheck[] = [
    { id: 'identity', label: 'Professional name', hint: 'Add the name recruiters should see.', complete: Boolean(portfolio.displayName?.trim()), points: 10, tab: 'profile' },
    { id: 'contact', label: 'Contact email', hint: 'Give recruiters a direct way to reply.', complete: Boolean(portfolio.contactEmail?.trim()), points: 15, tab: 'profile' },
    { id: 'headline', label: 'Role headline', hint: 'Use a focused role, specialty, or career goal.', complete: Boolean(portfolio.headline?.value?.trim()), points: 10, tab: 'profile' },
    { id: 'summary', label: 'Professional summary', hint: 'Add a concise summary of your strengths.', complete: Boolean(portfolio.bio?.value?.trim()), points: 15, tab: 'profile' },
    { id: 'projects', label: 'Described projects', hint: 'Feature at least one project with a clear description.', complete: describedProjects.length > 0, points: 20, tab: 'projects' },
    { id: 'skills', label: 'Technical skills', hint: 'Add a skills section or sync GitHub languages.', complete: hasSection(portfolio, 'SKILLS') || languages.length > 0, points: 15, tab: 'sections' },
    { id: 'experience', label: 'Experience or education', hint: 'Add relevant experience or education.', complete: hasSection(portfolio, 'EXPERIENCE') || hasSection(portfolio, 'EDUCATION'), points: 15, tab: 'sections' },
  ];
  const score = checks.reduce((total, check) => total + (check.complete ? check.points : 0), 0);
  return { score, checks, completeCount: checks.filter((check) => check.complete).length };
}
