import { NextRequest, NextResponse } from 'next/server';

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
let cachedImages: { landscape?: Buffer; portrait?: Buffer; updatedAt: number } = {
  updatedAt: 0,
};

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

async function getSpotlightData(): Promise<SpotlightPayload | null> {
  const now = Date.now();
  if (cachedData && now - cachedData.updatedAt < SIX_HOURS_MS) {
    return cachedData;
  }
  const fresh = await fetchSpotlight();
  if (fresh) {
    if (cachedData?.landscapeUrl !== fresh.landscapeUrl) {
      cachedImages = { updatedAt: 0 };
    }
    cachedData = fresh;
    return fresh;
  }
  return cachedData;
}

export async function GET(request: NextRequest) {
  const imageType = request.nextUrl.searchParams.get('image');
  const data = await getSpotlightData();

  if (imageType === 'landscape' || imageType === 'portrait') {
    const now = Date.now();
    const cachedBuf =
      imageType === 'portrait' ? cachedImages.portrait : cachedImages.landscape;
    if (cachedBuf && now - cachedImages.updatedAt < SIX_HOURS_MS) {
      return new NextResponse(new Uint8Array(cachedBuf), {
        headers: {
          'Content-Type': 'image/jpeg',
          'Cache-Control': 'public, max-age=3600',
        },
      });
    }

    const targetUrl =
      imageType === 'portrait'
        ? data?.portraitUrl || data?.landscapeUrl
        : data?.landscapeUrl;
    if (!targetUrl) {
      return new NextResponse(null, { status: 404 });
    }

    try {
      const imgRes = await fetch(targetUrl, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        cache: 'no-store',
      });
      if (!imgRes.ok) {
        return new NextResponse(null, { status: 502 });
      }
      const buf = Buffer.from(await imgRes.arrayBuffer());
      if (imageType === 'portrait') {
        cachedImages.portrait = buf;
      } else {
        cachedImages.landscape = buf;
      }
      cachedImages.updatedAt = now;

      return new NextResponse(new Uint8Array(buf), {
        headers: {
          'Content-Type': 'image/jpeg',
          'Cache-Control': 'public, max-age=3600',
        },
      });
    } catch {
      return new NextResponse(null, { status: 502 });
    }
  }

  if (data) {
    return NextResponse.json(
      {
        ...data,
        landscapeUrl: data.landscapeUrl ? '/api/auth/spotlight?image=landscape' : null,
        portraitUrl: data.portraitUrl ? '/api/auth/spotlight?image=portrait' : null,
      },
      { headers: { 'Cache-Control': 'public, max-age=3600' } }
    );
  }

  return NextResponse.json(
    {
      landscapeUrl: null,
      portraitUrl: null,
      title: '',
      description: '',
      copyright: '',
      updatedAt: Date.now(),
    },
    { headers: { 'Cache-Control': 'public, max-age=300' } }
  );
}
