import { NextRequest } from 'next/server';
import { getVideoStream } from '@/lib/drive';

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

    const { stream, totalSize, contentType } = await getVideoStream(
      params.id,
      range
    );

    // --- Range request: return partial content ---
    if (range) {
      // Parse the Range header: "bytes=START-END"
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      // If end is not specified, send up to 1MB at a time (or to the end)
      const CHUNK_SIZE = 1024 * 1024; // 1 MB
      const end = parts[1]
        ? parseInt(parts[1], 10)
        : Math.min(start + CHUNK_SIZE - 1, totalSize - 1);

      const contentLength = end - start + 1;

      // Build a Web ReadableStream from the Node.js stream
      const webStream = new ReadableStream({
        start(controller) {
          const nodeStream = stream as NodeJS.ReadableStream & {
            on: (
              event: string,
              handler: (...args: unknown[]) => void
            ) => void;
          };

          nodeStream.on('data', (chunk: Buffer) => {
            controller.enqueue(new Uint8Array(chunk));
          });

          nodeStream.on('end', () => {
            controller.close();
          });

          nodeStream.on('error', (err: Error) => {
            console.error('Stream error:', err);
            controller.error(err);
          });
        },
      });

      return new Response(webStream, {
        status: 206,
        headers: {
          'Content-Range': `bytes ${start}-${end}/${totalSize}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': String(contentLength),
          'Content-Type': contentType,
          'Cache-Control': 'public, max-age=3600',
        },
      });
    }

    // --- No Range header: stream the entire file ---
    const webStream = new ReadableStream({
      start(controller) {
        const nodeStream = stream as NodeJS.ReadableStream & {
          on: (
            event: string,
            handler: (...args: unknown[]) => void
          ) => void;
        };

        nodeStream.on('data', (chunk: Buffer) => {
          controller.enqueue(new Uint8Array(chunk));
        });

        nodeStream.on('end', () => {
          controller.close();
        });

        nodeStream.on('error', (err: Error) => {
          console.error('Stream error:', err);
          controller.error(err);
        });
      },
    });

    return new Response(webStream, {
      status: 200,
      headers: {
        'Content-Length': String(totalSize),
        'Content-Type': contentType,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'public, max-age=3600',
      },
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
