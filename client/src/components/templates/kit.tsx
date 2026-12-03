'use client';

import { useEffect, useMemo, useRef } from 'react';
import type {
  PortfolioData,
  PortfolioSection,
  ProjectItem,
  SectionType,
} from '@/types/portfolio';
import { safeUrl, sanitizeText } from '@/lib/sanitize';

/* ------------------------------------------------------------------ */
/* Data                                                                 */
/* ------------------------------------------------------------------ */

export interface TemplateProps {
  portfolio: PortfolioData;
  onProjectClick?: (project: ProjectItem) => void;
}

export interface LanguageShare {
  name: string;
  pct: number;
}

export interface ContactLink {
  label: string;
  href: string;
  kind: 'github' | 'email' | 'web' | 'link';
}

const SECTION_LABELS: Record<SectionType, string> = {
  EXPERIENCE: 'Experience',
  EDUCATION: 'Education',
  ACHIEVEMENT: 'Achievements',
  SKILLS: 'Skills',
  LINKS: 'Links',
};

export function sectionLabel(type: SectionType) {
  return SECTION_LABELS[type] || type;
}

/** Top languages by bytes as rounded percentages, the rest folded into "Other". */
export function languageShares(languages: Record<string, number> = {}, top = 5): LanguageShare[] {
  const entries = Object.entries(languages).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((sum, [, bytes]) => sum + bytes, 0);
  if (!total) return [];
  const shares = entries.slice(0, top).map(([name, bytes]) => ({
    name,
    pct: Math.round((bytes / total) * 100),
  }));
  const rest = entries.slice(top).reduce((sum, [, bytes]) => sum + bytes, 0);
  if (rest) shares.push({ name: 'Other', pct: Math.round((rest / total) * 100) });
  return shares.filter((s) => s.pct > 0);
}

/**
 * Everything a template needs, derived once: visible projects in the
 * creator's order, headline stats, skills and contact links. Templates stay
 * purely presentational.
 */
export function usePortfolioView(portfolio: PortfolioData) {
  return useMemo(() => {
    const projects = (portfolio.projects || [])
      .filter((p) => p.visible !== false && !p.isMissing)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    const profile = portfolio.snapshot?.profile || {};
    const languages = languageShares(portfolio.snapshot?.languages);

    const sections: PortfolioSection[] = (portfolio.sections || []).filter(
      (s) => s.type !== 'LINKS' && s.items?.length > 0
    );

    // Skills: what the creator typed, then languages, then project tags.
    const skillSection = (portfolio.sections || []).find((s) => s.type === 'SKILLS');
    const typedSkills = (skillSection?.items || []).flatMap((i) =>
      `${i.subtitle || ''},${i.description || ''}`.split(/[,|/]/)
    );
    const skills = Array.from(
      new Set(
        [...typedSkills, ...languages.map((l) => l.name), ...projects.flatMap((p) => p.tags || [])]
          .map((s) => sanitizeText(s).trim())
          .filter((s) => s && s !== 'Other' && s.length <= 28)
      )
    ).slice(0, 16);

    const links: ContactLink[] = [];
    if (portfolio.githubUsername) {
      links.push({
        label: `github.com/${sanitizeText(portfolio.githubUsername)}`,
        href: `https://github.com/${encodeURIComponent(portfolio.githubUsername)}`,
        kind: 'github',
      });
    }
    if (portfolio.contactEmail && /\S+@\S+/.test(portfolio.contactEmail)) {
      links.push({ label: sanitizeText(portfolio.contactEmail), href: `mailto:${portfolio.contactEmail}`, kind: 'email' });
    }
    const blog = safeUrl(profile.blog?.startsWith('http') ? profile.blog : profile.blog ? `https://${profile.blog}` : '');
    if (blog && !blog.includes('github.com')) {
      links.push({ label: blog.replace(/^https?:\/\//, '').replace(/\/$/, ''), href: blog, kind: 'web' });
    }
    for (const item of (portfolio.sections || []).find((s) => s.type === 'LINKS')?.items || []) {
      const href = safeUrl(item.url);
      if (href && !links.some((l) => l.href === href)) {
        links.push({ label: sanitizeText(item.title || item.subtitle || href), href, kind: 'link' });
      }
    }

    return {
      name: sanitizeText(portfolio.displayName || portfolio.githubUsername),
      headline: sanitizeText(portfolio.headline?.value),
      bio: sanitizeText(portfolio.bio?.value),
      avatar: safeUrl(portfolio.avatarUrl || profile.avatarUrl),
      location: sanitizeText(portfolio.location || profile.location),
      projects,
      featured: projects[0],
      stats: {
        stars: projects.reduce((sum, p) => sum + (p.stars || 0), 0),
        forks: projects.reduce((sum, p) => sum + (p.forks || 0), 0),
        followers: profile.followers || 0,
        repos: profile.publicRepos || projects.length,
        contributions: portfolio.snapshot?.contributions?.totalContributions || 0,
      },
      languages,
      skills,
      sections,
      links,
      resumeHref: portfolio.isPreview ? '' : `/u/${encodeURIComponent(portfolio.slug)}/resume.pdf`,
    };
  }, [portfolio]);
}

export type PortfolioView = ReturnType<typeof usePortfolioView>;

/* ------------------------------------------------------------------ */
/* Generated project cover art                                          */
/* ------------------------------------------------------------------ */

/** Small deterministic hash so the same repo always gets the same art. */
function hashString(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Rotate a hex colour's hue by `deg` degrees (keeps the accent family). */
function shiftHue(hex: string, deg: number) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  let r = (n >> 16) / 255;
  let g = ((n >> 8) & 255) / 255;
  let b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
  }
  h = (h * 60 + deg + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m2 = l - c / 2;
  [r, g, b] =
    h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  const toHex = (v: number) => Math.round((v + m2) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

const PATTERNS = ['orbits', 'grid', 'waves', 'shards'] as const;

/**
 * Every project gets unique cover art: a gradient in the creator's accent
 * family plus one of four SVG patterns, all chosen by hashing the repo name.
 * No image hosting, no network request, crisp at any size.
 */
export function ProjectCover({
  seed,
  accent,
  className = '',
  label,
}: {
  seed: string;
  accent: string;
  className?: string;
  label?: string;
}) {
  const h = hashString(seed || 'project');
  const id = `cover-${h.toString(36)}`;
  const from = shiftHue(accent, (h % 50) - 25);
  const to = shiftHue(accent, 140 + (h % 80));
  const pattern = PATTERNS[h % PATTERNS.length];
  const angle = h % 360;
  const initials = (seed || '?').replace(/[^a-z0-9]/gi, ' ').trim().split(/\s+|(?=[A-Z])/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('');

  return (
    <svg
      viewBox="0 0 400 240"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      role="img"
      aria-label={label || `Cover art for ${seed}`}
    >
      <defs>
        <linearGradient id={`${id}-g`} gradientTransform={`rotate(${angle} .5 .5)`}>
          <stop offset="0%" stopColor={from} />
          <stop offset="100%" stopColor={to} />
        </linearGradient>
        <radialGradient id={`${id}-glow`} cx="80%" cy="20%" r="70%">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="400" height="240" fill={`url(#${id}-g)`} />
      <g fill="none" stroke="#fff" strokeOpacity="0.22" strokeWidth="1.5">
        {pattern === 'orbits' &&
          Array.from({ length: 7 }).map((_, i) => (
            <circle key={i} cx={60 + (h % 280)} cy={40 + (h % 160)} r={30 + i * 34} />
          ))}
        {pattern === 'grid' &&
          Array.from({ length: 11 }).map((_, i) => (
            <g key={i}>
              <line x1={i * 40} y1="0" x2={i * 40 - 120} y2="240" />
              <line x1="0" y1={i * 24} x2="400" y2={i * 24 + 40} />
            </g>
          ))}
        {pattern === 'waves' &&
          Array.from({ length: 8 }).map((_, i) => (
            <path
              key={i}
              d={`M0 ${30 + i * 28} C 100 ${(h >> i) % 60 + i * 28}, 300 ${80 + i * 22}, 400 ${20 + i * 30}`}
            />
          ))}
        {pattern === 'shards' &&
          Array.from({ length: 6 }).map((_, i) => {
            const x = ((h >> (i * 3)) % 360) + 20;
            const y = ((h >> (i * 2)) % 200) + 20;
            return <polygon key={i} points={`${x},${y} ${x + 60},${y + 20} ${x + 20},${y + 70}`} />;
          })}
      </g>
      <rect width="400" height="240" fill={`url(#${id}-glow)`} />
      <text
        x="24"
        y="214"
        fill="#fff"
        fillOpacity="0.85"
        fontSize="44"
        fontWeight="800"
        fontFamily="system-ui, sans-serif"
        letterSpacing="-1"
      >
        {initials}
      </text>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Behaviour                                                            */
/* ------------------------------------------------------------------ */

/**
 * Adds `tpl-in` to every `[data-tpl-reveal]` inside the root when it scrolls
 * into view. Content is visible by default and only animates when JS runs.
 */
export function useTemplateReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root || !('IntersectionObserver' in window)) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const targets = Array.from(root.querySelectorAll<HTMLElement>('[data-tpl-reveal]'));
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('tpl-in');
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: '0px 0px -8% 0px' }
    );
    targets.forEach((el) => {
      el.classList.add('tpl-reveal');
      io.observe(el);
    });
    return () => io.disconnect();
  }, []);
  return ref;
}

/** Repo and demo links with click tracking, styled by the caller. */
export function ProjectLinks({
  project,
  onProjectClick,
  className = '',
  linkClassName = '',
  accent,
  labels = { repo: 'Source', live: 'Live demo' },
}: {
  project: ProjectItem;
  onProjectClick?: (project: ProjectItem) => void;
  className?: string;
  linkClassName?: string;
  accent?: string;
  labels?: { repo: string; live: string };
}) {
  const repo = safeUrl(project.repoUrl);
  const live = safeUrl(project.liveUrl);
  if (!repo && !live) return null;
  return (
    <div className={className}>
      {repo && (
        <a href={repo} target="_blank" rel="noreferrer" onClick={() => onProjectClick?.(project)} className={linkClassName}>
          {labels.repo}
        </a>
      )}
      {live && (
        <a
          href={live}
          target="_blank"
          rel="noreferrer"
          onClick={() => onProjectClick?.(project)}
          className={linkClassName}
          style={accent ? { color: accent } : undefined}
        >
          {labels.live} ↗
        </a>
      )}
    </div>
  );
}

export function GeneratedNote({ className = '' }: { className?: string }) {
  return <p className={className}>Generated from public GitHub data.</p>;
}

/** Pick black or white text for a solid accent background (WCAG contrast). */
export function readableOn(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return '#ffffff';
  const n = parseInt(m[1], 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.35 ? '#0b0b0b' : '#ffffff';
}
