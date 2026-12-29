import { NextRequest } from 'next/server';
import { forwardBilling } from '../forward';

export const POST = (request: NextRequest) =>
  forwardBilling(request, 'company-seats');
