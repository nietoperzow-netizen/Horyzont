import { NextRequest, NextResponse } from 'next/server';
import {
  deleteTraccarPosition,
  isValidHoryzontTrackId,
  listTraccarPositions,
  sanitizeTraccarParams,
  saveTraccarPosition,
} from '@/lib/telemetry/traccarCache';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate',
};

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const uniqueId = searchParams.get('uniqueId');

  // Support query-based webhook fallback (?uniqueId=...&lat=...&lon=...)
  if (uniqueId !== null) {
    if (!isValidHoryzontTrackId(uniqueId)) {
      return NextResponse.json(
        { ignored: true },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    }

    const rawParams: Record<string, string> = {};
    searchParams.forEach((val, key) => {
      if (key !== 'uniqueId') {
        rawParams[key] = val;
      }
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

  // Return all active Horyzont trackers from shared Upstash Redis (or local RAM fallback)
  const { devices, storageBackend, keyPrefix } = await listTraccarPositions();
  const safeDevices = devices.map((d) => ({
    id: d.id,
    name: d.name,
    lat: d.lat,
    lon: d.lon,
    speedKmh: d.speedKmh,
    bearing: d.bearing,
    altitudeM: d.altitudeM,
    accuracyM: d.accuracyM,
    batteryPct: d.batteryPct,
    protocol: d.protocol ?? null,
    valid: d.valid ?? null,
    updatedAt: d.updatedAt,
    receivedAt: d.receivedAt,
  }));

  return NextResponse.json(
    {
      ok: true,
      devices: safeDevices,
      storageBackend,
      keyPrefix,
      timestamp: new Date().toISOString(),
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}

export async function DELETE(request: NextRequest) {
  const id = request.nextUrl.searchParams.get('id') ?? '';

  if (!isValidHoryzontTrackId(id)) {
    return NextResponse.json(
      { ok: false, error: 'invalid_id' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const result = await deleteTraccarPosition(id);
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
