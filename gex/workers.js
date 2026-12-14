export function trackLessonWorkers(target = globalThis, { onRuntimeWarning } = {}) {
  const NativeWorker = target.Worker;
  const workers = new Set();
  const ScopedWorker = new Proxy(NativeWorker, {
    construct(Worker, args) {
      const worker = new Worker(...args);
      workers.add(worker);
      const diagnostic = event => {
        const data = event.data;
        if (data?.kind !== 'ubichi-runtime-warning') return;
        event.stopImmediatePropagation();
        if (typeof data.message === 'string') onRuntimeWarning?.(data.message.slice(0, 2048));
      };
      if (onRuntimeWarning) worker.addEventListener('message', diagnostic);
      const terminate = worker.terminate.bind(worker);
      worker.terminate = () => {
        workers.delete(worker);
        if (onRuntimeWarning) worker.removeEventListener('message', diagnostic);
        return terminate();
      };
      return worker;
    },
  });
  target.Worker = ScopedWorker;
  return {
    dispose() {
      for (const worker of workers) worker.terminate();
      workers.clear();
      if (target.Worker === ScopedWorker) target.Worker = NativeWorker;
    },
  };
}
