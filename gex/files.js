import { programDirectory } from './mount.js';
let builtins;
async function wineLibraries() {
  builtins ||= Promise.all(['pieces.json', 'lazy.json'].map(async name => {
    const response = await fetch(new URL(`./w64/project/build/web/${name}`, import.meta.url));
    if (!response.ok) throw new Error('Program library information could not load. Try again.');
    return response.json();
  })).then(([pieces, lazy]) => {
    const names = new Set((pieces.files || []).map(([path]) => path.split('/').at(-1).toLowerCase()));
    for (const [path] of lazy.files || []) names.add(path.split('/').at(-1).toLowerCase());
    return names;
  }).catch(error => { builtins = null; throw error; });
  return builtins;
}
export async function importedLibraries(file) {
  const read = async (offset, length) => {
    if (offset < 0 || length < 0 || offset + length > file.size) throw new Error('Invalid executable header.');
    return new DataView(await file.slice(offset, offset + length).arrayBuffer());
  };
  if (file.size < 64) return [];
  const dos = await read(0, 64);
  if (dos.getUint16(0, true) !== 0x5a4d) return [];
  const peAt = dos.getUint32(60, true);
  const pe = await read(peAt, 24);
  if (pe.getUint32(0, true) !== 0x4550) return [];
  const sectionCount = pe.getUint16(6, true), optionalSize = pe.getUint16(20, true);
  if (sectionCount > 96 || optionalSize < 112 || optionalSize > 4096) return [];
  const optional = await read(peAt + 24, optionalSize);
  const magic = optional.getUint16(0, true), dataAt = magic === 0x20b ? 112 : magic === 0x10b ? 96 : -1;
  if (dataAt < 0 || dataAt + 16 > optionalSize) return [];
  const importRva = optional.getUint32(dataAt + 8, true), importSize = optional.getUint32(dataAt + 12, true);
  if (!importRva || !importSize) return [];
  const sections = await read(peAt + 24 + optionalSize, sectionCount * 40);
  const offsetOf = rva => {
    if (rva < optional.getUint32(60, true)) return rva;
    for (let at = 0; at < sections.byteLength; at += 40) {
      const start = sections.getUint32(at + 12, true), rawSize = sections.getUint32(at + 16, true);
      if (rva >= start && rva - start < rawSize) return sections.getUint32(at + 20, true) + rva - start;
    }
    throw new Error('Invalid executable import table.');
  };
  const imports = [], tableAt = offsetOf(importRva);
  for (let i = 0; i < Math.min(Math.floor(importSize / 20), 512); i++) {
    const descriptor = await read(tableAt + i * 20, 20);
    const nameRva = descriptor.getUint32(12, true);
    if (!nameRva) break;
    const at = offsetOf(nameRva), bytes = new Uint8Array((await read(at, Math.min(260, file.size - at))).buffer);
    const end = bytes.indexOf(0);
    if (end < 0) throw new Error('Invalid library name in executable.');
    const name = new TextDecoder().decode(bytes.subarray(0, end));
    if (!name || /[\\/\x00-\x1f:]/.test(name) || name === '.' || name === '..') throw new Error('Invalid library name in executable.');
    imports.push(name);
  }
  return [...new Set(imports)];
}
export async function validateProgramFiles(lesson, { libraries } = {}) {
  const executable = await lesson.handle.getFile();
  const imports = await importedLibraries(executable);
  if (!imports.length) return;
  const standard = new Set([...(libraries || await wineLibraries())].map(name => name.toLowerCase()));
  const directory = programDirectory(lesson);
  const executablePath = '/' + (lesson.path || lesson.handle.name).replaceAll('\\', '/');
  const base = executablePath.slice(0, executablePath.lastIndexOf('/') + 1);
  const pending = [{ path: executablePath, imports }];
  const checked = new Set([executablePath.toLowerCase()]);
  const missing = new Map();
  for (let at = 0; at < pending.length; at++) {
    const current = pending[at];
    for (const name of current.imports) {
      const key = name.toLowerCase();
      if (standard.has(key) || /^(?:api|ext)-ms-/i.test(name)) continue;
      const path = base + name;
      if (checked.has(path.toLowerCase())) continue;
      let file;
      try { file = await directory.open(path, { read: true }); }
      catch (error) {
        if (!['ENOENT', 'EISDIR'].includes(error.code)) throw error;
        if (!missing.has(key)) missing.set(key, { file: name, requiredBy: current.path });
        continue;
      }
      checked.add(path.toLowerCase());
      pending.push({ path, imports: await importedLibraries(file) });
    }
  }
  if (missing.size) {
    const dependencies = [...missing.values()];
    const files = dependencies.map(item => item.file);
    const error = new Error(`Missing ${files.slice(0, 3).join(', ')}. Choose the complete program folder, including its DLLs and data.`);
    error.code = 'MISSING_PROGRAM_FILES'; error.files = files; error.dependencies = dependencies; throw error;
  }
}
