import { NextRequest, NextResponse } from 'next/server';
import { getThumbnailStream } from '@/lib/drive';
import { toWebStream } from '@/lib/stream';

export const dynamic = 'force-dynamic';

/**
 * GET /api/drive/thumbnail/[id]
 *
 * Proxies a file's thumbnail image from Google Drive.
 * Thumbnails are cached by the browser for 1 hour to reduce API calls.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const result = await getThumbnailStream(params.id);

    if (!result) {
      // No thumbnail available — return a 204 so the frontend can show a fallback
      return new NextResponse(null, { status: 204 });
    }

    const { stream, contentType } = result;

    return new Response(toWebStream(stream), {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=3600, immutable',
      },
    });
  } catch (error: unknown) {
    console.error('Error fetching thumbnail:', error);
    return new NextResponse(null, { status: 500 });
  }
}
