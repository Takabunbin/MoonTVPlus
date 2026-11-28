/* eslint-disable no-console */
import { NextRequest, NextResponse } from 'next/server';

import { getAuthInfoFromCookie } from '@/lib/auth';
import { getConfig } from '@/lib/config';
import { db } from '@/lib/db';
import {
  createInviteCode,
  deleteInviteCode,
  listInviteCodes,
  revokeInviteCode,
  validateInviteUsername,
} from '@/lib/invite-access';

export const runtime = 'nodejs';

type Role = 'owner' | 'admin' | 'user';

async function getUserRole(username: string): Promise<Role | null> {
  if (username === process.env.USERNAME) return 'owner';
  const userInfo = await db.getUserInfoV2(username);
  if (userInfo) return userInfo.banned ? 'user' : userInfo.role;

  const config = await getConfig();
  const user = config.UserConfig.Users.find((item) => item.username === username);
  if (!user) return null;
  return user.banned ? 'user' : user.role;
}

async function authorize(request: NextRequest) {
  const auth = getAuthInfoFromCookie(request);
  if (!auth?.username) throw new Error('Unauthorized');

  const operatorRole = await getUserRole(auth.username);
  if (operatorRole !== 'owner' && operatorRole !== 'admin') {
    throw new Error('权限不足');
  }
  return { operatorRole, username: auth.username };
}

function errorResponse(error: unknown) {
  const message = error instanceof Error ? error.message : '操作失败';
  const status = message === 'Unauthorized' ? 401 : message === '权限不足' ? 403 : 400;
  return NextResponse.json({ error: message }, { status });
}

export async function GET(request: NextRequest) {
  try {
    await authorize(request);
    const codes = await listInviteCodes();
    return NextResponse.json({ codes }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await authorize(request);
    const body = (await request.json()) as {
      action?: 'create' | 'revoke' | 'delete';
      username?: string;
      note?: string;
      code?: string;
    };

    if (body.action === 'create') {
      const check = validateInviteUsername(body.username || '');
      if (!check.valid) {
        throw new Error(check.error || '用户名无效');
      }
      const exists = await db.checkUserExistV2(check.username);
      if (exists) {
        throw new Error(`用户名 "${check.username}" 已存在，请更换用户名`);
      }
      const record = await createInviteCode(check.username, body.note);
      return NextResponse.json({ ok: true, record });
    }

    if (body.action === 'revoke') {
      if (!body.code?.trim()) throw new Error('缺少访问码');
      await revokeInviteCode(body.code);
      return NextResponse.json({ ok: true });
    }

    if (body.action === 'delete') {
      if (!body.code?.trim()) throw new Error('缺少访问码');
      await deleteInviteCode(body.code);
      return NextResponse.json({ ok: true });
    }

    throw new Error('不支持的操作');
  } catch (error) {
    console.error('访问码管理操作失败:', error);
    return errorResponse(error);
  }
}
