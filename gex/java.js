async function entries(folder) {
  const result = [];
  if (folder?.kind === 'directory')
    for await (const entry of folder.entries()) result.push(entry);
  return result;
}
export async function inspectJavaLesson(lesson) {
  if (!lesson.folder) return null;
  const parts = (lesson.path || lesson.handle.name).split('/');
  let folder = lesson.folder;
  const parents = [{ folder, path: '' }];
  for (const name of parts.slice(0, -1)) {
    folder = await folder.getDirectoryHandle(name);
    parents.unshift({ folder, path: parts.slice(0, parents.length).join('/') });
  }
  for (const parent of parents) {
    const queue = [{ ...parent, depth: 0 }];
    while (queue.length) {
      const current = queue.shift();
      for (const [name, handle] of await entries(current.folder)) {
        const path = [current.path, name].filter(Boolean).join('/');
        if (handle.kind === 'file' && /^jvm\.dll$/i.test(name)) {
          const home = path.replace(/(?:^|\/)bin\/(?:server\/|client\/)?jvm\.dll$/i, '');
          if (home !== path) return { home: 'Z:\\g\\' + home.replaceAll('/', '\\') };
        }
        if (handle.kind === 'directory' && current.depth < 4 &&
            /^(?:jre.*|jdk.*|java.*|runtime.*|bin|server|client|x64|x86|amd64)$/i.test(name))
          queue.push({ folder: handle, path, depth: current.depth + 1 });
      }
    }
  }
  return null;
}
export function javaEnvironment(java, mode = 'auto') {
  if (!java) return {};
  return {
    ...(java.home ? { JAVA_HOME: java.home, WINEPATH: java.home + '\\bin' } : {}),
    JAVA_TOOL_OPTIONS: '-Xms32m -Xmx512m' + (mode === 'compatible' ? ' -Xint' : ''),
  };
}
export function needsJavaCompatibility(output) {
  return /jvm\.dll|Java Runtime Environment|Java Virtual Machine|Java Runtime/i.test(output) &&
    /EXCEPTION_ACCESS_VIOLATION|SIGSEGV|fatal error|jvm\.dll[^\n]*(?:crash|trap|fault)/i.test(output) &&
    !/could not reserve enough|OutOfMemoryError|unrecognized (?:vm )?option|jvm\.dll[^\n]*(?:not found|could not load)/i.test(output);
}
export async function runWithJavaCompatibility({ game: lesson, java, env, run, remember = async () => {} }) {
  const result = await run(env);
  if (result.code === 0 || lesson.javaCompatibilityLearned || !needsJavaCompatibility(String(result.stdout || '') + String(result.stderr || ''))) return result;
  const learned = { ...lesson, javaMode: 'compatible', javaCompatibilityLearned: true };
  await remember(learned).catch(error => console.warn('Java preference:', error));
  return run({ ...env, ...javaEnvironment(java || {}, 'compatible') });
}
export function javaFailure(output) {
  if (/could not reserve enough space|insufficient memory|native memory allocation|OutOfMemoryError/i.test(output))
    return 'Java ran out of memory. Close other games or tabs and try again.';
  if (/jvm\.dll.*(?:not found|failed|cannot)|(?:failed|unable) to (?:load|locate).*jvm|no (?:suitable )?jvm|could not find.*java/i.test(output))
    return 'Java could not load. Import the complete game folder, including its bundled Java runtime.';
  if (/could not create the java virtual machine|fatal error.*java runtime|EXCEPTION_ACCESS_VIOLATION.*jvm|unrecognized (?:vm )?option/i.test(output))
    return 'Java could not start. Check that the complete program folder and its Java runtime were imported.';
  return null;
}
