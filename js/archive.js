const encoder = new TextEncoder();
function header(name, size, type = '0') {
  const bytes = new Uint8Array(512);
  const put = (offset, text, length) => bytes.set(encoder.encode(text).subarray(0, length), offset);
  const octal = (offset, value, length) => put(offset, value.toString(8).padStart(length - 1, '0') + '\0', length);
  put(0, name, 100);
  octal(100, type === '5' ? 493 : 420, 8);
  octal(108, 0, 8); octal(116, 0, 8);
  octal(124, size, 12); octal(136, 0, 12);
  put(148, '        ', 8); put(156, type, 1);
  put(257, 'ustar\0', 6); put(263, '00', 2);
  const sum = bytes.reduce((total, byte) => total + byte, 0);
  put(148, sum.toString(8).padStart(6, '0') + '\0 ', 8);
  return bytes;
}
export async function lessonArchive(lesson, { extraFiles = [], prefix = 'g' } = {}) {
  if (!/^[a-zA-Z0-9._/-]+$/.test(prefix) || prefix.split('/').some(part => !part || part === '..' || part === '.')) throw new Error('Invalid app folder.');
  const parts = prefix.split('/');
  const chunks = parts.map((_, index) => header(parts.slice(0, index + 1).join('/') + '/', 0, '5'));
  function add(name, file, type = '0') {
    if (encoder.encode(name).length > 99) {
      const long = encoder.encode(name + '\0');
      chunks.push(header('././@LongLink', long.length, 'L'), long, new Uint8Array((512 - long.length % 512) % 512));
    }
    chunks.push(header(name, file?.size || 0, type));
    if (file) chunks.push(file, new Uint8Array((512 - file.size % 512) % 512));
  }
  async function directory(handle, path) {
    let pending = [];
    async function flush() {
      const batch = pending;
      pending = [];
      const files = await Promise.all(batch.map(([, child]) => child.getFile()));
      for (let i = 0; i < batch.length; i++) add(path + batch[i][0], files[i]);
    }
    for await (const [name, child] of handle.entries()) {
      if (child.kind === 'directory') {
        await flush();
        add(path + name + '/', null, '5');
        await directory(child, path + name + '/');
      } else {
        pending.push([name, child]);
        if (pending.length === 8) await flush();
      }
    }
    await flush();
  }
  if (lesson.folder) await directory(lesson.folder, prefix + '/');
  else if (!lesson.desktopOnly) add(prefix + '/' + lesson.handle.name, await lesson.handle.getFile());
  for (const [path, file] of extraFiles) add(path, file);
  chunks.push(new Uint8Array(1024));
  return new Blob(chunks, { type: 'application/x-tar' });
}

export { lessonArchive as "\u0067ameArchive" };
