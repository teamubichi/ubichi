function fsError(code, message) {
  return Object.assign(new Error(message), { code });
}
export function programDirectory(lesson) {
  const root = lesson.folder;
  const single = lesson.handle;
  const denied = () => { throw fsError('EROFS', 'The program directory is read only.'); };
  async function child(directory, name, type) {
    for (const kind of type ? [type] : ['file', 'directory']) {
      try {
        return await directory[kind === 'file' ? 'getFileHandle' : 'getDirectoryHandle'](name);
      } catch (error) {
        if (!['NotFoundError', 'TypeMismatchError'].includes(error.name)) throw error;
      }
    }
    for await (const [entryName, handle] of directory.entries()) {
      if (entryName.toLowerCase() !== name.toLowerCase()) continue;
      if (type && handle.kind !== type) throw fsError('ENOTDIR', 'This is not a program folder.');
      return handle;
    }
    throw fsError('ENOENT', 'Program file not found.');
  }
  async function entry(path) {
    const parts = path.split('/').filter(Boolean);
    if (parts.some(part => part === '.' || part === '..' || part.includes('\0')))
      throw fsError('ENOENT', 'Invalid program path.');
    if (!root) {
      if (!parts.length) return { kind: 'directory' };
      if (parts.length === 1 && parts[0].toLowerCase() === single.name.toLowerCase()) return single;
      throw fsError('ENOENT', 'Program file not found.');
    }
    let handle = root;
    try {
      for (let i = 0; i < parts.length; i++) {
        handle = await child(handle, parts[i], i < parts.length - 1 ? 'directory' : undefined);
      }
      return handle;
    } catch (error) {
      if (error.name === 'NotFoundError' || error.name === 'TypeMismatchError')
        throw fsError('ENOENT', 'Program file not found.');
      throw error;
    }
  }
  return {
    async stat(path) {
      const handle = await entry(path);
      if (handle.kind === 'directory') return { type: 'directory', size: 0, mode: 0o755, mtime: 0 };
      const file = await handle.getFile();
      return { type: 'file', size: file.size, mode: /\.exe$/i.test(handle.name) ? 0o755 : 0o644, mtime: file.lastModified };
    },
    async readdir(path) {
      const handle = await entry(path);
      if (handle.kind !== 'directory') throw fsError('ENOTDIR', 'This is not a program folder.');
      if (!root) return [{ name: single.name, type: 'file' }];
      const children = [];
      for await (const [name, child] of handle.entries())
        children.push({ name, type: child.kind === 'directory' ? 'directory' : 'file' });
      return children;
    },
    async open(path, flags) {
      if (flags.write || flags.create || flags.truncate || flags.append) denied();
      const handle = await entry(path);
      if (handle.kind !== 'file') throw fsError('EISDIR', 'This is a program folder.');
      return handle.getFile();
    },
    async read(file, offset, length) {
      return new Uint8Array(await file.slice(offset, offset + length).arrayBuffer());
    },
    async close() {},
    write: denied, mkdir: denied, unlink: denied, rename: denied,
  };
}
