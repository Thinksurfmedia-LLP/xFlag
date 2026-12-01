import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { readCmsData, writeCmsData } from '@/lib/cms';
import { verifyToken } from '@/lib/auth';
import { sanitizeHomepageData } from '@/lib/cms/homepageSanitize';

const MAX_BODY_BYTES = 2 * 1024 * 1024;

export async function GET() {
  const cms = await readCmsData();
  return NextResponse.json({ success: true, data: cms.homepage });
}

export async function PUT(request: NextRequest) {
  const token = request.cookies.get('admin_token')?.value;
  if (!token || !(await verifyToken(token))) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const raw = await request.text();
  if (Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) {
    return NextResponse.json({ success: false, error: 'Content too large.' }, { status: 413 });
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid JSON.' }, { status: 400 });
  }

  const homepage = sanitizeHomepageData(body);
  if (!homepage) {
    return NextResponse.json({ success: false, error: 'Invalid homepage data.' }, { status: 400 });
  }
  const cms = await readCmsData();
  cms.homepage = homepage;
  try {
    await writeCmsData(cms);
  } catch (err) {
    console.error('Failed to save CMS homepage:', err);
    return NextResponse.json({ success: false, error: 'Failed to save changes.' }, { status: 500 });
  }
  revalidatePath('/', 'layout');

  return NextResponse.json({ success: true });
}
