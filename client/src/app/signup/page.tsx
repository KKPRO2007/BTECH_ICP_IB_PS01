'use client';

import { Suspense, useState } from 'react';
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

const signupSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type SignupValues = z.infer<typeof signupSchema>;

function SignupContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const claimedUsername = searchParams.get('username') || '';
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
  });

  async function onSubmit(values: SignupValues) {
    setServerError('');
    try {
      const data = await apiFetch<{ user: UserProfile; accessToken: string }>(
        '/auth/register',
        {
          method: 'POST',
          auth: false,
          body: JSON.stringify(values),
        }
      );
      setToken(data.accessToken);
      if (claimedUsername) {
        router.push(
          `/app/generate?username=${encodeURIComponent(claimedUsername)}`
        );
      } else {
        router.push('/app/generate');
      }
    } catch (err) {
      setServerError(
        err instanceof ApiClientError ? err.message : 'Registration failed.'
      );
    }
  }

  return (
    <div className="min-h-screen bg-shell text-ink">
      <Navbar />
      <main className="mx-auto flex max-w-md flex-col justify-center px-4 py-14">
        <div className="rounded-2xl border border-white/10 bg-surface p-7 shadow-xl">
          <h1 className="text-2xl font-bold text-white">Create your account</h1>
          <p className="mt-1 text-sm text-ink/65">
            {claimedUsername
              ? `Sign up to claim and customize @${claimedUsername}'s portfolio.`
              : 'Generate, customize, and publish your GitHub portfolio.'}
          </p>

          <a
            href={`${getApiBaseUrl()}/auth/github`}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-shell px-4 py-2.5 text-sm font-medium text-white transition hover:border-primary"
          >
            <Github className="h-4 w-4" />
            Sign up with GitHub
          </a>

          <div className="my-5 flex items-center gap-3 text-xs text-ink/40">
            <span className="h-px flex-1 bg-white/10" />
            OR EMAIL
            <span className="h-px flex-1 bg-white/10" />
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink/80">
                Full Name
              </label>
              <input
                type="text"
                {...register('name')}
                placeholder="Krishna Koushik"
                className="w-full rounded-xl border border-white/15 bg-shell px-3.5 py-2.5 text-sm text-white focus:border-primary focus:outline-none"
              />
              {errors.name && (
                <p className="mt-1 text-xs text-danger">{errors.name.message}</p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-ink/80">
                Email
              </label>
              <input
                type="email"
                {...register('email')}
                placeholder="you@example.com"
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
                  placeholder="Min. 6 characters"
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
              Create Account
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-ink/60">
            Already have an account?{' '}
            <Link href="/login" className="text-accent hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-shell" />}>
      <SignupContent />
    </Suspense>
  );
}
