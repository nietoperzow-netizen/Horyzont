import { NextRequest, NextResponse } from 'next/server';
import { recordTraccarPosition } from '@/lib/telemetry/traccarCache';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ uniqueId: string }> }
) {
  const { uniqueId } = await params;

  const searchParams = request.nextUrl.searchParams;
  const positionParams: Record<string, string> = {};
  searchParams.forEach((val, key) => {
    positionParams[key] = val;
  });

  if (!uniqueId || !uniqueId.endsWith('_Horyzont_Track')) {
    return NextResponse.json({ ignored: true }, { status: 200 });
  }

  console.log(`Pozycja od ${uniqueId}:`, positionParams);

  recordTraccarPosition(uniqueId, positionParams);

  return NextResponse.json({ ok: true }, { status: 200 });
}

export async function POST() {
  return NextResponse.json({ error: 'Method not allowed' }, { status: 405 });
}
