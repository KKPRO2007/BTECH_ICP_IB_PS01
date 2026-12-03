'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Github, Loader2 } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import {
  apiFetch,
  ApiClientError,
  getApiBaseUrl,
  setToken,
} from '@/lib/api';
import type { UserProfile } from '@/types/portfolio';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginValues = z.infer<typeof loginSchema>;

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');

  // Capture GitHub OAuth callback token if redirected from /api/v1/auth/github/callback
  useEffect(() => {
    const token = searchParams.get('token');
    const ghUser = searchParams.get('githubUsername');
    if (token) {
      setToken(token);
      if (ghUser) {
        router.replace(`/app/generate?username=${encodeURIComponent(ghUser)}`);
      } else {
        router.replace('/app');
      }
    }
  }, [searchParams, router]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  });

  async function onSubmit(values: LoginValues) {
    setServerError('');
    try {
      const data = await apiFetch<{ user: UserProfile; accessToken: string }>(
        '/auth/login',
        {
          method: 'POST',
          auth: false,
          body: JSON.stringify(values),
        }
      );
      setToken(data.accessToken);
      router.push(data.user.role === 'ADMIN' ? '/admin' : '/app');
    } catch (err) {
      setServerError(
        err instanceof ApiClientError ? err.message : 'Login failed.'
      );
    }
  }

  return (
    <div className="min-h-screen bg-shell text-ink">
      <Navbar />
      <main className="mx-auto flex max-w-md flex-col justify-center px-4 py-14">
        <div className="rounded-2xl border border-white/10 bg-surface p-7 shadow-xl">
          <h1 className="text-2xl font-bold text-white">Welcome back</h1>
          <p className="mt-1 text-sm text-ink/65">
            Sign in to manage, edit, and sync your GitHub portfolio.
          </p>

          <a
            href={`${getApiBaseUrl()}/auth/github`}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-shell px-4 py-2.5 text-sm font-medium text-white transition hover:border-primary"
          >
            <Github className="h-4 w-4" />
            Continue with GitHub
          </a>

          <div className="my-5 flex items-center gap-3 text-xs text-ink/40">
            <span className="h-px flex-1 bg-white/10" />
            OR EMAIL
            <span className="h-px flex-1 bg-white/10" />
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink/80">
                Email
              </label>
              <input
                type="email"
                {...register('email')}
                placeholder="kkpro@demo.com"
                className="w-full rounded-xl border border-white/15 bg-shell px-3.5 py-2.5 text-sm text-white focus:border-primary focus:outline-none"
              />
              {errors.email && (
                <p className="mt-1 text-xs text-danger">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-ink/80">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  {...register('password')}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-white/15 bg-shell px-3.5 py-2.5 pr-10 text-sm text-white focus:border-primary focus:outline-none"
                />
                <button
                  type="button"
                  aria-label="Toggle password visibility"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-2.5 text-ink/50 hover:text-white"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {errors.password && (
                <p className="mt-1 text-xs text-danger">
                  {errors.password.message}
                </p>
              )}
            </div>

            {serverError && (
              <div className="rounded-lg border border-danger/40 bg-danger/10 p-3 text-xs text-danger">
                {serverError}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-sm font-semibold text-primary-ink hover:bg-primary/90 disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Sign In
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-ink/60">
            New to GitFolio?{' '}
            <Link href="/signup" className="text-accent hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-shell" />}>
      <LoginContent />
    </Suspense>
  );
}
