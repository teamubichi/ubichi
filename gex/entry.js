import { library } from '../js/library.js';
import { needsMemory64 } from './runtime.js';
const id = new URLSearchParams(location.search).get('game');
let memory64 = false;
try {
  const lesson = id && await library('readonly', table => table.get(id));
  memory64 = !!lesson && await needsMemory64(lesson);
} catch (error) { console.warn('Runtime selection:', error); }
await import(memory64 ? './player64.js' : './player.js');
