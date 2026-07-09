import { NextRequest, NextResponse } from 'next/server';
import { getFileDetails } from '@/lib/drive';

export const dynamic = 'force-dynamic';

/**
 * GET /api/drive/file/[id]
 *
 * Returns detailed metadata for a single file by its Google Drive ID.
 * Used by the video player page to display file info.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const file = await getFileDetails(params.id);
    return NextResponse.json(file);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Failed to get file details';
    console.error('Error getting file details:', error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
