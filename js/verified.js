export function streamWasm(payload, onProgress = () => {}, onError = () => {}) {
  const total = payload.bytes || payload.size;
  let index = 0, received = 0;
  const stream = new ReadableStream({
    type: 'bytes',
    async pull(controller) {
      if (index === payload.parts.length) { controller.close(); return; }
      const part = payload.parts[index];
      try {
        const response = await fetch(part.file);
        if (!response.ok) throw Error('Missing file');
        const bytes = new Uint8Array(await response.arrayBuffer());
        if (bytes.byteLength !== part.bytes || bytes.byteLength > 20000000) throw Error('Incomplete file');
        const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(value => value.toString(16).padStart(2, '0')).join('');
        if (hash !== part.sha256) throw Error('Damaged file');
        received += bytes.byteLength;
        if (received > total || index + 1 === payload.parts.length && received !== total) throw Error('Incomplete files');
        index++; onProgress(received, total); controller.enqueue(bytes);
      } catch (error) { onError(error); controller.error(error); }
    },
  });
  return (imports, receive) => {
    WebAssembly.instantiateStreaming(new Response(stream, { headers: { 'Content-Type': 'application/wasm' } }), imports)
      .then(compiled => receive(compiled.instance, compiled.module)).catch(onError);
    return {};
  };
}
