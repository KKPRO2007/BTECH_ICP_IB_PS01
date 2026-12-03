'use client';

import { useRef, type CSSProperties, type PointerEvent } from 'react';
import { ArrowUpRight, Download, Github, MapPin, Star } from 'lucide-react';
import { sanitizeText } from '@/lib/sanitize';
import type { ProjectItem } from '@/types/portfolio';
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

/** Rotate a #rrggbb colour around the hue wheel (simple RGB channel swap mix). */
function hueVariant(hex: string, variant: 1 | 2) {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return hex;
  const [r, g, b] = [m[1], m[2], m[3]];
  return variant === 1 ? `#${b}${r}${g}` : `#${g}${b}${r}`;
}

/**
 * A project card that tilts toward the pointer. Pointer position is written
 * to CSS variables, so React never re-renders while the mouse moves.
 */
function TiltCard({
  project,
  accent,
  dark,
  onProjectClick,
}: {
  project: ProjectItem;
  accent: string;
  dark: boolean;
  onProjectClick?: (project: ProjectItem) => void;
}) {
  const card = useRef<HTMLElement>(null);

  function onMove(e: PointerEvent<HTMLElement>) {
    if (e.pointerType !== 'mouse' || !card.current) return;
    const rect = card.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    card.current.style.setProperty('--rx', `${(-y * 10).toFixed(2)}deg`);
    card.current.style.setProperty('--ry', `${(x * 12).toFixed(2)}deg`);
    card.current.style.setProperty('--gx', `${(x + 0.5) * 100}%`);
    card.current.style.setProperty('--gy', `${(y + 0.5) * 100}%`);
  }

  function onLeave() {
    card.current?.style.setProperty('--rx', '0deg');
    card.current?.style.setProperty('--ry', '0deg');
  }

  return (
    <article
      ref={card}
      data-tpl-reveal
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      className={`group relative overflow-hidden rounded-3xl border backdrop-blur-xl transition-transform duration-200 ease-out motion-reduce:transform-none ${
        dark ? 'border-white/10 bg-white/[0.06]' : 'border-white/60 bg-white/60'
      }`}
      style={{ transform: 'perspective(900px) rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg))' } as CSSProperties}
    >
      {/* light sheen that follows the pointer */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{ background: 'radial-gradient(400px circle at var(--gx, 50%) var(--gy, 50%), rgba(255,255,255,0.14), transparent 45%)' }}
      />
      <ProjectCover seed={project.title} accent={accent} className="h-40 w-full" />
      <div className="p-6">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-xl font-semibold tracking-tight">{sanitizeText(project.title)}</h3>
          <span className="flex shrink-0 items-center gap-1 text-xs opacity-70">
            <Star className="h-3.5 w-3.5" /> {project.stars || 0}
          </span>
        </div>
        <p className="mt-2 text-sm leading-relaxed opacity-80">{sanitizeText(project.description?.value)}</p>
        <div className="mt-4 flex flex-wrap gap-1.5">
          {(project.tags || []).slice(0, 4).map((tag) => (
            <span key={tag} className={`rounded-full border px-2.5 py-0.5 text-[11px] ${dark ? 'border-white/15' : 'border-black/10'}`}>
              {sanitizeText(tag)}
            </span>
          ))}
        </div>
        <ProjectLinks
          project={project}
          onProjectClick={onProjectClick}
          className="relative z-20 mt-5 flex gap-4 text-sm font-medium"
          linkClassName="hover:underline"
          accent={accent}
        />
      </div>
    </article>
  );
}

/**
 * "Aurora" - a drifting colour field built from the creator's accent, a
 * centred glowing hero with gradient name, a skills ribbon, frosted-glass
 * stats and tilting 3D project cards. CSS only, no WebGL.
 */
export function AuroraTemplate({ portfolio, onProjectClick }: TemplateProps) {
  const view = usePortfolioView(portfolio);
  const root = useTemplateReveal<HTMLDivElement>();
  const accent = portfolio.theme?.accent || '#8B5CF6';
  const dark = portfolio.theme?.mode !== 'light';
  const glass = dark ? 'border-white/10 bg-white/[0.06]' : 'border-white/60 bg-white/60';

  const stats = [
    { label: 'Stars', value: view.stats.stars },
    { label: 'Repositories', value: view.stats.repos },
    { label: 'Followers', value: view.stats.followers },
    { label: 'Contributions', value: view.stats.contributions },
  ].filter((s) => s.value > 0);

  return (
    <div
      ref={root}
      className={`relative min-h-screen overflow-hidden font-pair-${portfolio.theme?.fontPair || 'modern'} ${
        dark ? 'bg-[#05050A] text-white' : 'bg-[#F5F4FA] text-slate-900'
      }`}
      style={
        {
          '--aurora-a': accent,
          '--aurora-b': hueVariant(accent, 1),
          '--aurora-c': hueVariant(accent, 2),
        } as CSSProperties
      }
    >
      <div className="tpl-aurora" aria-hidden="true" />

      <div className="relative z-10 mx-auto max-w-6xl px-5 sm:px-8">
        {/* Hero */}
        <section className="flex min-h-[88vh] flex-col items-center justify-center py-20 text-center">
          {view.avatar && (
            <div className="relative">
              <div className="absolute inset-0 -z-10 animate-pulse rounded-full blur-2xl" style={{ background: accent, opacity: 0.6 }} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={view.avatar}
                alt={`${view.name} avatar`}
                width={128}
                height={128}
                className={`h-32 w-32 rounded-full border-2 object-cover ${dark ? 'border-white/30' : 'border-white'}`}
              />
            </div>
          )}
          <h1
            className="mt-8 bg-clip-text pb-2 text-5xl font-bold tracking-tight text-transparent sm:text-7xl lg:text-8xl"
            style={{ backgroundImage: `linear-gradient(120deg, ${dark ? '#ffffff' : '#0f172a'} 30%, ${accent} 70%, ${hueVariant(accent, 1)})` }}
          >
            {view.name}
          </h1>
          {view.headline && <p className="mt-4 text-xl opacity-85 sm:text-2xl">{view.headline}</p>}
          {view.bio && <p className="mx-auto mt-5 max-w-2xl leading-relaxed opacity-70">{view.bio}</p>}
          {view.location && (
            <p className="mt-5 inline-flex items-center gap-1.5 text-sm opacity-60">
              <MapPin className="h-4 w-4" /> {view.location}
            </p>
          )}
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            {view.resumeHref && (
              <a
                href={view.resumeHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold shadow-lg transition hover:scale-[1.03]"
                style={{ background: accent, color: readableOn(accent), boxShadow: `0 10px 40px -10px ${accent}` }}
              >
                <Download className="h-4 w-4" /> Download résumé
              </a>
            )}
            {view.links[0] && (
              <a
                href={view.links[0].href}
                target="_blank"
                rel="noreferrer"
                className={`inline-flex items-center gap-2 rounded-full border px-6 py-3 text-sm font-semibold backdrop-blur transition hover:scale-[1.03] ${glass}`}
              >
                <Github className="h-4 w-4" /> GitHub
              </a>
            )}
          </div>
        </section>

        {/* Skills ribbon */}
        {view.skills.length > 0 && (
          <div className={`-mx-5 overflow-hidden border-y py-4 backdrop-blur sm:-mx-8 ${dark ? 'border-white/10' : 'border-black/10'}`}>
            <div className="flex w-max animate-marquee gap-8 whitespace-nowrap text-sm font-medium opacity-80 motion-reduce:animate-none">
              {[...view.skills, ...view.skills].map((s, i) => (
                <span key={`${s}-${i}`} className="flex items-center gap-8">
                  {s}
                  <span aria-hidden="true" style={{ color: accent }}>
                    ✦
                  </span>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Stats */}
        {stats.length > 0 && (
          <section className="grid grid-cols-2 gap-4 py-16 md:grid-cols-4">
            {stats.map((s) => (
              <div key={s.label} data-tpl-reveal className={`rounded-3xl border p-6 text-center backdrop-blur-xl ${glass}`}>
                <p className="text-4xl font-bold sm:text-5xl" style={{ textShadow: `0 0 30px ${accent}` }}>
                  {s.value.toLocaleString()}
                </p>
                <p className="mt-2 text-xs uppercase tracking-[0.2em] opacity-60">{s.label}</p>
              </div>
            ))}
          </section>
        )}

        {/* Projects */}
        <section className="py-10">
          <h2 data-tpl-reveal className="text-center text-3xl font-bold tracking-tight sm:text-5xl">
            Things I&rsquo;ve built
          </h2>
          {view.projects.length === 0 ? (
            <p className="mt-10 text-center opacity-60">Projects coming soon.</p>
          ) : (
            <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {view.projects.map((p) => (
                <TiltCard key={p.id} project={p} accent={accent} dark={dark} onProjectClick={onProjectClick} />
              ))}
            </div>
          )}
        </section>

        {/* Languages + activity */}
        <section className="grid gap-6 py-16 lg:grid-cols-[1fr_2fr]">
          {view.languages.length > 0 && (
            <div data-tpl-reveal className={`rounded-3xl border p-6 backdrop-blur-xl ${glass}`}>
              <h2 className="text-lg font-semibold">Languages</h2>
              <ul className="mt-5 space-y-3">
                {view.languages.map((l) => (
                  <li key={l.name}>
                    <div className="flex justify-between text-sm">
                      <span>{l.name}</span>
                      <span className="opacity-60">{l.pct}%</span>
                    </div>
                    <div className={`mt-1.5 h-2 overflow-hidden rounded-full ${dark ? 'bg-white/10' : 'bg-black/10'}`}>
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${l.pct}%`, background: `linear-gradient(90deg, ${accent}, ${hueVariant(accent, 1)})` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div data-tpl-reveal className={`rounded-3xl border p-6 backdrop-blur-xl ${glass}`}>
            <h2 className="text-lg font-semibold">Activity</h2>
            <div className="mt-5">
              <ContributionHeatmap
                totalContributions={portfolio.snapshot?.contributions?.totalContributions}
                weeks={portfolio.snapshot?.contributions?.weeks}
                accent={accent}
                dark={dark}
              />
            </div>
          </div>
        </section>

        {/* Sections */}
        {view.sections.length > 0 && (
          <section className="grid gap-6 py-10 md:grid-cols-2">
            {view.sections.map((section) => (
              <div key={section.type} data-tpl-reveal className={`rounded-3xl border p-6 backdrop-blur-xl ${glass}`}>
                <h2 className="text-lg font-semibold">{sectionLabel(section.type)}</h2>
                <ol className="relative mt-5 space-y-5 border-l pl-6" style={{ borderColor: `${accent}66` }}>
                  {section.items.map((item) => (
                    <li key={item.id} className="relative">
                      <span
                        className="absolute -left-[31px] top-1.5 h-3 w-3 rounded-full"
                        style={{ background: accent, boxShadow: `0 0 12px ${accent}` }}
                      />
                      <p className="font-semibold">{sanitizeText(item.title)}</p>
                      {(item.subtitle || item.period) && (
                        <p className="text-sm opacity-65">
                          {sanitizeText(item.subtitle)} {item.period && `· ${sanitizeText(item.period)}`}
                        </p>
                      )}
                      {item.description && <p className="mt-1 text-sm opacity-75">{sanitizeText(item.description)}</p>}
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </section>
        )}

        {/* Contact */}
        <section data-tpl-reveal className={`my-16 rounded-[2rem] border p-10 text-center backdrop-blur-xl sm:p-16 ${glass}`}>
          <h2 className="text-4xl font-bold tracking-tight sm:text-6xl">Let&rsquo;s create together</h2>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {view.links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                target={link.kind === 'email' ? undefined : '_blank'}
                rel="noreferrer"
                className={`inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-sm transition hover:scale-[1.03] ${
                  dark ? 'border-white/15 hover:bg-white/10' : 'border-black/10 hover:bg-white'
                }`}
              >
                {link.label} <ArrowUpRight className="h-4 w-4" />
              </a>
            ))}
          </div>
        </section>

        <GeneratedNote className="pb-10 text-center text-xs opacity-50" />
      </div>
    </div>
  );
}
