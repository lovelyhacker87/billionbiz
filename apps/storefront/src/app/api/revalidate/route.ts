import crypto from 'node:crypto';
import { revalidateTag } from 'next/cache';
import { type NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  const secret = process.env.REVALIDATE_SECRET ?? '';
  const provided = req.headers.get('x-revalidate-secret') ?? '';

  if (
    !secret ||
    provided.length !== secret.length ||
    !crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(secret))
  ) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = (await req.json()) as {
    hosts?: string[];
    tenantId?: string;
    tags?: string[];
  };
  const revalidatedTags = new Set<string>();

  for (const host of body.hosts ?? []) {
    const tag = `store:host:${host.toLowerCase()}`;
    revalidateTag(tag);
    revalidatedTags.add(tag);
  }

  for (const customTag of body.tags ?? []) {
    if (customTag?.startsWith('store:')) {
      revalidateTag(customTag);
      revalidatedTags.add(customTag);
    }
  }

  if (body.tenantId && !body.tags?.length && !body.hosts?.length) {
    const releaseTag = `store:${body.tenantId}:release`;
    revalidateTag(releaseTag);
    revalidatedTags.add(releaseTag);
  }

  return NextResponse.json({
    revalidated: true,
    tags: Array.from(revalidatedTags),
    timestamp: Date.now(),
  });
}
