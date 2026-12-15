import { NextRequest, NextResponse } from 'next/server';
import {
  clearCustomerCookie,
  customerError,
  isJsonRequest,
  requireCustomer,
} from '@/lib/customerAuth';

const GENERIC_ERROR = 'Something went wrong';

// Current customer, or null when signed out.
export async function GET(request: NextRequest) {
  try {
    const customer = await requireCustomer(request);
    return NextResponse.json(
      { success: true, data: { customer } },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('[customer/session GET]', err);
    return customerError(500, GENERIC_ERROR, 'server_error');
  }
}

// Sign out: clears the customer cookie.
export async function DELETE(request: NextRequest) {
  try {
    if (!isJsonRequest(request)) {
      return customerError(415, 'Content-Type must be application/json');
    }
    const response = NextResponse.json({ success: true, data: { customer: null } });
    clearCustomerCookie(response);
    return response;
  } catch (err) {
    console.error('[customer/session DELETE]', err);
    return customerError(500, GENERIC_ERROR, 'server_error');
  }
}
