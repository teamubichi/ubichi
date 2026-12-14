import { inspectUnityLesson } from './compatibility.js';
export async function needsMemory64(lesson) {
  if (lesson.requiresMemory64) return true;
  const handle = lesson.folder || lesson.handle;
  if (!handle || await handle.queryPermission({ mode: 'read' }) !== 'granted') return false;
  return (await inspectUnityLesson(lesson))?.windows64 === true;
}
