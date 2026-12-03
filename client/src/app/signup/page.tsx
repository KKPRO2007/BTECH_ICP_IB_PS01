'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { AuthField, AuthShell } from '@/components/auth/AuthShell';
import { apiFetch, ApiClientError, setToken } from '@/lib/api';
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
      router.push(
        claimedUsername
          ? `/app/generate?username=${encodeURIComponent(claimedUsername)}`
          : '/app/generate'
      );
    } catch (err) {
      setServerError(
        err instanceof ApiClientError ? err.message : 'Registration failed.'
      );
    }
  }

  return (
    <AuthShell
      headline="Ship your"
      highlight="portfolio."
      title="Create account"
      subtitle={
        claimedUsername
          ? `Sign up to claim and customise @${claimedUsername}'s portfolio.`
          : 'Generate, customise and publish your GitHub portfolio.'
      }
      githubLabel="Sign up with GitHub"
      footer={
        <>
          Already have an account?{' '}
          <Link href="/login" className="font-medium text-primary hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form method="post" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <AuthField id="signup-name" label="Full name" error={errors.name?.message}>
          <input
            id="signup-name"
            type="text"
            autoComplete="name"
            {...register('name')}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? 'signup-name-error' : undefined}
            placeholder="Your name"
            className="input-dark"
          />
        </AuthField>

        <AuthField id="signup-email" label="Email" error={errors.email?.message}>
          <input
            id="signup-email"
            type="email"
            autoComplete="email"
            {...register('email')}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'signup-email-error' : undefined}
            placeholder="you@example.com"
            className="input-dark"
          />
        </AuthField>

        <AuthField id="signup-password" label="Password" error={errors.password?.message}>
          <div className="relative">
            <input
              id="signup-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              {...register('password')}
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? 'signup-password-error' : undefined}
              placeholder="Min. 6 characters"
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
          Create account
        </button>
      </form>
    </AuthShell>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-shell" />}>
      <SignupContent />
    </Suspense>
  );
}
