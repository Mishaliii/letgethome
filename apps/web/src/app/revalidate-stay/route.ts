import { revalidatePath, revalidateTag } from 'next/cache';
import { NextResponse } from 'next/server';

export async function POST() {
  revalidateTag('property-detail', 'max');
  revalidatePath('/stays/[id]', 'page');
  return NextResponse.json({ revalidated: true });
}
