'use client';

import type { CSSProperties } from 'react';
import {
  Download,
  ExternalLink,
  GitFork,
  Github,
  MapPin,
  Sparkles,
  Star,
  Users,
  FolderGit2,
} from 'lucide-react';
import type { PortfolioData, ProjectItem } from '@/types/portfolio';
import { safeUrl, sanitizeText } from '@/lib/sanitize';
import { LanguageDonut } from '../charts/LanguageDonut';
import { ContributionHeatmap } from '../charts/ContributionHeatmap';

interface TemplateProps {
  portfolio: PortfolioData;
  onProjectClick?: (project: ProjectItem) => void;
}

export function BentoTemplate({ portfolio, onProjectClick }: TemplateProps) {
  const isDark = portfolio.theme?.mode !== 'light';
  const accent = portfolio.theme?.accent || '#4F46E5';
  const fontClass = `font-pair-${portfolio.theme?.fontPair || 'modern'}`;
  const visibleProjects = (portfolio.projects || [])
    .filter((p) => p.visible !== false && !p.isMissing)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  const totalStars = visibleProjects.reduce((s, p) => s + (p.stars || 0), 0);
  const followers = portfolio.snapshot?.profile?.followers || 0;
  const publicRepos =
    portfolio.snapshot?.profile?.publicRepos || visibleProjects.length;

  return (
    <div
      className={`portfolio-ambient-bg ${
        isDark ? '' : 'portfolio-ambient-light'
      } min-h-screen ${fontClass} ${
        isDark ? 'bg-[#090B10] text-slate-100' : 'bg-slate-100 text-slate-900'
      }`}
      style={{ '--portfolio-ambient-accent': accent } as CSSProperties}
    >
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        {/* Bento Top Grid */}
        <div className="grid gap-4 md:grid-cols-12">
          {/* Hero Tile */}
          <div
            className={`relative overflow-hidden rounded-2xl border p-7 md:col-span-8 ${
              isDark
                ? 'border-white/10 bg-[#131722]'
                : 'border-slate-200 bg-white shadow-sm'
            }`}
          >
            <div
              className="pointer-events-none absolute -right-20 -top-20 h-60 w-60 rounded-full opacity-20 blur-3xl"
              style={{ backgroundColor: accent }}
            />
            <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
              {portfolio.avatarUrl && (
                <img
                  src={safeUrl(portfolio.avatarUrl)}
                  alt={`${sanitizeText(portfolio.displayName)} avatar`}
                  className="h-20 w-20 rounded-2xl border-2 object-cover"
                  style={{ borderColor: accent }}
                />
              )}
              <div>
                <span
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium text-white"
                  style={{ backgroundColor: accent }}
                >
                  <Sparkles className="h-3 w-3" /> Open to Opportunities
                </span>
                <h1 className="mt-2 text-3xl font-bold tracking-tight">
                  {sanitizeText(portfolio.displayName || portfolio.githubUsername)}
                </h1>
                <p className="mt-1 text-sm font-medium opacity-80">
                  {sanitizeText(portfolio.headline?.value)}
                </p>
              </div>
            </div>
            <p className="relative mt-5 text-sm leading-relaxed opacity-85">
              {sanitizeText(portfolio.bio?.value)}
            </p>
            <div className="relative mt-6 flex flex-wrap items-center gap-3">
              {!portfolio.isPreview && (
                <a
                  href={`/u/${portfolio.slug}/resume.pdf`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
                  style={{ backgroundColor: accent }}
                >
                  <Download className="h-4 w-4" />
                  Resume PDF
                </a>
              )}
              {portfolio.githubUsername && (
                <a
                  href={`https://github.com/${sanitizeText(portfolio.githubUsername)}`}
                  target="_blank"
                  rel="noreferrer"
                  className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-medium ${
                    isDark
                      ? 'border-white/15 hover:bg-white/5'
                      : 'border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <Github className="h-4 w-4" />
                  GitHub Profile
                </a>
              )}
              {portfolio.location && (
                <span className="inline-flex items-center gap-1 text-xs opacity-70">
                  <MapPin className="h-3.5 w-3.5" />
                  {sanitizeText(portfolio.location)}
                </span>
              )}
            </div>
          </div>

          {/* Metrics Bento Column */}
          <div className="grid grid-cols-3 gap-4 md:col-span-4 md:grid-cols-1">
            {[
              { label: 'Total Stars', value: totalStars, icon: Star },
              { label: 'Followers', value: followers, icon: Users },
              { label: 'Public Repos', value: publicRepos, icon: FolderGit2 },
            ].map((stat) => {
              const Icon = stat.icon;
              return (
                <div
                  key={stat.label}
                  className={`flex items-center justify-between rounded-2xl border p-4 ${
                    isDark
                      ? 'border-white/10 bg-[#131722]'
                      : 'border-slate-200 bg-white shadow-sm'
                  }`}
                >
                  <div>
                    <p className="text-xs opacity-65">{stat.label}</p>
                    <p className="mt-1 text-2xl font-bold">{stat.value}</p>
                  </div>
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-xl text-white"
                    style={{ backgroundColor: accent }}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Language Donut Card */}
          <div
            className={`rounded-2xl border p-6 md:col-span-5 ${
              isDark
                ? 'border-white/10 bg-[#131722]'
                : 'border-slate-200 bg-white shadow-sm'
            }`}
          >
            <h2 className="mb-3 text-base font-semibold">Tech Stack Mix</h2>
            <LanguageDonut
              languages={portfolio.snapshot?.languages}
              dark={isDark}
            />
          </div>

          {/* Heatmap Card */}
          <div
            className={`rounded-2xl border p-6 md:col-span-7 ${
              isDark
                ? 'border-white/10 bg-[#131722]'
                : 'border-slate-200 bg-white shadow-sm'
            }`}
          >
            <h2 className="mb-3 text-base font-semibold">
              GitHub Contributions
            </h2>
            <ContributionHeatmap
              totalContributions={
                portfolio.snapshot?.contributions?.totalContributions
              }
              weeks={portfolio.snapshot?.contributions?.weeks}
              accent={accent}
              dark={isDark}
            />
          </div>
        </div>

        {/* Bento Projects Grid */}
        <section className="mt-8">
          <h2 className="mb-4 text-xl font-bold tracking-tight">
            Featured Projects
          </h2>
          {visibleProjects.length === 0 ? (
            <div
              className={`rounded-2xl border p-8 text-center text-sm ${
                isDark
                  ? 'border-white/10 bg-[#131722] text-slate-400'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              No featured repositories yet.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visibleProjects.map((project, idx) => (
                <article
                  key={project.id}
                  className={`flex flex-col justify-between rounded-2xl border p-5 transition hover:-translate-y-0.5 ${
                    idx === 0 ? 'sm:col-span-2 lg:col-span-2' : ''
                  } ${
                    isDark
                      ? 'border-white/10 bg-[#131722] hover:border-white/25'
                      : 'border-slate-200 bg-white shadow-sm'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-lg font-semibold">
                        {sanitizeText(project.title)}
                      </h3>
                      <div className="flex items-center gap-2 text-xs opacity-75">
                        <span className="flex items-center gap-1">
                          <Star className="h-3.5 w-3.5" />
                          {project.stars || 0}
                        </span>
                        <span className="flex items-center gap-1">
                          <GitFork className="h-3.5 w-3.5" />
                          {project.forks || 0}
                        </span>
                      </div>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed opacity-80">
                      {sanitizeText(project.description?.value)}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pt-2">
                    <div className="flex flex-wrap gap-1.5">
                      {(project.tags || []).slice(0, 4).map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md px-2 py-0.5 text-xs font-medium"
                          style={{
                            backgroundColor: `${accent}22`,
                            color: isDark ? '#E6E8EE' : '#1E293B',
                          }}
                        >
                          {sanitizeText(tag)}
                        </span>
                      ))}
                    </div>
                    <div className="flex items-center gap-2 text-xs font-medium">
                      {safeUrl(project.repoUrl) && (
                        <a
                          href={safeUrl(project.repoUrl)}
                          target="_blank"
                          rel="noreferrer"
                          onClick={() => onProjectClick?.(project)}
                          className="hover:underline"
                        >
                          Source
                        </a>
                      )}
                      {safeUrl(project.liveUrl) && (
                        <a
                          href={safeUrl(project.liveUrl)}
                          target="_blank"
                          rel="noreferrer"
                          onClick={() => onProjectClick?.(project)}
                          className="inline-flex items-center gap-1 hover:underline"
                          style={{ color: accent }}
                        >
                          Demo <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Extra Sections Bento */}
        {(portfolio.sections || []).some((s) => s.items?.length > 0) && (
          <section className="mt-8 grid gap-4 md:grid-cols-2">
            {(portfolio.sections || [])
              .filter((s) => s.items?.length > 0)
              .map((sec) => (
                <div
                  key={sec.type}
                  className={`rounded-2xl border p-6 ${
                    isDark
                      ? 'border-white/10 bg-[#131722]'
                      : 'border-slate-200 bg-white shadow-sm'
                  }`}
                >
                  <h2 className="mb-4 text-base font-semibold capitalize">
                    {sec.type.toLowerCase()}
                  </h2>
                  <div className="space-y-4">
                    {sec.items.map((item) => (
                      <div key={item.id} className="border-l-2 pl-3" style={{ borderColor: accent }}>
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="text-sm font-semibold">
                            {sanitizeText(item.title)}
                          </p>
                          {item.period && (
                            <span className="text-xs opacity-60">
                              {sanitizeText(item.period)}
                            </span>
                          )}
                        </div>
                        {item.subtitle && (
                          <p className="text-xs opacity-80">
                            {sanitizeText(item.subtitle)}
                          </p>
                        )}
                        {item.description && (
                          <p className="mt-1 text-xs opacity-70">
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

        <footer className="mt-10 border-t border-white/10 pt-6 text-center text-xs opacity-65">
          Generated from public GitHub data.
        </footer>
      </div>
    </div>
  );
}
