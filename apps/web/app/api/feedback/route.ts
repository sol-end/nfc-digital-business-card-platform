import { NextRequest, NextResponse } from 'next/server';
import { API_URL } from '../../../lib/api';

export async function POST(request: NextRequest) {
  if (request.headers.get('origin') !== request.nextUrl.origin) {
    return NextResponse.json({ message: 'Invalid request origin' }, { status: 403 });
  }
  const token = request.cookies.get('nfc_session')?.value;
  if (!token) return NextResponse.json({ message: 'Please log in' }, { status: 401 });
  try {
    const upstream = await fetch(`${API_URL}/feedback`, {
      method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: await request.text(), cache: 'no-store',
    });
    return NextResponse.json(await upstream.json(), { status: upstream.status, headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ message: 'Feedback service is unavailable' }, { status: 502 });
  }
}
