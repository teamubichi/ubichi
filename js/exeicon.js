export async function exeIcon(file) {
  const header = new DataView(await file.slice(0, 65536).arrayBuffer());
  if (header.byteLength < 64 || header.getUint16(0, true) !== 0x5a4d) throw new Error('Choose a Windows EXE file.');
  try {
    const pe = header.getUint32(60, true);
    if (pe + 256 > header.byteLength || header.getUint32(pe, true) !== 0x4550) return null;
    const count = header.getUint16(pe + 6, true);
    const optional = pe + 24;
    const size = header.getUint16(pe + 20, true);
    const directory = optional + (header.getUint16(optional, true) === 0x20b ? 112 : 96) + 16;
    const resourceRva = header.getUint32(directory, true);
    const resourceSize = header.getUint32(directory + 4, true);
    if (!resourceRva || resourceSize > 16777216) return null;
    function offset(rva) {
      for (let i = 0; i < Math.min(count, 96); i++) {
        const section = optional + size + i * 40;
        const address = header.getUint32(section + 12, true);
        const length = header.getUint32(section + 16, true);
        if (rva >= address && rva - address < length) return header.getUint32(section + 20, true) + rva - address;
      }
      throw new Error('Invalid EXE resource');
    }
    const root = new DataView(await file.slice(offset(resourceRva), offset(resourceRva) + resourceSize).arrayBuffer());
    function entries(at) {
      const count = root.getUint16(at + 12, true) + root.getUint16(at + 14, true);
      if (count > 4096) throw new Error('Invalid resource directory');
      return Array.from({ length: count }, (_, i) => {
        const entry = at + 16 + i * 8;
        const raw = root.getUint32(entry + 4, true);
        return { id: root.getUint32(entry, true), directory: Boolean(raw & 0x80000000), at: raw & 0x7fffffff };
      });
    }
    function leaf(entry, depth = 0) {
      if (!entry || depth > 4) throw new Error('Invalid icon directory');
      return entry.directory ? leaf(entries(entry.at)[0], depth + 1) : entry.at;
    }
    async function bytes(entry) {
      const data = leaf(entry);
      const at = offset(root.getUint32(data, true));
      const size = root.getUint32(data + 4, true);
      if (size > 2097152) throw new Error('Icon is too large');
      return new Uint8Array(await file.slice(at, at + size).arrayBuffer());
    }
    const types = entries(0);
    const groups = types.find(item => item.id === 14);
    const icons = types.find(item => item.id === 3);
    if (!groups || !icons) return null;
    const group = new DataView((await bytes(groups)).buffer);
    const choices = Array.from({ length: Math.min(group.getUint16(4, true), 128) }, (_, i) => ({ at: 6 + i * 14, width: group.getUint8(6 + i * 14) || 256 }));
    const best = choices.sort((a, b) => b.width - a.width)[0];
    if (!best) return null;
    const image = await bytes(entries(icons.at).find(item => item.id === group.getUint16(best.at + 12, true)));
    const ico = new Uint8Array(22 + image.length);
    const view = new DataView(ico.buffer);
    view.setUint16(2, 1, true); view.setUint16(4, 1, true);
    ico.set(new Uint8Array(group.buffer, best.at, 8), 6);
    view.setUint32(14, image.length, true); view.setUint32(18, 22, true);
    ico.set(image, 22);
    const bitmap = await createImageBitmap(new Blob([ico], { type: 'image/x-icon' }));
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    canvas.getContext('2d').drawImage(bitmap, 0, 0, 256, 256);
    bitmap.close();
    return await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', 0.85));
  } catch { return null; }
}
