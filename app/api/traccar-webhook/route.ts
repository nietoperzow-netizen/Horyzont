import { NextRequest, NextResponse } from 'next/server';
import {
  getAllTraccarPositions,
  recordTraccarPosition,
} from '@/lib/telemetry/traccarCache';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const uniqueId = searchParams.get('uniqueId');

  // If called as a query-based webhook (?uniqueId=...&lat=...&lon=...)
  if (uniqueId) {
    if (!uniqueId.endsWith('_Horyzont_Track')) {
      return NextResponse.json({ ignored: true }, { status: 200 });
    }

    const positionParams: Record<string, string> = {};
    searchParams.forEach((val, key) => {
      if (key !== 'uniqueId') {
        positionParams[key] = val;
      }
    });

    console.log(`Pozycja od ${uniqueId}:`, positionParams);
    recordTraccarPosition(uniqueId, positionParams);
    return NextResponse.json({ ok: true }, { status: 200 });
  }

  // Return currently cached telemetry devices for the application frontend
  return NextResponse.json(
    {
      ok: true,
      devices: getAllTraccarPositions(),
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
