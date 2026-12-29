import { NextRequest, NextResponse } from 'next/server';
import { API_URL } from '../../../../lib/api';

type RouteContext = { params: Promise<{ segments: string[] }> };

async function forward(request: NextRequest, context: RouteContext) {
  const method = request.method;
  if (method !== 'GET' && request.headers.get('origin') !== request.nextUrl.origin) {
    return NextResponse.json({ message: 'Invalid request origin' }, { status: 403 });
  }
  const token = request.cookies.get('nfc_session')?.value;
  if (!token) return NextResponse.json({ message: 'Please log in' }, { status: 401 });
  const { segments } = await context.params;
  const path = segments.map((part) => encodeURIComponent(part)).join('/');
  try {
    const upstream = await fetch(`${API_URL}/companies/${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(method !== 'GET' && method !== 'DELETE' ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(method !== 'GET' && method !== 'DELETE' ? { body: await request.text() } : {}),
      cache: 'no-store',
    });
    return NextResponse.json(await upstream.json(), {
      status: upstream.status,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch {
    return NextResponse.json({ message: 'Company service is unavailable' }, { status: 502 });
  }
}

export const GET = forward;
export const POST = forward;
export const PATCH = forward;
export const DELETE = forward;
