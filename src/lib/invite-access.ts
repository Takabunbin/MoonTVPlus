/* eslint-disable @typescript-eslint/no-explicit-any */
import crypto from 'crypto';

import { getStorage } from '@/lib/db';

const INVITE_CODES_HASH = 'invite_access:codes';

export interface InviteCodeRecord {
  code: string;
  username: string;
  status: 'unused' | 'activated' | 'revoked';
  createdAt: number;
  activatedAt?: number;
  note?: string;
}

const USERNAME_REGEX = /^[\u4e00-\u9fffa-zA-Z0-9_-]{1,20}$/;

export function validateInviteUsername(rawUsername: string): {
  valid: boolean;
  username: string;
  error?: string;
} {
  const username = rawUsername.trim();
  if (!username) {
    return { valid: false, username, error: '用户名不能为空' };
  }
  if (!USERNAME_REGEX.test(username)) {
    return {
      valid: false,
      username,
      error: '用户名仅支持中文、英文、数字、下划线或连字符，长度1-20位',
    };
  }
  if (process.env.USERNAME && username === process.env.USERNAME) {
    return { valid: false, username, error: '该用户名不可用' };
  }
  return { valid: true, username };
}

export function normalizeInviteCode(rawCode: string): string {
  return rawCode.trim().toUpperCase();
}

export function generateRandomInviteCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const part = (len: number) => {
    let out = '';
    const bytes = crypto.randomBytes(len);
    for (let i = 0; i < len; i++) {
      out += alphabet[bytes[i] % alphabet.length];
    }
    return out;
  };
  return `MTV-${part(4)}-${part(4)}`;
}

async function getAdapter(): Promise<any> {
  const storage = getStorage();
  const adapter = (storage as any)?.adapter;
  if (
    !adapter ||
    typeof adapter.hGet !== 'function' ||
    typeof adapter.hSet !== 'function' ||
    typeof adapter.hDel !== 'function' ||
    typeof adapter.hGetAll !== 'function'
  ) {
    throw new Error('当前存储后端不支持访问码管理所需的 Redis Hash 操作');
  }
  return adapter;
}

export async function listInviteCodes(): Promise<InviteCodeRecord[]> {
  const adapter = await getAdapter();
  const raw = await adapter.hGetAll(INVITE_CODES_HASH);
  if (!raw || typeof raw !== 'object') return [];

  const records: InviteCodeRecord[] = [];
  for (const value of Object.values(raw)) {
    try {
      records.push(JSON.parse(value as string) as InviteCodeRecord);
    } catch {
      // ignore corrupted record
    }
  }
  return records.sort((a, b) => b.createdAt - a.createdAt);
}

export async function getInviteCode(rawCode: string): Promise<InviteCodeRecord | null> {
  const code = normalizeInviteCode(rawCode);
  if (!code) return null;
  const adapter = await getAdapter();
  const raw = await adapter.hGet(INVITE_CODES_HASH, code);
  if (!raw) return null;
  try {
    return JSON.parse(raw as string) as InviteCodeRecord;
  } catch {
    return null;
  }
}

export async function findInviteByUsername(
  rawUsername: string
): Promise<InviteCodeRecord | null> {
  const username = rawUsername.trim();
  if (!username) return null;
  const all = await listInviteCodes();
  return (
    all.find((item) => item.username === username && item.status !== 'revoked') ||
    null
  );
}

export async function createInviteCode(
  rawUsername: string,
  note?: string
): Promise<InviteCodeRecord> {
  const check = validateInviteUsername(rawUsername);
  if (!check.valid) {
    throw new Error(check.error || '用户名无效');
  }

  const existing = await findInviteByUsername(check.username);
  if (existing) {
    throw new Error(`用户名 "${check.username}" 已有有效访问码（${existing.code}）`);
  }

  const adapter = await getAdapter();
  let code = generateRandomInviteCode();
  for (let i = 0; i < 5; i++) {
    const taken = await adapter.hGet(INVITE_CODES_HASH, code);
    if (!taken) break;
    code = generateRandomInviteCode();
  }

  const record: InviteCodeRecord = {
    code,
    username: check.username,
    status: 'unused',
    createdAt: Date.now(),
    note: note?.trim() || undefined,
  };

  await adapter.hSet(INVITE_CODES_HASH, code, JSON.stringify(record));
  return record;
}

export async function markInviteCodeActivated(code: string): Promise<InviteCodeRecord> {
  const normalized = normalizeInviteCode(code);
  const record = await getInviteCode(normalized);
  if (!record) throw new Error('访问码不存在');

  const updated: InviteCodeRecord = {
    ...record,
    status: 'activated',
    activatedAt: record.activatedAt || Date.now(),
  };
  const adapter = await getAdapter();
  await adapter.hSet(INVITE_CODES_HASH, normalized, JSON.stringify(updated));
  return updated;
}

export async function revokeInviteCode(code: string): Promise<void> {
  const normalized = normalizeInviteCode(code);
  const record = await getInviteCode(normalized);
  if (!record) throw new Error('访问码不存在');

  const adapter = await getAdapter();
  await adapter.hSet(
    INVITE_CODES_HASH,
    normalized,
    JSON.stringify({ ...record, status: 'revoked' })
  );
}

export async function deleteInviteCode(code: string): Promise<void> {
  const normalized = normalizeInviteCode(code);
  const adapter = await getAdapter();
  await adapter.hDel(INVITE_CODES_HASH, normalized);
}
