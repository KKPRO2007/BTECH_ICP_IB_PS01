'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { AuthField, AuthShell } from '@/components/auth/AuthShell';
import { apiFetch, ApiClientError, setToken } from '@/lib/api';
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
    <AuthShell
      headline="Welcome"
      highlight="back."
      title="Sign in"
      subtitle="Manage, edit and sync your GitHub portfolio."
      githubLabel="Continue with GitHub"
      footer={
        <>
          New to GitFolio?{' '}
          <Link href="/signup" className="font-medium text-primary hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form method="post" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <AuthField id="login-email" label="Email" error={errors.email?.message}>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            {...register('email')}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'login-email-error' : undefined}
            placeholder="you@example.com"
            className="input-dark"
          />
        </AuthField>

        <AuthField id="login-password" label="Password" error={errors.password?.message}>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              {...register('password')}
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? 'login-password-error' : undefined}
              placeholder="••••••••"
              className="input-dark pr-11"
            />
            <button
              type="button"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-ink/50 hover:text-primary"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </AuthField>

        {serverError && (
          <div role="alert" className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-xs text-danger">
            {serverError}
          </div>
        )}

        <button type="submit" disabled={isSubmitting} className="btn-lime w-full">
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
          Sign in
        </button>
      </form>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-shell" />}>
      <LoginContent />
    </Suspense>
  );
}
