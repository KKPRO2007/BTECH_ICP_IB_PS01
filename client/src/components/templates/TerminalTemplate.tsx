'use client';

import type { CSSProperties } from 'react';
import {
  Download,
  ExternalLink,
  GitFork,
  Star,
  Terminal,
} from 'lucide-react';
import type { PortfolioData, ProjectItem } from '@/types/portfolio';
import { safeUrl, sanitizeText } from '@/lib/sanitize';
import { LanguageDonut } from '../charts/LanguageDonut';
import { ContributionHeatmap } from '../charts/ContributionHeatmap';

interface TemplateProps {
  portfolio: PortfolioData;
  onProjectClick?: (project: ProjectItem) => void;
}

export function TerminalTemplate({ portfolio, onProjectClick }: TemplateProps) {
  const accent = portfolio.theme?.accent || '#A3E635';
  const isLight = portfolio.theme?.mode === 'light';
  const visibleProjects = (portfolio.projects || [])
    .filter((p) => p.visible !== false && !p.isMissing)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  return (
    <div
      className={`portfolio-ambient-bg ${
        isLight ? 'portfolio-ambient-light' : ''
      } min-h-screen font-mono ${
        isLight ? 'bg-zinc-100 text-zinc-900' : 'bg-[#07090D] text-[#D8DEE9]'
      }`}
      style={{ '--portfolio-ambient-accent': accent } as CSSProperties}
    >
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        {/* Terminal Window Frame */}
        <div
          className={`overflow-hidden rounded-xl border ${
            isLight
              ? 'border-zinc-300 bg-white'
              : 'border-white/15 bg-[#0D1117]'
          }`}
        >
          {/* Window Bar */}
          <div
            className={`flex items-center justify-between border-b px-4 py-2.5 text-xs ${
              isLight
                ? 'border-zinc-200 bg-zinc-50 text-zinc-600'
                : 'border-white/10 bg-[#161B22] text-zinc-400'
            }`}
          >
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-red-500/80" />
              <span className="h-3 w-3 rounded-full bg-amber-400/80" />
              <span className="h-3 w-3 rounded-full bg-emerald-500/80" />
              <span className="ml-2 flex items-center gap-1.5">
                <Terminal className="h-3.5 w-3.5" style={{ color: accent }} />
                {sanitizeText(portfolio.githubUsername)}@gitfolio:~
              </span>
            </div>
            {!portfolio.isPreview && (
              <a
                href={`/u/${portfolio.slug}/resume.pdf`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-semibold text-black"
                style={{ backgroundColor: accent }}
              >
                <Download className="h-3.5 w-3.5" />
                resume.pdf
              </a>
            )}
          </div>

          <div className="space-y-8 p-6 sm:p-8">
            {/* $ whoami */}
            <div>
              <p className="text-xs opacity-65">
                <span style={{ color: accent }}>$</span> whoami
              </p>
              <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-center">
                {portfolio.avatarUrl && (
                  <img
                    src={safeUrl(portfolio.avatarUrl)}
                    alt={`${sanitizeText(portfolio.displayName)} avatar`}
                    className="h-16 w-16 rounded-lg border object-cover"
                    style={{ borderColor: accent }}
                  />
                )}
                <div>
                  <h1 className="text-2xl font-bold sm:text-3xl">
                    {sanitizeText(portfolio.displayName || portfolio.githubUsername)}
                  </h1>
                  <p className="mt-1 text-sm" style={{ color: accent }}>
                    &gt; {sanitizeText(portfolio.headline?.value)}
                  </p>
                </div>
              </div>
              <p className="mt-4 text-sm leading-relaxed opacity-85">
                {sanitizeText(portfolio.bio?.value)}
              </p>
            </div>

            {/* $ ls -la ./projects */}
            <div>
              <p className="mb-4 text-xs opacity-65">
                <span style={{ color: accent }}>$</span> ls -la ./featured-projects
              </p>
              {visibleProjects.length === 0 ? (
                <p className="text-xs opacity-65">total 0 (no public repos yet)</p>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {visibleProjects.map((project) => (
                    <article
                      key={project.id}
                      className={`rounded-lg border p-4 ${
                        isLight
                          ? 'border-zinc-200 bg-zinc-50'
                          : 'border-white/10 bg-black/30'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h2
                          className="text-base font-bold"
                          style={{ color: accent }}
                        >
                          ./{sanitizeText(project.title)}
                        </h2>
                        <span className="flex items-center gap-3 text-xs opacity-75">
                          <span className="flex items-center gap-1">
                            <Star className="h-3 w-3" />
                            {project.stars || 0}
                          </span>
                          <span className="flex items-center gap-1">
                            <GitFork className="h-3 w-3" />
                            {project.forks || 0}
                          </span>
                        </span>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed opacity-85">
                        {sanitizeText(project.description?.value)}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap gap-1.5">
                          {(project.tags || []).map((tag) => (
                            <span
                              key={tag}
                              className={`rounded px-1.5 py-0.5 text-[11px] ${
                                isLight
                                  ? 'bg-zinc-200 text-zinc-800'
                                  : 'bg-white/10 text-zinc-200'
                              }`}
                            >
                              [{sanitizeText(tag)}]
                            </span>
                          ))}
                        </div>
                        <div className="flex gap-3 text-xs">
                          {safeUrl(project.repoUrl) && (
                            <a
                              href={safeUrl(project.repoUrl)}
                              target="_blank"
                              rel="noreferrer"
                              onClick={() => onProjectClick?.(project)}
                              className="underline"
                            >
                              git
                            </a>
                          )}
                          {safeUrl(project.liveUrl) && (
                            <a
                              href={safeUrl(project.liveUrl)}
                              target="_blank"
                              rel="noreferrer"
                              onClick={() => onProjectClick?.(project)}
                              className="inline-flex items-center gap-1 underline"
                              style={{ color: accent }}
                            >
                              open <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>

            {/* $ stats --languages --contributions */}
            <div className="grid gap-6 md:grid-cols-2">
              <div
                className={`rounded-lg border p-4 ${
                  isLight ? 'border-zinc-200' : 'border-white/10'
                }`}
              >
                <p className="mb-3 text-xs opacity-65">
                  <span style={{ color: accent }}>$</span> stats --languages
                </p>
                <LanguageDonut
                  languages={portfolio.snapshot?.languages}
                  dark={!isLight}
                />
              </div>
              <div
                className={`rounded-lg border p-4 ${
                  isLight ? 'border-zinc-200' : 'border-white/10'
                }`}
              >
                <p className="mb-3 text-xs opacity-65">
                  <span style={{ color: accent }}>$</span> stats --contributions
                </p>
                <ContributionHeatmap
                  totalContributions={
                    portfolio.snapshot?.contributions?.totalContributions
                  }
                  weeks={portfolio.snapshot?.contributions?.weeks}
                  accent={accent}
                  dark={!isLight}
                />
              </div>
            </div>

            {/* $ cat ./sections.json */}
            {(portfolio.sections || []).some((s) => s.items?.length > 0) && (
              <div className="space-y-4">
                <p className="text-xs opacity-65">
                  <span style={{ color: accent }}>$</span> cat ./profile-sections.txt
                </p>
                <div className="grid gap-4 sm:grid-cols-2">
                  {(portfolio.sections || [])
                    .filter((s) => s.items?.length > 0)
                    .map((sec) => (
                      <div
                        key={sec.type}
                        className={`rounded-lg border p-4 ${
                          isLight ? 'border-zinc-200' : 'border-white/10'
                        }`}
                      >
                        <h3
                          className="mb-2 text-xs font-bold uppercase"
                          style={{ color: accent }}
                        >
                          [{sec.type}]
                        </h3>
                        <ul className="space-y-2 text-xs">
                          {sec.items.map((item) => (
                            <li key={item.id}>
                              <span className="font-semibold">
                                {sanitizeText(item.title)}
                              </span>
                              {item.period && ` (${sanitizeText(item.period)})`}
                              {item.subtitle && ` — ${sanitizeText(item.subtitle)}`}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <footer className="mt-6 text-center text-xs opacity-60">
          Generated from public GitHub data.
        </footer>
      </div>
    </div>
  );
}
