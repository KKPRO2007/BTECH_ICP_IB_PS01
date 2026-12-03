'use client';

import dynamic from 'next/dynamic';

/**
 * WebGL scenes are loaded lazily and only in the browser (ssr:false), so the
 * page HTML and first paint never wait for three.js. Until the chunk arrives a
 * static CSS fallback with the same silhouette is shown.
 */
function SkylineFallback() {
  return (
    <div className="flex h-full w-full items-end justify-center gap-1 pb-16 opacity-60">
      {Array.from({ length: 26 }).map((_, i) => (
        <span
          key={i}
          className="w-2 rounded-sm bg-primary/40"
          style={{ height: `${20 + ((i * 37) % 70)}px` }}
        />
      ))}
    </div>
  );
}

export const ContributionSkyline = dynamic(() => import('./ContributionSkyline'), {
  ssr: false,
  loading: () => <SkylineFallback />,
});

export const FloatingCore = dynamic(() => import('./FloatingCore'), {
  ssr: false,
  loading: () => (
    <div className="mx-auto mt-24 h-40 w-40 animate-pulse-glow rounded-full border border-primary/30" />
  ),
});
