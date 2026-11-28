import { NextResponse } from 'next/server';

export const runtime = 'nodejs';

const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
const SPOTLIGHT_URL =
  'https://fd.api.iris.microsoft.com/v4/api/selection?&placement=88000820&bcnt=1&country=CN&locale=zh-CN&fmt=json';

interface SpotlightPayload {
  landscapeUrl: string | null;
  portraitUrl: string | null;
  title: string;
  description: string;
  copyright: string;
  updatedAt: number;
}

let cachedData: SpotlightPayload | null = null;

async function fetchSpotlight(): Promise<SpotlightPayload | null> {
  try {
    const res = await fetch(SPOTLIGHT_URL, {
      headers: {
        'User-Agent': 'Mozilla/5.0',
        Accept: 'application/json',
      },
      cache: 'no-store',
    });
    if (!res.ok) return null;

    const json = (await res.json()) as {
      batchrsp?: { items?: Array<{ item?: string }> };
    };
    const rawItem = json?.batchrsp?.items?.[0]?.item;
    if (!rawItem) return null;

    const parsed = JSON.parse(rawItem) as {
      ad?: {
        landscapeImage?: { asset?: string };
        portraitImage?: { asset?: string };
        title?: string;
        description?: string;
        copyright?: string;
      };
    };
    const ad = parsed?.ad;
    if (!ad?.landscapeImage?.asset && !ad?.portraitImage?.asset) return null;

    return {
      landscapeUrl: ad.landscapeImage?.asset || null,
      portraitUrl: ad.portraitImage?.asset || ad.landscapeImage?.asset || null,
      title: ad.title || '',
      description: ad.description || '',
      copyright: ad.copyright || '',
      updatedAt: Date.now(),
    };
  } catch {
    return null;
  }
}

export async function GET() {
  const now = Date.now();
  if (cachedData && now - cachedData.updatedAt < SIX_HOURS_MS) {
    return NextResponse.json(cachedData, {
      headers: { 'Cache-Control': 'public, max-age=3600' },
    });
  }

  const fresh = await fetchSpotlight();
  if (fresh) {
    cachedData = fresh;
    return NextResponse.json(fresh, {
      headers: { 'Cache-Control': 'public, max-age=3600' },
    });
  }

  if (cachedData) {
    return NextResponse.json(cachedData, {
      headers: { 'Cache-Control': 'public, max-age=300' },
    });
  }

  return NextResponse.json(
    {
      landscapeUrl: null,
      portraitUrl: null,
      title: '',
      description: '',
      copyright: '',
      updatedAt: now,
    },
    { headers: { 'Cache-Control': 'public, max-age=300' } }
  );
}
