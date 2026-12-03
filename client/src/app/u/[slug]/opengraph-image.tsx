import { ImageResponse } from 'next/og';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1'
).replace(/\/+$/, '');

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  let name = `@${slug}`;
  let headline = 'Developer Portfolio & ATS Resume';
  let template = 'GitFolio';

  try {
    const res = await fetch(
      `${API_BASE}/public/portfolios/${encodeURIComponent(slug)}`,
      { cache: 'no-store' }
    );
    if (res.ok) {
      const json = await res.json();
      const p = json?.data?.portfolio;
      if (p) {
        name = p.displayName || `@${p.githubUsername}`;
        headline = p.headline?.value || headline;
        template = `${String(p.templateId || 'minimal').toUpperCase()} TEMPLATE`;
      }
    }
  } catch {
    // fallback card values
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: 'linear-gradient(135deg, #0B0D12 0%, #151922 60%, #1E1B4B 100%)',
          color: '#E6E8EE',
          padding: '64px',
          fontFamily: 'sans-serif',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span
            style={{
              fontSize: 24,
              fontWeight: 700,
              color: '#A3E635',
            }}
          >
            GitFolio · /u/{slug}
          </span>
          <span
            style={{
              fontSize: 18,
              color: '#818CF8',
              border: '1px solid rgba(129,140,248,0.4)',
              padding: '6px 14px',
              borderRadius: 999,
            }}
          >
            {template}
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ fontSize: 64, fontWeight: 800, color: '#FFFFFF' }}>
            {name}
          </div>
          <div style={{ fontSize: 30, color: '#CBD5E1' }}>{headline}</div>
        </div>

        <div style={{ fontSize: 20, color: '#94A3B8' }}>
          Generated from public GitHub data
        </div>
      </div>
    ),
    { ...size }
  );
}
