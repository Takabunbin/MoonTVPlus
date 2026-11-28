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
    <div className='relative min-h-screen flex flex-col justify-center items-center px-4 overflow-hidden bg-gray-50 dark:bg-gray-950'>
      <div className='absolute top-4 right-4 z-20'>
        <ThemeToggle />
      </div>

      <div className='relative z-10 w-full max-w-md rounded-3xl bg-white/90 dark:bg-zinc-900/90 backdrop-blur-xl shadow-2xl p-8 sm:p-10 border border-zinc-200/60 dark:border-zinc-700/50'>
        <h1 className='text-green-600 dark:text-green-500 tracking-tight text-center text-3xl font-extrabold mb-2'>
          {siteName}
        </h1>
        <p className='text-center text-xs text-gray-500 dark:text-gray-400 mb-6'>
          {tab === 'username'
            ? '输入你的专属用户名即可直接登录'
            : tab === 'activate'
              ? '首次使用？输入管理员发放的访问码自动激活'
              : '管理员 / 站长密码登录'}
        </p>

        <div className='grid grid-cols-2 gap-2 rounded-xl bg-gray-100 dark:bg-zinc-800 p-1 mb-6'>
          <button
            type='button'
            onClick={() => {
              setTab('username');
              setError(null);
            }}
            className={`rounded-lg py-2 text-sm font-medium transition ${
              tab === 'username'
                ? 'bg-white dark:bg-zinc-700 text-green-600 dark:text-green-400 shadow-sm'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
            }`}
          >
            用户名登录
          </button>
          <button
            type='button'
            onClick={() => {
              setTab('activate');
              setError(null);
            }}
            className={`rounded-lg py-2 text-sm font-medium transition ${
              tab === 'activate'
                ? 'bg-white dark:bg-zinc-700 text-green-600 dark:text-green-400 shadow-sm'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
            }`}
          >
            访问码激活
          </button>
        </div>

        {tab !== 'admin' ? (
          <form onSubmit={handleInviteOrUsernameSubmit} className='space-y-5'>
            {tab === 'username' ? (
              <div className='relative'>
                <User className='w-5 h-5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2' />
                <input
                  type='text'
                  required
                  autoComplete='username'
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder='请输入用户名（支持中文/英文/数字）'
                  className='w-full rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 pl-11 pr-4 py-3 text-gray-900 dark:text-gray-100 outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20'
                />
              </div>
            ) : (
              <div className='relative'>
                <KeyRound className='w-5 h-5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2' />
                <input
                  type='text'
                  required
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  placeholder='请输入访问码（如 MTV-XXXX-XXXX）'
                  className='w-full rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 pl-11 pr-4 py-3 text-gray-900 dark:text-gray-100 font-mono uppercase outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20'
                />
              </div>
            )}

            {error && (
              <p className='text-sm text-red-600 dark:text-red-400 text-center'>
                {error}
              </p>
            )}

            <button
              type='submit'
              disabled={loading}
              className='w-full rounded-xl bg-green-600 hover:bg-green-700 py-3 font-semibold text-white shadow-sm transition disabled:opacity-60'
            >
              {loading
                ? '处理中...'
                : tab === 'activate'
                  ? '激活并登录'
                  : '立即登录'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleAdminSubmit} className='space-y-4'>
            <div className='relative'>
              <User className='w-5 h-5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2' />
              <input
                type='text'
                required
                autoComplete='username'
                value={adminUsername}
                onChange={(e) => setAdminUsername(e.target.value)}
                placeholder='管理员用户名'
                className='w-full rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 pl-11 pr-4 py-3 text-gray-900 dark:text-gray-100 outline-none focus:border-green-500'
              />
            </div>
            <div className='relative'>
              <Lock className='w-5 h-5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2' />
              <input
                type='password'
                required
                autoComplete='current-password'
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder='管理员密码'
                className='w-full rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 pl-11 pr-4 py-3 text-gray-900 dark:text-gray-100 outline-none focus:border-green-500'
              />
            </div>

            {error && (
              <p className='text-sm text-red-600 dark:text-red-400 text-center'>
                {error}
              </p>
            )}

            <button
              type='submit'
              disabled={loading}
              className='w-full rounded-xl bg-green-600 hover:bg-green-700 py-3 font-semibold text-white shadow-sm transition disabled:opacity-60'
            >
              {loading ? '登录中...' : '管理员登录'}
            </button>
          </form>
        )}

        <div className='mt-6 pt-4 border-t border-gray-200/70 dark:border-zinc-800 text-center'>
          <button
            type='button'
            onClick={() => {
              setTab(tab === 'admin' ? 'username' : 'admin');
              setError(null);
            }}
            className='inline-flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200 transition'
          >
            <ShieldCheck className='w-3.5 h-3.5' />
            {tab === 'admin' ? '返回普通用户登录' : '管理员密码登录'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className='min-h-screen bg-gray-50 dark:bg-gray-950' />}>
      <LoginPageClient />
    </Suspense>
  );
}
