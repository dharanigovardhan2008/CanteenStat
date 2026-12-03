import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, ChefHat, KeyRound, Mail, ShieldCheck, Sparkles, Store } from 'lucide-react';
import { useCanteen } from '../context/CanteenContext';
import { SegmentedControl } from '../components/GlassUI';

export function AuthPage() {
  const {
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    sendPasswordReset,
    launchDemoWorkspace,
  } = useCanteen();

  const [mode, setMode] = useState<'login' | 'signup' | 'reset'>('login');
  const [canteenName, setCanteenName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await signInWithEmail(email, password);
      } else if (mode === 'signup') {
        await signUpWithEmail(canteenName, email, password);
      } else {
        await sendPasswordReset(email);
        setNotice('Reset link sent if an account exists for that email.');
      }
    } catch (err: any) {
      setError(err?.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Editorial Intro Card */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="lg:col-span-6 glass-surface rounded-[28px] p-8 sm:p-10 flex flex-col justify-between"
        >
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0A84FF]">
              <ChefHat className="h-4 w-4" strokeWidth={1.75} />
              College Canteen Operating System
            </div>
            <h1 className="mt-4 text-4xl sm:text-[42px] font-bold tracking-[-0.02em] leading-[1.1] text-[#1D1D1F] dark:text-[#F5F5F7] text-balance">
              CanteenStat
            </h1>
            <p className="mt-4 text-base text-[#6E6E73] dark:text-[#A1A1A6] leading-relaxed">
              Fast touch POS billing, automatic end-of-day waste accounting, and censored-demand
              R forecasting built specifically for campus kitchens.
            </p>
          </div>

          <div className="mt-8 space-y-4 border-t border-black/[0.06] dark:border-white/[0.08] pt-6">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0A84FF]/12 text-[#0A84FF]">
                <Store className="h-4 w-4" strokeWidth={1.75} />
              </div>
              <div>
                <div className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Daily Fresh vs. Carry-Forward Stock
                </div>
                <p className="text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
                  Freshly prepared items auto-record remaining waste at close. Packaged stock carries forward with reorder alerts.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#30D158]/14 text-[#1A7F37] dark:text-[#30D158]">
                <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />
              </div>
              <div>
                <div className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Censored Demand R Forecasting
                </div>
                <p className="text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
                  Early sell-out timestamps prevent under-predicting tomorrow’s recommended kitchen production.
                </p>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Right Auth Card */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="lg:col-span-6 glass-surface rounded-[28px] p-8 sm:p-10 flex flex-col justify-center"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
              {mode === 'login' ? 'Welcome back' : mode === 'signup' ? 'Create canteen' : 'Reset password'}
            </h2>
            <SegmentedControl
              ariaLabel="Authentication mode"
              value={mode}
              onChange={(v) => {
                setMode(v);
                setError(null);
                setNotice(null);
              }}
              options={[
                { value: 'login', label: 'Sign in' },
                { value: 'signup', label: 'Sign up' },
              ]}
            />
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'signup' && (
              <div>
                <label
                  htmlFor="auth-canteen-name"
                  className="block text-xs font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1.5 pl-2"
                >
                  Canteen Name
                </label>
                <input
                  id="auth-canteen-name"
                  type="text"
                  required
                  value={canteenName}
                  onChange={(e) => setCanteenName(e.target.value)}
                  placeholder="e.g., Central Science Block Canteen"
                  className="w-full min-h-[44px] rounded-full bg-white/75 dark:bg-[#1C1C1E]/80 border border-black/10 dark:border-white/10 px-5 text-sm text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#A1A1A6] focus:outline-none focus:ring-2 focus:ring-[#0A84FF]"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-medium text-[#6E6E73] dark:text-[#A1A1A6] mb-1.5 pl-2"
              >
                Email Address
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-[#A1A1A6] absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@college.edu"
                  className="w-full min-h-[44px] rounded-full bg-white/75 dark:bg-[#1C1C1E]/80 border border-black/10 dark:border-white/10 pl-11 pr-5 text-sm text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#A1A1A6] focus:outline-none focus:ring-2 focus:ring-[#0A84FF]"
                />
              </div>
            </div>

            {mode !== 'reset' && (
              <div>
                <div className="flex items-center justify-between mb-1.5 px-2">
                  <label
                    htmlFor="auth-password"
                    className="text-xs font-medium text-[#6E6E73] dark:text-[#A1A1A6]"
                  >
                    Password
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('reset');
                        setError(null);
                      }}
                      className="text-xs font-medium text-[#0A84FF] hover:underline"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <KeyRound className="h-4 w-4 text-[#A1A1A6] absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full min-h-[44px] rounded-full bg-white/75 dark:bg-[#1C1C1E]/80 border border-black/10 dark:border-white/10 pl-11 pr-5 text-sm text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#A1A1A6] focus:outline-none focus:ring-2 focus:ring-[#0A84FF]"
                  />
                </div>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-[20px] bg-[#FF453A]/12 border border-[#FF453A]/25 px-4 py-3 text-xs text-[#B42318] dark:text-[#FF6961]"
              >
                {error}
              </div>
            )}

            {notice && (
              <div className="rounded-[20px] bg-[#30D158]/12 border border-[#30D158]/25 px-4 py-3 text-xs text-[#1A7F37] dark:text-[#30D158]">
                {notice}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full bg-[#0A84FF] px-6 text-sm font-medium text-white shadow-[0_8px_22px_rgba(10,132,255,0.28)] transition hover:bg-[#0071E3] active:scale-[0.97] disabled:opacity-60"
            >
              {submitting
                ? 'Please wait...'
                : mode === 'login'
                  ? 'Sign in'
                  : mode === 'signup'
                    ? 'Create Canteen Account'
                    : 'Send Reset Email'}
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </form>

          {mode === 'reset' && (
            <button
              type="button"
              onClick={() => setMode('login')}
              className="mt-3 text-xs font-medium text-[#0A84FF] hover:underline self-center"
            >
              Back to Sign in
            </button>
          )}

          <div className="my-5 flex items-center gap-3 text-xs text-[#A1A1A6]">
            <div className="h-px flex-1 bg-black/10 dark:bg-white/10" />
            <span>or</span>
            <div className="h-px flex-1 bg-black/10 dark:bg-white/10" />
          </div>

          <div className="space-y-3">
            <button
              type="button"
              onClick={() => signInWithGoogle()}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2.5 rounded-full bg-white/85 dark:bg-white/[0.1] border border-black/10 dark:border-white/15 px-5 text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] transition hover:bg-white dark:hover:bg-white/[0.15] active:scale-[0.97]"
            >
              Continue with Google (Cloud Sync)
            </button>

            <button
              type="button"
              onClick={() => launchDemoWorkspace()}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full bg-[#30D158]/16 border border-[#30D158]/30 px-5 text-sm font-semibold text-[#1A7F37] dark:text-[#30D158] transition hover:bg-[#30D158]/24 active:scale-[0.97]"
            >
              <Sparkles className="h-4 w-4" strokeWidth={1.75} />
              Launch Demo Canteen (45 Days Seeded)
            </button>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
