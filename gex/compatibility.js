import { inspectJavaLesson, javaEnvironment } from './java.js';
async function executableFolder(lesson) {
  if (!lesson.folder) return null;
  let folder = lesson.folder;
  const directories = (lesson.path || lesson.handle.name).split('/').slice(0, -1);
  for (const name of directories) folder = await folder.getDirectoryHandle(name);
  return folder;
}
async function children(folder) {
  const entries = new Map();
  if (folder?.kind === 'directory')
    for await (const [name, handle] of folder.entries()) entries.set(name.toLowerCase(), handle);
  return entries;
}
export async function inspectUnityLesson(lesson) {
  const folder = await executableFolder(lesson);
  if (!folder) return null;
  const executable = (lesson.path || lesson.handle.name).split('/').at(-1);
  const root = await children(folder);
  const dataName = executable.replace(/\.exe$/i, '').toLowerCase() + '_data';
  const data = await children(root.get(dataName));
  const [managed, il2cpp] = await Promise.all([
    children(data.get('managed')),
    children(data.get('il2cpp_data')),
  ]);
  const metadata = await children(il2cpp.get('metadata'));
  const hasManagedEngine = [...managed.keys()].some(name => /^unityengine(?:\..+)?\.dll$/.test(name));
  const hasMetadata = metadata.get('global-metadata.dat')?.kind === 'file';
  const hasEngine = root.get('unityplayer.dll')?.kind === 'file';
  const hasData = ['globalgamemanagers', 'maindata', 'data.unity3d'].some(name => data.get(name)?.kind === 'file');
  const hasAssembly = root.get('gameassembly.dll')?.kind === 'file';
  if (!hasEngine && !hasData && !hasManagedEngine && !(hasAssembly && hasMetadata)) return null;
  const hasMono = root.get('monobleedingedge')?.kind === 'directory' ||
    root.get('mono')?.kind === 'directory' || data.get('mono')?.kind === 'directory' || hasManagedEngine;
  return {
    backend: hasAssembly || hasMetadata ? 'il2cpp' : hasMono ? 'mono' : 'unknown',
    windows64: await isWindows64(lesson.handle),
  };
}
async function isWindows64(handle) {
  const file = await handle.getFile();
  const header = new DataView(await file.slice(0, 64).arrayBuffer());
  if (header.byteLength < 64 || header.getUint16(0, true) !== 0x5a4d) return false;
  const offset = header.getUint32(60, true);
  if (offset > file.size - 6) return false;
  const pe = new DataView(await file.slice(offset, offset + 6).arrayBuffer());
  return pe.byteLength === 6 && pe.getUint32(0, true) === 0x4550 && pe.getUint16(4, true) === 0x8664;
}
export const expandedMemoryUnavailable = 'This game needs the memory64 Wine runtime. The installed Wine build is missing its matching DLL modules.';
export async function lessonCompatibility(lesson, { d3d = false, memory64 = true, unity: inspected } = {}) {
  if (lesson.requiresMemory64 && !memory64) throw new Error(expandedMemoryUnavailable);
  const [unity, java] = await Promise.all([inspected ?? inspectUnityLesson(lesson), inspectJavaLesson(lesson)]);
  const root = await children(await executableFolder(lesson));
  const qt = root.has('qt6widgets.dll') || root.has('qt5widgets.dll');
  const env = { ...javaEnvironment(java, lesson.javaCompatibilityLearned ? lesson.javaMode : 'auto'),
    ...(qt ? { QT_STYLE_OVERRIDE: 'fusion', QT_QUICK_BACKEND: 'software', QSG_RHI_BACKEND: 'opengl' } : {}),
  };
  if (!unity) return { java, args: [], env: { ...env, ...(lesson.requiresMemory64 ? { GEX_MEM64: '1' } : {}) } };
  return {
    java,
    env: { ...env, ...(memory64 && (unity.windows64 || lesson.requiresMemory64) ? { GEX_MEM64: '1' } : {}) },
    args: d3d ? [] : ['-force-glcore'],
  };
}
export function applyLessonCompatibility(build, lesson, compatibility) {
  if (compatibility.env.GEX_MEM64 !== '1') return;
  const image = '/g/' + (lesson.path || lesson.handle.name).replaceAll('\\', '/');
  build.xattrs = {
    ...build.xattrs,
    [image]: {
      ...build.xattrs?.[image],
      'user.gex.mem64': new Uint8Array([49]),
    },
  };
}
