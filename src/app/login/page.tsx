'use client';

import { Camera, Lock, ShieldCheck, User } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';

import { useSite } from '@/components/SiteProvider';

interface SpotlightData {
  landscapeUrl: string | null;
  portraitUrl: string | null;
  title: string;
  description: string;
  copyright: string;
}

const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

function LoginPageClient() {
  const searchParams = useSearchParams();
  const { siteName } = useSite();

  const [isAdminMode, setIsAdminMode] = useState(false);
  const [userInput, setUserInput] = useState('');
  const [adminUsername, setAdminUsername] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [spotlight, setSpotlight] = useState<SpotlightData | null>(null);
  const [bgLoaded, setBgLoaded] = useState(false);

  const loadSpotlight = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/spotlight', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as SpotlightData;
      if (data.landscapeUrl || data.portraitUrl) {
        setBgLoaded(false);
        setSpotlight(data);
      }
    } catch {
      // keep fallback gradient
    }
  }, []);

  useEffect(() => {
    loadSpotlight();
    const timer = setInterval(loadSpotlight, SIX_HOURS_MS);
    return () => clearInterval(timer);
  }, [loadSpotlight]);

  useEffect(() => {
    const err = searchParams.get('error');
    if (err) {
      setError(decodeURIComponent(err));
    }
  }, [searchParams]);

  const redirectTarget = searchParams.get('redirect') || '/';

  async function handleUserSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/auth/invite-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'auto', input: userInput.trim() }),
      });
      const data = await res.json().catch(() => ({}));

      if (data.pending && data.redirectTo) {
        window.location.replace(data.redirectTo);
        return;
      }

      if (!res.ok) {
        setError(data.error || '登录失败');
        return;
      }

      window.location.replace(redirectTarget);
    } catch {
      setError('网络错误，请稍后重试');
    } finally {
      setLoading(false);
    }
  }

  async function handleAdminSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: adminUsername.trim(),
          password: adminPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.error || '登录失败');
        return;
      }

      window.location.replace(redirectTarget);
    } catch {
      setError('网络错误，请稍后重试');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className='relative min-h-[100dvh] flex flex-col justify-between overflow-hidden bg-slate-950 text-white select-none'>
      {/* Fallback deep atmospheric gradient */}
      <div
        aria-hidden='true'
        className='pointer-events-none fixed inset-0 bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950'
      />

      {/* Crisp Windows Spotlight wallpaper (landscape on desktop, portrait on mobile) */}
      {spotlight?.landscapeUrl && (
        <picture aria-hidden='true' className='pointer-events-none fixed inset-0'>
          {spotlight.portraitUrl && (
            <source media='(max-width: 767px)' srcSet={spotlight.portraitUrl} />
          )}
          <img
            src={spotlight.landscapeUrl}
            alt={spotlight.title || 'Spotlight'}
            onLoad={() => setBgLoaded(true)}
            className={`h-full w-full object-cover transition-opacity duration-700 motion-reduce:transition-none ${
              bgLoaded ? 'opacity-100' : 'opacity-0'
            }`}
          />
        </picture>
      )}

      {/* Subtle vignette for contrast without blurring the 4K photography */}
      <div
        aria-hidden='true'
        className='pointer-events-none fixed inset-0 bg-gradient-to-t from-black/65 via-black/25 to-black/45'
      />

      {/* Borderless top header */}
      <header className='relative z-10 flex items-center justify-between px-6 py-5 sm:px-10'>
        <div className='flex items-center gap-3'>
          <img
            src='/logo.png'
            alt={siteName}
            className='h-9 w-9 rounded-xl object-contain shadow-lg ring-1 ring-white/20'
          />
          <span className='text-lg font-bold tracking-tight text-white drop-shadow'>
            {siteName}
          </span>
        </div>
      </header>

      {/* Centered frosted-glass lock-screen card */}
      <main className='relative z-10 flex flex-1 items-center justify-center px-4 py-6'>
        <section className='w-full max-w-md rounded-3xl bg-slate-950/55 backdrop-blur-2xl p-8 sm:p-10 shadow-2xl border border-white/15'>
          <h1 className='text-3xl font-extrabold tracking-tight text-white text-center'>
            {isAdminMode ? '管理员登录' : `欢迎来到 ${siteName}`}
          </h1>
          <p className='mt-2 text-center text-sm text-slate-200/85'>
            {isAdminMode
              ? '使用站长或管理员账号密码登录后台'
              : '请输入你的专属用户名即可进入观影'}
          </p>

          {!isAdminMode ? (
            <form onSubmit={handleUserSubmit} className='mt-7 space-y-5'>
              <div>
                <label
                  htmlFor='login-user-input'
                  className='block text-sm font-medium text-slate-200 mb-2'
                >
                  专属用户名
                </label>
                <div className='relative'>
                  <User className='w-5 h-5 text-slate-300/80 absolute left-3.5 top-1/2 -translate-y-1/2' />
                  <input
                    id='login-user-input'
                    type='text'
                    required
                    autoComplete='username'
                    value={userInput}
                    onChange={(e) => setUserInput(e.target.value)}
                    placeholder='请输入你的专属用户名'
                    className='w-full rounded-xl border border-white/20 bg-white/10 pl-11 pr-4 py-3.5 text-base text-white placeholder:text-slate-300/60 outline-none transition-colors duration-200 focus:border-emerald-400 focus:bg-white/15 focus:ring-2 focus:ring-emerald-400/25'
                  />
                </div>
              </div>

              {error && (
                <p
                  role='alert'
                  className='rounded-xl bg-red-500/20 border border-red-400/40 px-4 py-2.5 text-sm text-red-100 text-center'
                >
                  {error}
                </p>
              )}

              <button
                type='submit'
                disabled={loading}
                className='w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.99] py-3.5 text-base font-semibold text-slate-950 shadow-lg shadow-emerald-500/25 transition-[background-color,transform] duration-200 disabled:opacity-60 motion-reduce:active:scale-100'
              >
                {loading ? '登录中...' : '立即登录'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleAdminSubmit} className='mt-7 space-y-4'>
              <div>
                <label
                  htmlFor='admin-username'
                  className='block text-sm font-medium text-slate-200 mb-1.5'
                >
                  管理员用户名
                </label>
                <div className='relative'>
                  <User className='w-5 h-5 text-slate-300/80 absolute left-3.5 top-1/2 -translate-y-1/2' />
                  <input
                    id='admin-username'
                    type='text'
                    required
                    autoComplete='username'
                    value={adminUsername}
                    onChange={(e) => setAdminUsername(e.target.value)}
                    placeholder='请输入管理员用户名'
                    className='w-full rounded-xl border border-white/20 bg-white/10 pl-11 pr-4 py-3 text-base text-white placeholder:text-slate-300/60 outline-none transition-colors duration-200 focus:border-emerald-400 focus:bg-white/15'
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor='admin-password'
                  className='block text-sm font-medium text-slate-200 mb-1.5'
                >
                  管理员密码
                </label>
                <div className='relative'>
                  <Lock className='w-5 h-5 text-slate-300/80 absolute left-3.5 top-1/2 -translate-y-1/2' />
                  <input
                    id='admin-password'
                    type='password'
                    required
                    autoComplete='current-password'
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder='请输入管理员密码'
                    className='w-full rounded-xl border border-white/20 bg-white/10 pl-11 pr-4 py-3 text-base text-white placeholder:text-slate-300/60 outline-none transition-colors duration-200 focus:border-emerald-400 focus:bg-white/15'
                  />
                </div>
              </div>

              {error && (
                <p
                  role='alert'
                  className='rounded-xl bg-red-500/20 border border-red-400/40 px-4 py-2.5 text-sm text-red-100 text-center'
                >
                  {error}
                </p>
              )}

              <button
                type='submit'
                disabled={loading}
                className='w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 py-3.5 text-base font-semibold text-slate-950 shadow-lg shadow-emerald-500/25 transition-colors duration-200 disabled:opacity-60'
              >
                {loading ? '登录中...' : '管理员登录'}
              </button>
            </form>
          )}

          <div className='mt-6 pt-5 border-t border-white/15 flex items-center justify-center'>
            <button
              type='button'
              onClick={() => {
                setIsAdminMode(!isAdminMode);
                setError(null);
              }}
              className='inline-flex items-center gap-1.5 text-sm font-medium text-slate-300 hover:text-white transition-colors duration-200'
            >
              <ShieldCheck className='w-4 h-4' />
              {isAdminMode ? '返回普通用户登录' : '管理员密码登录'}
            </button>
          </div>
        </section>
      </main>

      {/* Bottom Spotlight credit */}
      <footer className='relative z-10 flex flex-col sm:flex-row items-center justify-between gap-2 px-6 py-4 sm:px-10 text-sm text-white/75'>
        <div className='flex items-center gap-2 min-w-0'>
          {spotlight?.title && (
            <>
              <Camera className='w-4 h-4 shrink-0 text-white/70' />
              <span className='truncate'>
                {spotlight.title}
                {spotlight.copyright ? ` · ${spotlight.copyright}` : ''}
              </span>
            </>
          )}
        </div>
        <span className='shrink-0 text-white/60'>{siteName}</span>
      </footer>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className='min-h-[100dvh] bg-slate-950' />}>
      <LoginPageClient />
    </Suspense>
  );
}
