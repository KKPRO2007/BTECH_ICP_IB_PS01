import type { PortfolioData, ProjectItem } from '@/types/portfolio';

function escapeHtml(value: string | number | undefined | null): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeWebUrl(value: string | undefined): string {
  if (!value) return '';
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:'
      ? url.href
      : '';
  } catch {
    return '';
  }
}

function renderProject(project: ProjectItem, accent: string): string {
  const links = [
    project.repoUrl && safeWebUrl(project.repoUrl)
      ? `<a href="${escapeHtml(safeWebUrl(project.repoUrl))}" target="_blank" rel="noopener noreferrer">Source</a>`
      : '',
    project.liveUrl && safeWebUrl(project.liveUrl)
      ? `<a href="${escapeHtml(safeWebUrl(project.liveUrl))}" target="_blank" rel="noopener noreferrer">Live demo</a>`
      : '',
  ]
    .filter(Boolean)
    .join('');
  const tags = (project.tags || [])
    .map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`)
    .join('');

  return `<article class="project">
    <div class="project-heading">
      <h3>${escapeHtml(project.title)}</h3>
      <span class="stats">★ ${escapeHtml(project.stars || 0)} · Forks ${escapeHtml(project.forks || 0)}</span>
    </div>
    <p>${escapeHtml(project.description?.value)}</p>
    <div class="tags">${tags}</div>
    <nav class="project-links" aria-label="Project links" style="--accent:${accent}">${links}</nav>
  </article>`;
}

export function buildStaticPortfolioHtml(portfolio: PortfolioData): string {
  const accent = /^#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i.test(
    portfolio.theme?.accent || ''
  )
    ? portfolio.theme.accent
    : '#4F46E5';
  const mode = portfolio.theme?.mode === 'light' ? 'light' : 'dark';
  const template = ['minimal', 'bento', 'terminal'].includes(
    portfolio.templateId
  )
    ? portfolio.templateId
    : 'minimal';
  const name = portfolio.displayName || portfolio.githubUsername;
  const headline = portfolio.headline?.value || '';
  const avatar = safeWebUrl(portfolio.avatarUrl);
  const githubUrl = portfolio.githubUsername
    ? `https://github.com/${encodeURIComponent(portfolio.githubUsername)}`
    : '';
  const projects = (portfolio.projects || [])
    .filter((project) => project.visible !== false && !project.isMissing)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((project) => renderProject(project, accent))
    .join('');
  const sections = (portfolio.sections || [])
    .filter((section) => section.items?.length)
    .map(
      (section) => `<section class="section">
        <h2>${escapeHtml(section.type.toLowerCase())}</h2>
        <div class="section-items">${section.items
          .map((item) => {
            const url = safeWebUrl(item.url);
            return `<article class="section-item">
              <h3>${escapeHtml(item.title)}</h3>
              ${item.period ? `<span class="period">${escapeHtml(item.period)}</span>` : ''}
              ${item.subtitle ? `<p>${escapeHtml(item.subtitle)}</p>` : ''}
              ${item.description ? `<p>${escapeHtml(item.description)}</p>` : ''}
              ${url ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">Learn more</a>` : ''}
            </article>`;
          })
          .join('')}</div>
      </section>`
    )
    .join('');
  const languages = Object.entries(portfolio.snapshot?.languages || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([language]) => `<span class="tag">${escapeHtml(language)}</span>`)
    .join('');
  const email =
    portfolio.contactEmail &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(portfolio.contactEmail)
      ? portfolio.contactEmail
      : '';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${escapeHtml(headline || portfolio.bio?.value)}">
  <title>${escapeHtml(name)} | Portfolio</title>
  <style>
    :root{color-scheme:${mode};--accent:${accent};--bg:${mode === 'dark' ? '#0b1020' : '#f7f8fc'};--surface:${mode === 'dark' ? '#141b2d' : '#fff'};--text:${mode === 'dark' ? '#eef2ff' : '#172033'};--muted:${mode === 'dark' ? '#a8b1c5' : '#586174'}}
    *{box-sizing:border-box}body{margin:0;background:var(--bg);background-image:radial-gradient(ellipse at 12% 12%,color-mix(in srgb,var(--accent) 16%,transparent),transparent 58%),radial-gradient(ellipse at 88% 75%,rgb(14 165 233 / 9%),transparent 52%);background-size:150% 150%;animation:portfolio-ambient-drift 24s ease-in-out infinite alternate;color:var(--text);font:16px/1.65 ${template === 'terminal' ? 'ui-monospace,SFMono-Regular,Consolas,monospace' : 'Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif'}}
    a{color:var(--accent);text-decoration:none}a:hover{text-decoration:underline}.page{width:min(100% - 32px,960px);margin:0 auto;padding:56px 0}
    .hero{display:flex;align-items:center;gap:24px;padding-bottom:32px;border-bottom:1px solid color-mix(in srgb,var(--muted) 24%,transparent)}.avatar{width:96px;height:96px;border-radius:${template === 'bento' ? '22px' : '50%'};object-fit:cover;border:2px solid var(--accent)}
    h1{font-size:clamp(2rem,6vw,3.3rem);line-height:1.1;margin:0}.headline{color:var(--accent);font-weight:600;margin:.55rem 0}.meta,.muted{color:var(--muted)}.meta{display:flex;flex-wrap:wrap;gap:14px;font-size:.9rem}.bio{max-width:720px;color:var(--muted);margin:24px 0 0}
    .section{margin-top:42px}.section h2{font-size:1.35rem;margin:0 0 16px}.projects,.section-items{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:16px}
    .project,.section-item{background:var(--surface);border:1px solid color-mix(in srgb,var(--muted) 22%,transparent);border-radius:${template === 'bento' ? '18px' : '12px'};padding:20px}.project h3,.section-item h3{margin:0;font-size:1.05rem}.project-heading{display:flex;justify-content:space-between;gap:12px;align-items:baseline}.stats,.period{color:var(--muted);font-size:.8rem;white-space:nowrap}.project p,.section-item p{color:var(--muted);margin:12px 0}
    .tags{display:flex;flex-wrap:wrap;gap:7px;margin:12px 0}.tag{border:1px solid color-mix(in srgb,var(--accent) 45%,transparent);color:var(--accent);border-radius:999px;padding:2px 9px;font-size:.78rem}.project-links{display:flex;gap:14px;margin-top:16px;font-size:.9rem}
    .section-item a{font-size:.9rem}.contact{display:flex;gap:14px;flex-wrap:wrap;margin-top:14px}.empty{color:var(--muted)}footer{margin-top:48px;padding-top:18px;border-top:1px solid color-mix(in srgb,var(--muted) 24%,transparent);text-align:center;color:var(--muted);font-size:.8rem}
    @keyframes portfolio-ambient-drift{from{background-position:0% 0%}to{background-position:100% 100%}}
    @media(max-width:560px){.page{padding:32px 0}.hero{align-items:flex-start;flex-direction:column}.avatar{width:76px;height:76px}.project-heading{align-items:flex-start;flex-direction:column;gap:2px}}
    @media(prefers-reduced-motion:reduce){body{animation:none;background-position:50% 50%}}
    @media print{body{--bg:#fff;--surface:#fff;--text:#111;--muted:#444;color-scheme:light;animation:none;background-image:none}.page{width:100%;padding:0}.project,.section-item{break-inside:avoid}}
  </style>
</head>
<body>
  <main class="page" data-template="${template}">
    <header>
      <div class="hero">
        ${avatar ? `<img class="avatar" src="${escapeHtml(avatar)}" alt="${escapeHtml(name)}">` : ''}
        <div><h1>${escapeHtml(name)}</h1><p class="headline">${escapeHtml(headline)}</p>
          <div class="meta">${portfolio.location ? `<span>${escapeHtml(portfolio.location)}</span>` : ''}${portfolio.githubUsername ? `<a href="${escapeHtml(githubUrl)}" target="_blank" rel="noopener noreferrer">@${escapeHtml(portfolio.githubUsername)}</a>` : ''}</div>
          <div class="contact">${email ? `<a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a>` : ''}</div>
        </div>
      </div>
      ${portfolio.bio?.value ? `<p class="bio">${escapeHtml(portfolio.bio.value)}</p>` : ''}
    </header>
    <section class="section"><h2>Featured projects</h2>
      ${projects ? `<div class="projects">${projects}</div>` : '<p class="empty">No featured projects yet.</p>'}
    </section>
    ${languages ? `<section class="section"><h2>Technologies</h2><div class="tags">${languages}</div></section>` : ''}
    ${sections}
    <footer>Generated from public GitHub data.</footer>
  </main>
</body>
</html>`;
}

export async function createPortfolioZip(portfolio: PortfolioData): Promise<Blob> {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  zip.file('index.html', buildStaticPortfolioHtml(portfolio));
  zip.file(
    'README.txt',
    `Static portfolio for ${portfolio.displayName || portfolio.githubUsername}

Open index.html in a browser to preview this export. The page has no application runtime or API dependency.
To publish it, upload index.html to a static hosting provider such as GitHub Pages, Netlify, or Cloudflare Pages.
Avatar images and project links still point to their original public URLs and require an internet connection.
`
  );
  return zip.generateAsync({ type: 'blob' });
}
