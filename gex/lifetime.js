export async function waitForSessionShutdown(system, code, keepAlive) {
  if (!keepAlive || code !== 0 || system.state.phase !== 'running') return;
  await new Promise(resolve => system.addEventListener('stopped', resolve, { once: true }));
}
