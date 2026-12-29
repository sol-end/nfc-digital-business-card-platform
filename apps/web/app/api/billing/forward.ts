import { NextRequest, NextResponse } from 'next/server';
import { API_URL } from '../../../lib/api';

export async function forwardBilling(
  request: NextRequest,
  endpoint: 'checkout' | 'portal' | 'company-seats',
) {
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

  try {
    const body = endpoint === 'portal' ? undefined : await request.text();

    const upstream = await fetch(`${API_URL}/billing/${endpoint}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body } : {}),
      cache: 'no-store',
    });

    const responseText = await upstream.text();

    let result: unknown;
    try {
      result = responseText ? JSON.parse(responseText) : {};
    } catch {
      result = { message: 'Unexpected billing API response.' };
    }

    return NextResponse.json(result, {
      status: upstream.status,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch {
    return NextResponse.json(
      { message: 'Unable to connect to the billing service.' },
      { status: 502 },
    );
  }
}
