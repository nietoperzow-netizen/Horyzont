import { NextRequest, NextResponse } from 'next/server';
import {
  deleteTraccarPosition,
  isValidHoryzontTrackId,
  sanitizeTraccarParams,
  saveTraccarPosition,
} from '@/lib/telemetry/traccarCache';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate',
};

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ uniqueId: string }> }
) {
  const { uniqueId } = await params;

  if (!isValidHoryzontTrackId(uniqueId)) {
    return NextResponse.json(
      { ignored: true },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  }

  const rawParams: Record<string, string> = {};
  request.nextUrl.searchParams.forEach((val, key) => {
    rawParams[key] = val;
  });

  // Strip temporary Vercel preview bypass token before logging or storing
  const cleanParams = sanitizeTraccarParams(rawParams);
  console.log(`Traccar position from ${uniqueId}:`, cleanParams);

  const { position, storageBackend, keyPrefix } = await saveTraccarPosition(
    uniqueId,
    cleanParams
  );

  if (!position) {
    return NextResponse.json(
      { ok: false, error: 'invalid_coordinates' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      id: position.id,
      name: position.name,
      storageBackend,
      keyPrefix,
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ uniqueId: string }> }
) {
  const { uniqueId } = await params;

  if (!isValidHoryzontTrackId(uniqueId)) {
    return NextResponse.json(
      { ok: false, error: 'invalid_id' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const result = await deleteTraccarPosition(uniqueId);
  return NextResponse.json(
    {
      ok: true,
      deleted: result.deleted,
      storageBackend: result.storageBackend,
      keyPrefix: result.keyPrefix,
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}

export async function POST() {
  return NextResponse.json(
    { error: 'Method not allowed' },
    { status: 405, headers: NO_STORE_HEADERS }
  );
}
