'use client';

import type { ReactNode } from 'react';
import { Github } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { FloatingCore } from '@/components/three';
import { getApiBaseUrl } from '@/lib/api';

type AuthShellProps = {
  /** Big uppercase line on the 3D side, with the lime part split out. */
  headline: string;
  highlight: string;
  title: string;
  subtitle: string;
  githubLabel: string;
  footer: ReactNode;
  children: ReactNode;
};

/** Split auth layout: 3D scene + headline on the left, form card on the right. */
export function AuthShell({
  headline,
  highlight,
  title,
  subtitle,
  githubLabel,
  footer,
  children,
}: AuthShellProps) {
  return (
    <div className="min-h-screen bg-shell text-ink">
      <Navbar />
      <main className="mx-auto grid min-h-[calc(100vh-61px)] max-w-[1400px] items-center gap-10 px-4 py-10 sm:px-6 lg:px-10 lg:grid-cols-2">
        <section className="relative hidden h-full min-h-[460px] overflow-hidden rounded-3xl border border-line bg-surface/60 lg:block">
          <div className="grid-backdrop absolute inset-0" />
          <FloatingCore className="absolute inset-0" />
          <h2 className="headline-display absolute bottom-8 left-8 right-8 text-6xl text-white">
            {headline} <span className="text-primary">{highlight}</span>
          </h2>
        </section>

        <section className="mx-auto w-full max-w-md animate-fade-up">
          <div className="glow-card p-7 sm:p-8">
            <h1 className="headline-display text-4xl text-white">{title}</h1>
            <p className="mt-2 text-sm text-ink/65">{subtitle}</p>

            <a
              href={`${getApiBaseUrl()}/auth/github`}
              className="btn-ghost mt-6 w-full"
            >
              <Github className="h-4 w-4" />
              {githubLabel}
            </a>

            <div className="my-5 flex items-center gap-3 font-mono text-[11px] uppercase tracking-widest text-ink/40">
              <span className="h-px flex-1 bg-line" />
              or email
              <span className="h-px flex-1 bg-line" />
            </div>

            {children}

            <p className="mt-6 text-center text-xs text-ink/60">{footer}</p>
          </div>
        </section>
      </main>
    </div>
  );
}

type FieldProps = {
  id: string;
  label: string;
  error?: string;
  children: ReactNode;
};

/** Label + control + error, wired together for screen readers. */
export function AuthField({ id, label, error, children }: FieldProps) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-medium text-ink/80">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
