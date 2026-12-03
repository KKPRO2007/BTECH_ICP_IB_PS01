import { NextResponse } from 'next/server';

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1'
).replace(/\/+$/, '');

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const upstream = await fetch(
    `${API_BASE}/public/portfolios/${encodeURIComponent(slug)}/resume.pdf`,
    { cache: 'no-store' }
  );

  if (!upstream.ok) {
    return new NextResponse('Resume PDF not found', { status: upstream.status });
  }

  const buffer = await upstream.arrayBuffer();
  return new NextResponse(buffer, {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${slug}-resume.pdf"`,
    },
  });
}
