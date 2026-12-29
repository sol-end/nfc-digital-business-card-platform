import { NextRequest, NextResponse } from 'next/server';
import { API_URL } from '../../../../../lib/api';

type Context = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, context: Context) {
  if (request.headers.get('origin') !== request.nextUrl.origin) {
    return NextResponse.json(
      { message: 'Invalid request origin' },
      { status: 403 },
    );
  }

  const token = request.cookies.get('nfc_session')?.value;

  if (!token) {
    return NextResponse.json(
      { message: 'Please log in' },
      { status: 401 },
    );
  }

  const { id } = await context.params;

  const upstream = await fetch(
    `${API_URL}/cards/${encodeURIComponent(id)}/image-signature`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    },
  );

  const result = await upstream.json();

  return NextResponse.json(result, {
    status: upstream.status,
    headers: { 'Cache-Control': 'no-store' },
  });
}
