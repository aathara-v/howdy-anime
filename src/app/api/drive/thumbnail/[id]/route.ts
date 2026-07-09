import { NextRequest, NextResponse } from 'next/server';
import { getThumbnailStream } from '@/lib/drive';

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

    // Convert the Node.js stream to a Web ReadableStream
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
          console.error('Thumbnail stream error:', err);
          controller.error(err);
        });
      },
    });

    return new Response(webStream, {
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
