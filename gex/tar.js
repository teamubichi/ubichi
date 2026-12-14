export async function readLocalTar(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Local game files could not load.');
  const { n: tar } = await import('./w64/app-ubichi-qt20261201.mjs');
  const parser = new tar.TarStream();
  const reader = response.body.getReader();
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      parser.push(value);
    }
    parser.end();
    return parser.take();
  } catch (error) {
    await reader.cancel(error).catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }
}
