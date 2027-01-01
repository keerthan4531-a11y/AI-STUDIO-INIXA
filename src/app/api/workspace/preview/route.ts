import { NextRequest, NextResponse } from 'next/server';
import { isRequestAuthorized } from '@/lib/chat/origin';
import { buildLivePreviewHtml } from '@/lib/workspace/livePreview';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_FILES = 40;
const MAX_BYTES_PER_FILE = 200_000;

export async function POST(req: NextRequest) {
  const { allowed } = isRequestAuthorized(req);
  if (!allowed) {
    return NextResponse.json({ error: 'Cross-origin request rejected.' }, { status: 403 });
  }

  let body: { files?: unknown };
  try {
    body = (await req.json()) as { files?: unknown };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  if (!body.files || typeof body.files !== 'object' || Array.isArray(body.files)) {
    return NextResponse.json({ error: 'Workspace files map is required.' }, { status: 400 });
  }

  const cleanFiles: Record<string, string> = {};
  const entries = Object.entries(body.files as Record<string, unknown>);
  if (entries.length > MAX_FILES) {
    return NextResponse.json({ error: `Too many files (max ${MAX_FILES}).` }, { status: 400 });
  }

  for (const [k, v] of entries) {
    if (typeof v !== 'string') continue;
    if (Buffer.byteLength(v, 'utf8') > MAX_BYTES_PER_FILE) {
      return NextResponse.json({ error: `File ${k} exceeds 200 KB limit.` }, { status: 400 });
    }
    cleanFiles[k] = v;
  }

  try {
    const compiled = buildLivePreviewHtml(cleanFiles);
    return NextResponse.json(compiled, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Preview compilation failed.' },
      { status: 500 }
    );
  }
}
