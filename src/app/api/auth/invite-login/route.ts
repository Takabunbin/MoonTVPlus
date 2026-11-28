/* eslint-disable no-console,@typescript-eslint/no-explicit-any */
import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';

import { parseAuthInfo } from '@/lib/auth';
import { db } from '@/lib/db';
import { checkOrRegisterDevice } from '@/lib/device-approval';
import { getOrCreateDeviceId, setDeviceIdCookie } from '@/lib/device-id';
import {
  findInviteByUsername,
  getInviteCode,
  markInviteCodeActivated,
} from '@/lib/invite-access';
import { lockManager } from '@/lib/lock';
import {
  checkLoginBan,
  getLoginClientIp,
  recordLoginFailure,
  recordLoginSuccess,
} from '@/lib/login-fail2ban';
import {
  generateRefreshToken,
  generateTokenId,
  storeRefreshToken,
  TOKEN_CONFIG,
} from '@/lib/refresh-token';

export const runtime = 'nodejs';

async function generateSignature(data: string, secret: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await globalThis.crypto.subtle.sign(
    'HMAC',
    key,
    encoder.encode(data)
  );
  return Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function getDeviceInfo(request: NextRequest): string {
  const ua = request.headers.get('user-agent') || 'Unknown';
  if (ua.toLowerCase().includes('moontvplus')) return 'MoonTVPlus APP';
  if (/iphone|ipad|ipod/i.test(ua)) return 'iOS Browser';
  if (/android/i.test(ua)) return 'Android Browser';
  if (/macintosh|mac os x/i.test(ua)) return 'Mac Browser';
  if (/windows/i.test(ua)) return 'Windows Browser';
  if (/linux/i.test(ua)) return 'Linux Browser';
  return 'Web Browser';
}

async function generateAuthCookie(
  username: string,
  deviceInfo: string
): Promise<string> {
  const now = Date.now();
  const tokenId = generateTokenId();
  const refreshToken = generateRefreshToken();
  const refreshExpires = now + TOKEN_CONFIG.REFRESH_TOKEN_AGE;

  const authData: Record<string, unknown> = {
    role: 'user',
    username,
    timestamp: now,
    tokenId,
    refreshToken,
    refreshExpires,
  };

  try {
    await storeRefreshToken(username, tokenId, {
      token: refreshToken,
      deviceInfo,
      createdAt: now,
      expiresAt: refreshExpires,
      lastUsed: now,
    });
  } catch (error) {
    console.error('Failed to store refresh token:', error);
  }

  const secret = process.env.PASSWORD || '';
  if (secret) {
    const dataToSign = JSON.stringify({
      username: authData.username,
      role: authData.role,
      timestamp: authData.timestamp,
    });
    authData.signature = await generateSignature(dataToSign, secret);
  }

  return encodeURIComponent(JSON.stringify(authData));
}

export async function POST(req: NextRequest) {
  try {
    const clientIp = getLoginClientIp(req);
    const banStatus = checkLoginBan(clientIp);
    if (banStatus.banned) {
      return NextResponse.json(
        { error: `请求过于频繁，请 ${(banStatus.retryAfterSeconds || 60)} 秒后再试` },
        { status: 429 }
      );
    }

    const body = (await req.json()) as {
      mode?: 'activate' | 'username' | 'auto';
      code?: string;
      username?: string;
      input?: string;
    };

    const rawInput = (body.input || body.code || body.username || '').trim();
    const effectiveMode =
      body.mode === 'activate' || body.mode === 'username'
        ? body.mode
        : /^MTV-[A-Z0-9]{4}-[A-Z0-9]{4}$/i.test(rawInput)
          ? 'activate'
          : 'username';

    let targetUsername = '';

    if (effectiveMode === 'activate') {
      const rawCode = (body.code || rawInput).trim();
      if (!rawCode) {
        return NextResponse.json({ error: '请输入访问码' }, { status: 400 });
      }

      const record = await getInviteCode(rawCode);
      if (!record || record.status === 'revoked') {
        recordLoginFailure(clientIp);
        return NextResponse.json({ error: '访问码无效或已吊销' }, { status: 401 });
      }
      if (record.status === 'activated') {
        return NextResponse.json(
          {
            error: `该访问码已激活（用户名：${record.username}），请直接使用用户名登录`,
          },
          { status: 409 }
        );
      }

      const releaseLock = await lockManager
        .acquire(`register:${record.username}`)
        .catch(() => null);
      if (!releaseLock) {
        return NextResponse.json(
          { error: '服务器繁忙，请稍后重试' },
          { status: 503 }
        );
      }

      try {
        const exists = await db.checkUserExistV2(record.username);
        if (!exists) {
          const randomPassword = crypto.randomBytes(24).toString('hex');
          await db.createUserV2(record.username, randomPassword, 'user');
        }
        await markInviteCodeActivated(record.code);
        targetUsername = record.username;
      } finally {
        releaseLock();
      }
    } else if (effectiveMode === 'username') {
      const rawUsername = (body.username || rawInput).trim();
      if (!rawUsername) {
        return NextResponse.json({ error: '请输入用户名' }, { status: 400 });
      }
      if (process.env.USERNAME && rawUsername === process.env.USERNAME) {
        return NextResponse.json(
          { error: '站长账号请使用下方管理员密码登录' },
          { status: 403 }
        );
      }

      const invite = await findInviteByUsername(rawUsername);
      const userInfo = await db.getUserInfoV2(rawUsername);
      if (!userInfo) {
        recordLoginFailure(clientIp);
        return NextResponse.json(
          { error: '用户名不存在，请先使用访问码激活' },
          { status: 401 }
        );
      }
      if (userInfo.role === 'owner' || userInfo.role === 'admin') {
        return NextResponse.json(
          { error: '管理员账号请使用下方管理员密码登录' },
          { status: 403 }
        );
      }
      if (userInfo.banned) {
        return NextResponse.json({ error: '该账号已被封禁' }, { status: 403 });
      }
      if (!invite || invite.status !== 'activated') {
        recordLoginFailure(clientIp);
        return NextResponse.json(
          { error: '该账号未通过有效访问码激活，请使用密码或联系管理员' },
          { status: 401 }
        );
      }

      targetUsername = rawUsername;
    } else {
      return NextResponse.json({ error: '无效的登录模式' }, { status: 400 });
    }

    recordLoginSuccess(clientIp);

    const deviceInfo = getDeviceInfo(req);
    const { deviceId } = getOrCreateDeviceId(req);
    const deviceCheck = await checkOrRegisterDevice(
      targetUsername,
      deviceId,
      deviceInfo
    );

    if (deviceCheck.status === 'pending') {
      const pendingRes = NextResponse.json({
        ok: false,
        pending: true,
        redirectTo: '/device-pending',
        username: targetUsername,
      });
      setDeviceIdCookie(pendingRes, deviceId);
      return pendingRes;
    }

    const cookieValue = await generateAuthCookie(targetUsername, deviceInfo);
    const authInfo = parseAuthInfo(cookieValue);
    const response = NextResponse.json({
      ok: true,
      username: targetUsername,
      firstDevice: deviceCheck.firstDevice,
      token: cookieValue,
      auth: authInfo ? { ...authInfo, password: '' } : undefined,
    });

    const expires = new Date();
    expires.setDate(expires.getDate() + 60);
    response.cookies.set('auth', cookieValue, {
      path: '/',
      expires,
      sameSite: 'lax',
      httpOnly: false,
    });
    setDeviceIdCookie(response, deviceId);

    return response;
  } catch (error) {
    console.error('访问码/免密登录异常:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}
