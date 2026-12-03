'use client';

import type { CSSProperties } from 'react';
import {
  Download,
  ExternalLink,
  GitFork,
  Github,
  MapPin,
  Mail,
  Star,
} from 'lucide-react';
import type { PortfolioData, ProjectItem } from '@/types/portfolio';
import { safeUrl, sanitizeText } from '@/lib/sanitize';
import { LanguageDonut } from '../charts/LanguageDonut';
import { ContributionHeatmap } from '../charts/ContributionHeatmap';

interface TemplateProps {
  portfolio: PortfolioData;
  onProjectClick?: (project: ProjectItem) => void;
}

export function MinimalTemplate({ portfolio, onProjectClick }: TemplateProps) {
  const isDark = portfolio.theme?.mode === 'dark';
  const accent = portfolio.theme?.accent || '#4F46E5';
  const fontClass = `font-pair-${portfolio.theme?.fontPair || 'editorial'}`;
  const visibleProjects = (portfolio.projects || [])
    .filter((p) => p.visible !== false && !p.isMissing)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  const resumeHref = portfolio.isPreview
    ? '#claim-to-download'
    : `/u/${portfolio.slug}/resume.pdf`;

  return (
    <div
      className={`portfolio-ambient-bg ${
        isDark ? '' : 'portfolio-ambient-light'
      } min-h-screen ${fontClass} ${
        isDark ? 'bg-[#0E1117] text-slate-100' : 'bg-[#FAFAFA] text-slate-900'
      }`}
      style={{ '--portfolio-ambient-accent': accent } as CSSProperties}
    >
      <div className="mx-auto max-w-4xl px-5 py-12 sm:px-8">
        {/* Editorial Hero */}
        <header
          className={`border-b pb-10 ${
            isDark ? 'border-white/10' : 'border-slate-200'
          }`}
        >
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-5">
              {portfolio.avatarUrl && (
                <img
                  src={safeUrl(portfolio.avatarUrl)}
                  alt={`${sanitizeText(portfolio.displayName)} avatar`}
                  className="h-20 w-20 rounded-full border object-cover"
                  style={{ borderColor: accent }}
                />
              )}
              <div>
                <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                  {sanitizeText(portfolio.displayName || portfolio.githubUsername)}
                </h1>
                <p className="mt-1 text-base font-medium" style={{ color: accent }}>
                  {sanitizeText(portfolio.headline?.value)}
                </p>
                <div
                  className={`mt-2 flex flex-wrap items-center gap-4 text-xs ${
                    isDark ? 'text-slate-400' : 'text-slate-600'
                  }`}
                >
                  {portfolio.location && (
                    <span className="flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {sanitizeText(portfolio.location)}
                    </span>
                  )}
                  {portfolio.contactEmail && (
                    <a
                      href={`mailto:${sanitizeText(portfolio.contactEmail)}`}
                      className="flex items-center gap-1 hover:underline"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      {sanitizeText(portfolio.contactEmail)}
                    </a>
                  )}
                  {portfolio.githubUsername && (
                    <a
                      href={`https://github.com/${sanitizeText(portfolio.githubUsername)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1 hover:underline"
                    >
                      <Github className="h-3.5 w-3.5" />@
                      {sanitizeText(portfolio.githubUsername)}
                    </a>
                  )}
                </div>
              </div>
            </div>

            {!portfolio.isPreview && (
              <a
                href={resumeHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex shrink-0 items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
                style={{ backgroundColor: accent }}
              >
                <Download className="h-4 w-4" />
                Download Resume
              </a>
            )}
          </div>

          {portfolio.bio?.value && (
            <p
              className={`mt-6 max-w-2xl text-base leading-relaxed ${
                isDark ? 'text-slate-300' : 'text-slate-700'
              }`}
            >
              {sanitizeText(portfolio.bio.value)}
            </p>
          )}
        </header>

        {/* Numbered Project Showcase */}
        <section className="py-10">
          <h2 className="text-xl font-semibold tracking-tight">Selected Work</h2>
          {visibleProjects.length === 0 ? (
            <p
              className={`mt-4 text-sm ${
                isDark ? 'text-slate-400' : 'text-slate-600'
              }`}
            >
              No public repositories featured yet.
            </p>
          ) : (
            <div
              className={`mt-6 divide-y ${
                isDark ? 'divide-white/10' : 'divide-slate-200'
              }`}
            >
              {visibleProjects.map((project, idx) => (
                <article
                  key={project.id}
                  className="flex flex-col gap-3 py-6 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="space-y-2 sm:max-w-xl">
                    <div className="flex items-center gap-3">
                      <span
                        className="font-mono text-xs font-semibold"
                        style={{ color: accent }}
                      >
                        0{idx + 1}
                      </span>
                      <h3 className="text-lg font-semibold">
                        {sanitizeText(project.title)}
                      </h3>
                      {project.lowConfidence && (
                        <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-500">
                          AI summary
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-sm leading-relaxed ${
                        isDark ? 'text-slate-300' : 'text-slate-600'
                      }`}
                    >
                      {sanitizeText(project.description?.value)}
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {(project.tags || []).map((tag) => (
                        <span
                          key={tag}
                          className={`rounded-full border px-2.5 py-0.5 text-xs ${
                            isDark
                              ? 'border-white/15 text-slate-300'
                              : 'border-slate-300 text-slate-700'
                          }`}
                        >
                          {sanitizeText(tag)}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-3 text-xs">
                    <span className="flex items-center gap-1 opacity-75">
                      <Star className="h-3.5 w-3.5" />
                      {project.stars || 0}
                    </span>
                    <span className="flex items-center gap-1 opacity-75">
                      <GitFork className="h-3.5 w-3.5" />
                      {project.forks || 0}
                    </span>
                    {safeUrl(project.repoUrl) && (
                      <a
                        href={safeUrl(project.repoUrl)}
                        target="_blank"
                        rel="noreferrer"
                        onClick={() => onProjectClick?.(project)}
                        className="rounded border px-2.5 py-1 font-medium hover:underline"
                        style={{ borderColor: accent, color: accent }}
                      >
                        Code
                      </a>
                    )}
                    {safeUrl(project.liveUrl) && (
                      <a
                        href={safeUrl(project.liveUrl)}
                        target="_blank"
                        rel="noreferrer"
                        onClick={() => onProjectClick?.(project)}
                        className="inline-flex items-center gap-1 rounded px-2.5 py-1 font-medium text-white"
                        style={{ backgroundColor: accent }}
                      >
                        Live <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Languages & Activity */}
        <section
          className={`grid gap-8 border-t py-10 md:grid-cols-2 ${
            isDark ? 'border-white/10' : 'border-slate-200'
          }`}
        >
          <div>
            <h2 className="mb-4 text-lg font-semibold">Languages</h2>
            <LanguageDonut
              languages={portfolio.snapshot?.languages}
              dark={isDark}
            />
          </div>
          <div>
            <h2 className="mb-4 text-lg font-semibold">Contribution Activity</h2>
            <ContributionHeatmap
              totalContributions={
                portfolio.snapshot?.contributions?.totalContributions
              }
              weeks={portfolio.snapshot?.contributions?.weeks}
              accent={accent}
              dark={isDark}
            />
          </div>
        </section>

        {/* Extra Sections */}
        {(portfolio.sections || []).some((s) => s.items?.length > 0) && (
          <section
            className={`space-y-8 border-t py-10 ${
              isDark ? 'border-white/10' : 'border-slate-200'
            }`}
          >
            {(portfolio.sections || [])
              .filter((sec) => sec.items && sec.items.length > 0)
              .map((sec) => (
                <div key={sec.type}>
                  <h2 className="mb-4 text-lg font-semibold capitalize">
                    {sec.type.toLowerCase()}
                  </h2>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {sec.items.map((item) => (
                      <div
                        key={item.id}
                        className={`rounded-lg border p-4 ${
                          isDark
                            ? 'border-white/10 bg-white/5'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <h3 className="font-semibold">
                            {sanitizeText(item.title)}
                          </h3>
                          {item.period && (
                            <span className="text-xs opacity-70">
                              {sanitizeText(item.period)}
                            </span>
                          )}
                        </div>
                        {item.subtitle && (
                          <p className="mt-1 text-sm opacity-80">
                            {sanitizeText(item.subtitle)}
                          </p>
                        )}
                        {item.description && (
                          <p className="mt-2 text-xs opacity-70">
                            {sanitizeText(item.description)}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
          </section>
        )}

        <footer
          className={`border-t pt-6 text-center text-xs ${
            isDark
              ? 'border-white/10 text-slate-400'
              : 'border-slate-200 text-slate-500'
          }`}
        >
          Generated from public GitHub data.
        </footer>
      </div>
    </div>
  );
}
