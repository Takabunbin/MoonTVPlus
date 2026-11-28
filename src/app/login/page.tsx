'use client';

import { KeyRound, Lock, ShieldCheck, User } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';

import { useSite } from '@/components/SiteProvider';
import { ThemeToggle } from '@/components/ThemeToggle';

type LoginTab = 'username' | 'activate' | 'admin';

function LoginPageClient() {
  const searchParams = useSearchParams();
  const { siteName } = useSite();

  const [tab, setTab] = useState<LoginTab>('username');
  const [username, setUsername] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [adminUsername, setAdminUsername] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const err = searchParams.get('error');
    if (err) {
      setError(decodeURIComponent(err));
    }
  }, [searchParams]);

  const redirectTarget = searchParams.get('redirect') || '/';

  async function handleInviteOrUsernameSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const payload =
        tab === 'activate'
          ? { mode: 'activate', code: inviteCode.trim() }
          : { mode: 'username', username: username.trim() };

      const res = await fetch('/api/auth/invite-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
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
    <div className='relative min-h-[100dvh] flex flex-col justify-between overflow-hidden bg-slate-950 text-slate-900 dark:text-slate-100'>
      {/* Full-bleed cinema stage using repository screenshot asset */}
      <div
        aria-hidden='true'
        className='pointer-events-none fixed inset-0 bg-cover bg-center scale-105 opacity-35 dark:opacity-30 blur-[2px] motion-reduce:scale-100'
        style={{ backgroundImage: "url('/screenshot1.png')" }}
      />
      <div
        aria-hidden='true'
        className='pointer-events-none fixed inset-0 bg-gradient-to-br from-slate-950/90 via-slate-900/80 to-emerald-950/85'
      />

      {/* Borderless top header */}
      <header className='relative z-10 flex items-center justify-between px-6 py-5 sm:px-10'>
        <div className='flex items-center gap-3'>
          <img
            src='/logo.png'
            alt={siteName}
            className='h-9 w-9 rounded-xl object-contain shadow-md'
          />
          <span className='text-lg font-bold tracking-tight text-white'>
            {siteName}
          </span>
        </div>
        <ThemeToggle />
      </header>

      {/* Main centered access surface */}
      <main className='relative z-10 flex flex-1 items-center justify-center px-4 py-8'>
        <section className='w-full max-w-md rounded-3xl bg-white/95 dark:bg-zinc-900/92 backdrop-blur-xl p-8 sm:p-10 shadow-2xl border border-white/20 dark:border-zinc-700/60'>
          <h1 className='text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white text-center'>
            {tab === 'admin'
              ? '管理员登录'
              : tab === 'activate'
                ? '激活你的账号'
                : `欢迎来到 ${siteName}`}
          </h1>
          <p className='mt-2 text-center text-sm text-slate-600 dark:text-slate-400'>
            {tab === 'username'
              ? '输入你的专属用户名即可进入观影'
              : tab === 'activate'
                ? '输入管理员发放的访问码，自动创建你的专属账号'
                : '使用站长或管理员账号密码登录后台'}
          </p>

          {tab !== 'admin' && (
            <div
              role='tablist'
              aria-label='登录方式'
              className='mt-6 grid grid-cols-2 rounded-xl bg-slate-100 dark:bg-zinc-800/90 p-1'
            >
              <button
                type='button'
                role='tab'
                aria-selected={tab === 'username'}
                onClick={() => {
                  setTab('username');
                  setError(null);
                }}
                className={`rounded-lg py-2.5 text-sm font-semibold transition-colors duration-200 ${
                  tab === 'username'
                    ? 'bg-white dark:bg-zinc-700 text-emerald-700 dark:text-emerald-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                用户名登录
              </button>
              <button
                type='button'
                role='tab'
                aria-selected={tab === 'activate'}
                onClick={() => {
                  setTab('activate');
                  setError(null);
                }}
                className={`rounded-lg py-2.5 text-sm font-semibold transition-colors duration-200 ${
                  tab === 'activate'
                    ? 'bg-white dark:bg-zinc-700 text-emerald-700 dark:text-emerald-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                访问码激活
              </button>
            </div>
          )}

          {tab !== 'admin' ? (
            <form onSubmit={handleInviteOrUsernameSubmit} className='mt-6 space-y-5'>
              {tab === 'username' ? (
                <div>
                  <label
                    htmlFor='login-username'
                    className='block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2'
                  >
                    用户名
                  </label>
                  <div className='relative'>
                    <User className='w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2' />
                    <input
                      id='login-username'
                      type='text'
                      required
                      autoComplete='username'
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder='中文、英文或数字用户名'
                      className='w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 pl-11 pr-4 py-3 text-base text-slate-900 dark:text-slate-100 outline-none transition-colors duration-200 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20'
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label
                    htmlFor='login-invite-code'
                    className='block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2'
                  >
                    专属访问码
                  </label>
                  <div className='relative'>
                    <KeyRound className='w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2' />
                    <input
                      id='login-invite-code'
                      type='text'
                      required
                      value={inviteCode}
                      onChange={(e) => setInviteCode(e.target.value)}
                      placeholder='例如 MTV-XXXX-XXXX'
                      className='w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 pl-11 pr-4 py-3 text-base text-slate-900 dark:text-slate-100 uppercase tracking-wider outline-none transition-colors duration-200 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20'
                    />
                  </div>
                </div>
              )}

              {error && (
                <p
                  role='alert'
                  className='rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/60 px-4 py-2.5 text-sm text-red-700 dark:text-red-300 text-center'
                >
                  {error}
                </p>
              )}

              <button
                type='submit'
                disabled={loading}
                className='w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] py-3.5 text-base font-semibold text-white shadow-lg shadow-emerald-600/20 transition-[background-color,transform] duration-200 disabled:opacity-60 motion-reduce:active:scale-100'
              >
                {loading
                  ? '处理中...'
                  : tab === 'activate'
                    ? '激活并登录'
                    : '立即登录'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleAdminSubmit} className='mt-6 space-y-4'>
              <div>
                <label
                  htmlFor='admin-username'
                  className='block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5'
                >
                  管理员用户名
                </label>
                <div className='relative'>
                  <User className='w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2' />
                  <input
                    id='admin-username'
                    type='text'
                    required
                    autoComplete='username'
                    value={adminUsername}
                    onChange={(e) => setAdminUsername(e.target.value)}
                    placeholder='请输入管理员用户名'
                    className='w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 pl-11 pr-4 py-3 text-base text-slate-900 dark:text-slate-100 outline-none transition-colors duration-200 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20'
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor='admin-password'
                  className='block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5'
                >
                  管理员密码
                </label>
                <div className='relative'>
                  <Lock className='w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2' />
                  <input
                    id='admin-password'
                    type='password'
                    required
                    autoComplete='current-password'
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder='请输入管理员密码'
                    className='w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 pl-11 pr-4 py-3 text-base text-slate-900 dark:text-slate-100 outline-none transition-colors duration-200 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20'
                  />
                </div>
              </div>

              {error && (
                <p
                  role='alert'
                  className='rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/60 px-4 py-2.5 text-sm text-red-700 dark:text-red-300 text-center'
                >
                  {error}
                </p>
              )}

              <button
                type='submit'
                disabled={loading}
                className='w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 py-3.5 text-base font-semibold text-white shadow-lg shadow-emerald-600/20 transition-colors duration-200 disabled:opacity-60'
              >
                {loading ? '登录中...' : '管理员登录'}
              </button>
            </form>
          )}

          <div className='mt-6 pt-5 border-t border-slate-200/80 dark:border-zinc-800 flex items-center justify-center'>
            <button
              type='button'
              onClick={() => {
                setTab(tab === 'admin' ? 'username' : 'admin');
                setError(null);
              }}
              className='inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition-colors duration-200'
            >
              <ShieldCheck className='w-4 h-4' />
              {tab === 'admin' ? '返回普通用户登录' : '管理员密码登录'}
            </button>
          </div>
        </section>
      </main>

      <footer className='relative z-10 pb-5 text-center text-sm text-slate-400/80'>
        {siteName} · 私人影视空间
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
