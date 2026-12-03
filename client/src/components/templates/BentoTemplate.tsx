'use client';

import type { CSSProperties, ReactNode } from 'react';
import {
  ArrowUpRight,
  Download,
  FolderGit2,
  GitFork,
  Github,
  Mail,
  MapPin,
  Star,
  Users,
} from 'lucide-react';
import { sanitizeText } from '@/lib/sanitize';
import type { ProjectItem } from '@/types/portfolio';
import { LanguageDonut } from '../charts/LanguageDonut';
import { ContributionHeatmap } from '../charts/ContributionHeatmap';
import {
  GeneratedNote,
  ProjectCover,
  ProjectLinks,
  readableOn,
  sectionLabel,
  usePortfolioView,
  useTemplateReveal,
  type TemplateProps,
} from './kit';

/**
 * "Bento" - a dense grid of rounded tiles: gradient-mesh hero, stat tiles,
 * a 2x2 featured project with full-bleed cover art, skills cloud, charts
 * and an accent contact tile. Product-launch energy.
 */
export function BentoTemplate({ portfolio, onProjectClick }: TemplateProps) {
  const view = usePortfolioView(portfolio);
  const root = useTemplateReveal<HTMLDivElement>();
  const accent = portfolio.theme?.accent || '#4F46E5';
  const dark = portfolio.theme?.mode !== 'light';
  const onAccent = readableOn(accent);

  const tile = dark
    ? 'border-white/10 bg-white/[0.04] hover:border-white/25'
    : 'border-slate-200 bg-white shadow-sm hover:shadow-md';
  const muted = dark ? 'text-slate-400' : 'text-slate-500';

  const Tile = ({
    children,
    className = '',
    style,
  }: {
    children: ReactNode;
    className?: string;
    style?: CSSProperties;
  }) => (
    <div
      data-tpl-reveal
      style={style}
      className={`relative overflow-hidden rounded-3xl border p-6 transition duration-300 ${tile} ${className}`}
    >
      {children}
    </div>
  );

  const [featured, ...rest] = view.projects;

  const stats = [
    { label: 'Stars', value: view.stats.stars, icon: Star },
    { label: 'Repos', value: view.stats.repos, icon: FolderGit2 },
    { label: 'Followers', value: view.stats.followers, icon: Users },
    { label: 'Forks', value: view.stats.forks, icon: GitFork },
  ];

  const ProjectTile = ({ project, big = false }: { project: ProjectItem; big?: boolean }) => (
    <Tile className={`group flex flex-col !p-0 ${big ? 'md:col-span-2 lg:row-span-2' : ''}`}>
      <div className={`relative overflow-hidden ${big ? 'h-56 md:h-72' : 'h-36'}`}>
        <ProjectCover
          seed={project.title}
          accent={accent}
          className="h-full w-full transition duration-700 group-hover:scale-105"
        />
        {big && (
          <span
            className="absolute left-4 top-4 rounded-full px-3 py-1 text-xs font-semibold"
            style={{ background: accent, color: onAccent }}
          >
            Featured
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className={`font-bold tracking-tight ${big ? 'text-2xl' : 'text-lg'}`}>
            {sanitizeText(project.title)}
          </h3>
          <span className={`flex shrink-0 items-center gap-1 text-xs ${muted}`}>
            <Star className="h-3.5 w-3.5" /> {project.stars || 0}
          </span>
        </div>
        <p className={`mt-2 text-sm leading-relaxed ${dark ? 'text-slate-300' : 'text-slate-600'} ${big ? '' : 'line-clamp-3'}`}>
          {sanitizeText(project.description?.value)}
        </p>
        <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-4">
          <div className="flex flex-wrap gap-1.5">
            {(project.tags || []).slice(0, big ? 5 : 3).map((tag) => (
              <span
                key={tag}
                className="rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                style={{ background: `${accent}22`, color: dark ? '#E2E8F0' : '#1E293B' }}
              >
                {sanitizeText(tag)}
              </span>
            ))}
          </div>
          <ProjectLinks
            project={project}
            onProjectClick={onProjectClick}
            className="flex gap-3 text-xs font-semibold"
            linkClassName="hover:underline"
            accent={accent}
            labels={{ repo: 'Code', live: 'Live' }}
          />
        </div>
      </div>
    </Tile>
  );

  return (
    <div
      ref={root}
      className={`min-h-screen font-pair-${portfolio.theme?.fontPair || 'modern'} ${
        dark ? 'bg-[#07080C] text-slate-100' : 'bg-slate-100 text-slate-900'
      }`}
    >
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="grid auto-rows-min grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {/* Hero */}
          <Tile className="md:col-span-2 lg:col-span-3 lg:row-span-2 md:p-9">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-60"
              style={{
                background: `radial-gradient(60% 80% at 100% 0%, ${accent}55, transparent 60%), radial-gradient(50% 60% at 0% 100%, ${accent}33, transparent 60%)`,
              }}
            />
            <div className="relative flex h-full flex-col">
              <div className="flex flex-wrap items-center gap-5">
                {view.avatar && (
                  <span className="relative inline-block rounded-full p-1" style={{ background: `conic-gradient(${accent}, transparent, ${accent})` }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={view.avatar}
                      alt={`${view.name} avatar`}
                      width={96}
                      height={96}
                      className={`h-24 w-24 rounded-full border-4 object-cover ${dark ? 'border-[#07080C]' : 'border-white'}`}
                    />
                  </span>
                )}
                <span
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${
                    dark ? 'border-white/15 bg-black/30' : 'border-slate-200 bg-white/70'
                  }`}
                >
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75" style={{ background: accent }} />
                    <span className="relative inline-flex h-2 w-2 rounded-full" style={{ background: accent }} />
                  </span>
                  Open to opportunities
                </span>
              </div>
              <h1 className="mt-6 text-4xl font-extrabold tracking-tight sm:text-6xl">{view.name}</h1>
              {view.headline && (
                <p className="mt-3 text-lg font-medium sm:text-xl" style={{ color: dark ? `${accent}` : undefined }}>
                  {view.headline}
                </p>
              )}
              {view.bio && <p className={`mt-4 max-w-2xl leading-relaxed ${dark ? 'text-slate-300' : 'text-slate-600'}`}>{view.bio}</p>}
              <div className="mt-auto flex flex-wrap gap-3 pt-8">
                {view.resumeHref && (
                  <a
                    href={view.resumeHref}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-sm font-semibold transition hover:opacity-90"
                    style={{ background: accent, color: onAccent }}
                  >
                    <Download className="h-4 w-4" /> Résumé
                  </a>
                )}
                {view.links[0] && (
                  <a
                    href={view.links[0].href}
                    target="_blank"
                    rel="noreferrer"
                    className={`inline-flex items-center gap-2 rounded-2xl border px-5 py-2.5 text-sm font-semibold transition ${
                      dark ? 'border-white/15 hover:bg-white/5' : 'border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <Github className="h-4 w-4" /> GitHub
                  </a>
                )}
              </div>
            </div>
          </Tile>

          {/* Stats */}
          <div className="grid grid-cols-2 gap-4 md:col-span-2 md:grid-cols-4 lg:col-span-1 lg:row-span-2 lg:grid-cols-1 lg:grid-rows-4">
            {stats.map((s) => {
              const Icon = s.icon;
              return (
                <Tile key={s.label} className="flex items-center justify-between !p-5">
                  <div>
                    <p className={`text-xs uppercase tracking-widest ${muted}`}>{s.label}</p>
                    <p
                      className="mt-1 bg-clip-text text-3xl font-extrabold text-transparent"
                      style={{ backgroundImage: `linear-gradient(135deg, ${dark ? '#fff' : '#0f172a'}, ${accent})` }}
                    >
                      {s.value.toLocaleString()}
                    </p>
                  </div>
                  <Icon className="h-5 w-5" style={{ color: accent }} />
                </Tile>
              );
            })}
          </div>

          {/* Projects */}
          {featured ? (
            <>
              <ProjectTile project={featured} big />
              {rest.map((p) => (
                <ProjectTile key={p.id} project={p} />
              ))}
            </>
          ) : (
            <Tile className={`md:col-span-2 lg:col-span-4 text-center ${muted}`}>No public projects yet - check back soon.</Tile>
          )}

          {/* Skills */}
          {view.skills.length > 0 && (
            <Tile className="md:col-span-2">
              <h2 className="text-lg font-bold">Toolbox</h2>
              <ul className="mt-4 flex flex-wrap gap-2">
                {view.skills.map((skill, i) => (
                  <li
                    key={skill}
                    className="rounded-xl border px-3 py-1.5 text-sm font-medium"
                    style={{
                      borderColor: `${accent}${i < 4 ? '88' : '33'}`,
                      background: i < 4 ? `${accent}1f` : 'transparent',
                    }}
                  >
                    {skill}
                  </li>
                ))}
              </ul>
            </Tile>
          )}

          {/* Languages */}
          <Tile className="md:col-span-2">
            <h2 className="text-lg font-bold">Languages</h2>
            <div className="mt-3">
              <LanguageDonut languages={portfolio.snapshot?.languages} dark={dark} />
            </div>
          </Tile>

          {/* Activity */}
          <Tile className="md:col-span-2 lg:col-span-3">
            <h2 className="text-lg font-bold">Activity</h2>
            <div className="mt-4">
              <ContributionHeatmap
                totalContributions={portfolio.snapshot?.contributions?.totalContributions}
                weeks={portfolio.snapshot?.contributions?.weeks}
                accent={accent}
                dark={dark}
              />
            </div>
          </Tile>

          {/* Location */}
          <Tile className="flex flex-col justify-between">
            <MapPin className="h-6 w-6" style={{ color: accent }} />
            <div className="mt-6">
              <p className={`text-xs uppercase tracking-widest ${muted}`}>Based in</p>
              <p className="mt-1 text-xl font-bold">{view.location || 'Remote'}</p>
            </div>
          </Tile>

          {/* Sections */}
          {view.sections.map((section) => (
            <Tile key={section.type} className="md:col-span-2">
              <h2 className="text-lg font-bold">{sectionLabel(section.type)}</h2>
              <ul className="mt-4 space-y-4">
                {section.items.map((item) => (
                  <li key={item.id} className="border-l-2 pl-4" style={{ borderColor: accent }}>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="font-semibold">{sanitizeText(item.title)}</p>
                      {item.period && <span className={`text-xs ${muted}`}>{sanitizeText(item.period)}</span>}
                    </div>
                    {item.subtitle && <p className={`text-sm ${muted}`}>{sanitizeText(item.subtitle)}</p>}
                    {item.description && (
                      <p className={`mt-1 text-sm ${dark ? 'text-slate-300' : 'text-slate-600'}`}>{sanitizeText(item.description)}</p>
                    )}
                  </li>
                ))}
              </ul>
            </Tile>
          ))}

          {/* Contact */}
          <div
            data-tpl-reveal
            className="relative overflow-hidden rounded-3xl p-8 md:col-span-2 lg:col-span-4"
            style={{ background: accent, color: onAccent }}
          >
            <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
              <div>
                <p className="text-sm font-semibold uppercase tracking-widest opacity-80">Contact</p>
                <h2 className="mt-2 text-4xl font-extrabold tracking-tight sm:text-5xl">Let&rsquo;s build something.</h2>
              </div>
              <ul className="flex flex-wrap gap-3">
                {view.links.map((link) => (
                  <li key={link.href}>
                    <a
                      href={link.href}
                      target={link.kind === 'email' ? undefined : '_blank'}
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 rounded-2xl border px-4 py-2 text-sm font-semibold transition hover:bg-black/10"
                      style={{ borderColor: `${onAccent}55` }}
                    >
                      {link.kind === 'email' ? <Mail className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <GeneratedNote className={`mt-8 text-center text-xs ${muted}`} />
      </div>
    </div>
  );
}
