export function toWebStream(
  stream: NodeJS.ReadableStream | ReadableStream<Uint8Array>
): ReadableStream<Uint8Array> {
  const webStream = stream as ReadableStream<Uint8Array>;

  if (typeof webStream.getReader === 'function') {
    return webStream;
  }

  const nodeStream = stream as NodeJS.ReadableStream & {
    on: (event: string, handler: (...args: unknown[]) => void) => void;
  };

  return new ReadableStream<Uint8Array>({
    start(controller) {
      nodeStream.on('data', (chunk: Buffer) => {
        controller.enqueue(new Uint8Array(chunk));
      });

      nodeStream.on('end', () => {
        controller.close();
      });

      nodeStream.on('error', (err: Error) => {
        controller.error(err);
      });
    },
  });
}
