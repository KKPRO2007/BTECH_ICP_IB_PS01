'use client';

import { ArrowUpRight, Download, MapPin } from 'lucide-react';
import { sanitizeText } from '@/lib/sanitize';
import { ContributionHeatmap } from '../charts/ContributionHeatmap';
import {
  GeneratedNote,
  ProjectCover,
  ProjectLinks,
  sectionLabel,
  usePortfolioView,
  useTemplateReveal,
  type TemplateProps,
} from './kit';

/**
 * "Editorial" - a magazine layout: masthead, oversized serif name, pull-quote
 * bio, ruled stats, a numbered project index with cover art on hover and a
 * dated timeline. Calm, typographic, recruiter friendly.
 */
export function MinimalTemplate({ portfolio, onProjectClick }: TemplateProps) {
  const view = usePortfolioView(portfolio);
  const root = useTemplateReveal<HTMLDivElement>();
  const accent = portfolio.theme?.accent || '#4F46E5';
  const dark = portfolio.theme?.mode === 'dark';

  const paper = dark ? 'bg-[#121110] text-[#EEEAE2]' : 'bg-[#F6F3EC] text-[#1B1A17]';
  const rule = dark ? 'border-white/15' : 'border-black/15';
  const muted = dark ? 'text-white/60' : 'text-black/55';

  const stats = [
    { label: 'Stars earned', value: view.stats.stars },
    { label: 'Public repos', value: view.stats.repos },
    { label: 'Followers', value: view.stats.followers },
    { label: 'Contributions', value: view.stats.contributions },
  ].filter((s) => s.value > 0);

  return (
    <div ref={root} className={`min-h-screen font-pair-editorial ${paper}`}>
      {/* Masthead */}
      <header className={`sticky top-0 z-20 border-b ${rule} ${dark ? 'bg-[#121110]/85' : 'bg-[#F6F3EC]/85'} backdrop-blur`}>
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3 sm:px-8">
          <span className="font-serif text-lg italic">{view.name}</span>
          <nav aria-label="Portfolio sections" className="hidden gap-6 text-sm sm:flex">
            <a href="#work" className="hover:underline">Work</a>
            {view.sections.length > 0 && <a href="#about" className="hover:underline">About</a>}
            <a href="#contact" className="hover:underline">Contact</a>
          </nav>
          {view.resumeHref && (
            <a
              href={view.resumeHref}
              target="_blank"
              rel="noreferrer"
              className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm transition ${rule} ${dark ? 'hover:bg-white/5' : 'hover:bg-black/5'}`}
            >
              <Download className="h-3.5 w-3.5" /> Résumé
            </a>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 sm:px-8">
        {/* Hero */}
        <section className="grid gap-10 py-16 sm:py-24 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <p className={`text-xs uppercase tracking-[0.3em] ${muted}`}>Portfolio · {new Date().getFullYear()}</p>
            <h1 className="mt-6 font-serif text-6xl leading-[0.95] tracking-tight sm:text-8xl lg:text-9xl">
              {view.name}
            </h1>
            {view.headline && (
              <p className="mt-6 max-w-2xl font-serif text-2xl italic leading-snug sm:text-3xl">
                {view.headline}
              </p>
            )}
            {view.location && (
              <p className={`mt-6 inline-flex items-center gap-1.5 text-sm ${muted}`}>
                <MapPin className="h-4 w-4" /> {view.location}
              </p>
            )}
          </div>
          {view.avatar && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={view.avatar}
              alt={`Portrait of ${view.name}`}
              width={176}
              height={176}
              className="h-36 w-36 rounded-full object-cover grayscale sm:h-44 sm:w-44"
              style={{ boxShadow: `0 0 0 6px ${dark ? '#121110' : '#F6F3EC'}, 0 0 0 7px ${accent}` }}
            />
          )}
        </section>

        {/* Pull-quote bio */}
        {view.bio && (
          <section data-tpl-reveal className={`border-t ${rule} py-14`}>
            <blockquote className="relative max-w-4xl pl-10 font-serif text-2xl leading-relaxed sm:text-3xl">
              <span aria-hidden="true" className="absolute -left-1 -top-6 font-serif text-8xl leading-none" style={{ color: accent }}>
                “
              </span>
              {view.bio}
            </blockquote>
          </section>
        )}

        {/* Ruled stats */}
        {stats.length > 0 && (
          <section data-tpl-reveal className={`grid grid-cols-2 border-y ${rule} sm:grid-cols-4`}>
            {stats.map((s, i) => (
              <div key={s.label} className={`px-2 py-8 ${i > 0 ? `sm:border-l ${rule}` : ''}`}>
                <p className="font-serif text-5xl sm:text-6xl">{s.value.toLocaleString()}</p>
                <p className={`mt-2 text-xs uppercase tracking-[0.2em] ${muted}`}>{s.label}</p>
              </div>
            ))}
          </section>
        )}

        {/* Work index */}
        <section id="work" className="scroll-mt-20 py-20">
          <div className="flex items-baseline justify-between">
            <h2 className="font-serif text-4xl sm:text-5xl">Selected work</h2>
            <span className={`text-sm ${muted}`}>{view.projects.length} projects</span>
          </div>

          {view.projects.length === 0 ? (
            <p className={`mt-10 font-serif text-xl italic ${muted}`}>New work is on its way.</p>
          ) : (
            <ol className={`mt-10 border-t ${rule}`}>
              {view.projects.map((project, i) => (
                <li key={project.id} data-tpl-reveal className={`group relative border-b ${rule}`}>
                  <div className="grid gap-6 py-8 md:grid-cols-[4rem_1fr_15rem] md:items-start">
                    <span className={`font-serif text-2xl ${muted}`}>{String(i + 1).padStart(2, '0')}</span>
                    <div>
                      <h3 className="font-serif text-3xl leading-tight transition group-hover:italic sm:text-4xl">
                        {sanitizeText(project.title)}
                      </h3>
                      <p className={`mt-3 max-w-2xl text-base leading-relaxed ${dark ? 'text-white/75' : 'text-black/70'}`}>
                        {sanitizeText(project.description?.value)}
                      </p>
                      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                        {(project.tags || []).slice(0, 5).map((tag) => (
                          <span key={tag} className={`uppercase tracking-wider ${muted} text-xs`}>
                            {sanitizeText(tag)}
                          </span>
                        ))}
                        {(project.stars || 0) > 0 && <span className={`text-xs ${muted}`}>★ {project.stars}</span>}
                      </div>
                      <ProjectLinks
                        project={project}
                        onProjectClick={onProjectClick}
                        className="mt-4 flex gap-5 text-sm font-medium"
                        linkClassName="underline decoration-1 underline-offset-4 hover:decoration-2"
                        accent={accent}
                      />
                    </div>
                    {/* Cover slides in on hover (always visible on small screens) */}
                    <div className="overflow-hidden rounded-lg md:translate-x-4 md:opacity-0 md:transition md:duration-500 md:group-hover:translate-x-0 md:group-hover:opacity-100">
                      <ProjectCover seed={project.title} accent={accent} className="aspect-[5/3] w-full" />
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>

        {/* Languages + activity */}
        {(view.languages.length > 0 || view.stats.contributions > 0) && (
          <section data-tpl-reveal className={`grid gap-12 border-t ${rule} py-16 lg:grid-cols-2`}>
            {view.languages.length > 0 && (
              <div>
                <h2 className="font-serif text-3xl">Languages</h2>
                <div className="mt-6 flex h-3 overflow-hidden rounded-full" aria-hidden="true">
                  {view.languages.map((l, i) => (
                    <span key={l.name} style={{ width: `${l.pct}%`, background: accent, opacity: 1 - i * 0.15 }} />
                  ))}
                </div>
                <ul className="mt-5 grid grid-cols-2 gap-2 text-sm">
                  {view.languages.map((l) => (
                    <li key={l.name} className={`flex justify-between border-b border-dotted ${rule} pb-1`}>
                      <span>{l.name}</span>
                      <span className={muted}>{l.pct}%</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div>
              <h2 className="font-serif text-3xl">A year of commits</h2>
              <div className="mt-6">
                <ContributionHeatmap
                  totalContributions={portfolio.snapshot?.contributions?.totalContributions}
                  weeks={portfolio.snapshot?.contributions?.weeks}
                  accent={accent}
                  dark={dark}
                />
              </div>
            </div>
          </section>
        )}

        {/* Timeline */}
        {view.sections.length > 0 && (
          <section id="about" className={`scroll-mt-20 border-t ${rule} py-16`}>
            {view.sections.map((section) => (
              <div key={section.type} data-tpl-reveal className="grid gap-6 py-6 md:grid-cols-[14rem_1fr]">
                <h2 className="font-serif text-2xl italic">{sectionLabel(section.type)}</h2>
                <ul className="space-y-6">
                  {section.items.map((item) => (
                    <li key={item.id} className="grid gap-1 sm:grid-cols-[1fr_auto]">
                      <div>
                        <p className="text-lg font-semibold">{sanitizeText(item.title)}</p>
                        {item.subtitle && <p className={muted}>{sanitizeText(item.subtitle)}</p>}
                        {item.description && (
                          <p className={`mt-1 text-sm leading-relaxed ${dark ? 'text-white/70' : 'text-black/65'}`}>
                            {sanitizeText(item.description)}
                          </p>
                        )}
                      </div>
                      {item.period && <p className={`text-sm ${muted} sm:text-right`}>{sanitizeText(item.period)}</p>}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        )}

        {/* Contact */}
        <section id="contact" data-tpl-reveal className={`scroll-mt-20 border-t ${rule} py-20`}>
          <h2 className="font-serif text-5xl leading-tight sm:text-7xl">
            Let&rsquo;s <em style={{ color: accent }}>talk</em>.
          </h2>
          <ul className="mt-10 grid gap-3 sm:grid-cols-2">
            {view.links.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  target={link.kind === 'email' ? undefined : '_blank'}
                  rel="noreferrer"
                  className={`group flex items-center justify-between border-b ${rule} py-4 text-lg transition hover:pl-2`}
                >
                  {link.label}
                  <ArrowUpRight className="h-5 w-5 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className={`border-t ${rule} py-8 text-center text-xs ${muted}`}>
        <GeneratedNote />
      </footer>
    </div>
  );
}
