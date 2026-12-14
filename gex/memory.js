export function requestedMemoryMode(exec) {
  if (!(exec instanceof Uint8Array)) return undefined;
  const fields = new TextDecoder().decode(exec).split('\0');
  const argc = Number(fields[1]);
  if (!Number.isSafeInteger(argc) || argc < 0 || argc > fields.length - 3) return undefined;
  const envAt = 2 + argc;
  const envc = Number(fields[envAt]);
  if (!Number.isSafeInteger(envc) || envc < 0 || envc > fields.length - envAt - 1) return undefined;
  let mode;
  for (const entry of fields.slice(envAt + 1, envAt + 1 + envc))
    if (entry.startsWith('GEX_MEM64=')) mode = entry.slice(10) === '1';
  return mode;
}
export async function restoreMemoryModes(kernel, layers) {
  const modes = new Map();
  for (const layer of layers) {
    for (const [path, attributes] of Object.entries(layer.xattrs || {})) {
      const mode = attributes['user.gex.mem64'];
      if (mode !== undefined) modes.set(path, mode);
    }
  }
  for (const [path, value] of modes) {
    const bytes = value instanceof Uint8Array ? value : new TextEncoder().encode(String(value));
    const result = await kernel.r('k_fs_xattr', -1, { in: path }, 1,
      { in: 'user.gex.mem64' }, { in: bytes }, 0);
    if (result < 0) {
      console.error('[gex] memory mode could not be applied:', path, result);
      throw new Error('Game memory mode could not be applied.');
    }
    const check = await kernel.call('k_fs_xattr', -1, { in: path }, 0,
      { in: 'user.gex.mem64' }, { out: Math.max(8, bytes.length) }, 0);
    if (check.r !== bytes.length || !bytes.every((byte, index) => check.out[0]?.[index] === byte))
      throw new Error('Game memory mode could not be verified.');
    console.info('[gex] memory mode applied after restore:', path, new TextDecoder().decode(bytes));
  }
}
