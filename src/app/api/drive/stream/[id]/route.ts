import { NextRequest } from 'next/server';
import { getVideoStream } from '@/lib/drive';
import { toWebStream } from '@/lib/stream';

export const dynamic = 'force-dynamic';

/**
 * GET /api/drive/stream/[id]
 *
 * Proxies video content from Google Drive with full Range request support.
 * This is the core streaming endpoint — it enables:
 *   - Instant playback start (browser doesn't need to download the whole file)
 *   - Seeking to any position in the video
 *   - Efficient bandwidth usage for large files (4K, 1080p)
 *
 * How Range requests work:
 *   1. Browser sends: Range: bytes=0-1048575
 *   2. We forward that to Google Drive's API
 *   3. Drive returns only that byte range as a stream
 *   4. We pipe it to the browser with a 206 Partial Content status
 *   5. Browser can request more ranges as needed (seeking, buffering)
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const range = request.headers.get('range');

    const {
      stream,
      totalSize,
      contentType,
      status,
      contentLength,
      contentRange,
    } = await getVideoStream(
      params.id,
      range
    );
    const headers = new Headers({
      'Content-Type': contentType,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'public, max-age=3600',
    });

    if (contentLength) {
      headers.set('Content-Length', contentLength);
    } else if (!range) {
      headers.set('Content-Length', String(totalSize));
    }

    if (contentRange) {
      headers.set('Content-Range', contentRange);
    }

    return new Response(toWebStream(stream), {
      status,
      headers,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Failed to stream video';
    console.error('Error streaming video:', error);
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
