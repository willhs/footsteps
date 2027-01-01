// One grid worker and the questions waiting on it. This is the one place that matches an answer to its question, asks nothing twice
// while it waits, ignores an answer nobody waits for, and says what happens when the worker dies.
import type { GridAnswers, GridReply, GridRequest } from './gridWorker';
import { createGridWorker } from './gridWorkerClient';
import type { GridData } from './gridData';

type Waiting = {
  what: keyof GridAnswers;
  promise: Promise<unknown>;
  resolve: (answer: never) => void;
  reject: (error: Error) => void;
  onCells?: (cells: GridData) => void;
};

const atOnce = (send: () => void) => send();

export function gridLane() {
  let worker: Worker | null = null;
  /** By the request's `id`, or its year when it asks for a whole year. */
  const waiting = new Map<string | number, Waiting>();

  /** Start the worker, so its script downloads before the first question. */
  function start(): Worker {
    if (worker) return worker;
    worker = createGridWorker();
    worker.onmessage = ({ data }: MessageEvent<GridReply>) => {
      const key = 'id' in data ? data.id : data.year;
      const asked = waiting.get(key);
      if (!asked) return;
      if ('data' in data) {
        asked.onCells?.(data.data); // a whole year's cells, ahead of its snapshot: still waiting
        return;
      }
      waiting.delete(key);
      if ('error' in data) asked.reject(new Error(data.error));
      else asked.resolve((data as unknown as GridAnswers)[asked.what] as never);
    };
    // Everything waiting fails, so whoever still wants it asks again, of a new worker.
    worker.onerror = (event) => {
      const failed = [...waiting.values()];
      waiting.clear();
      worker?.terminate();
      worker = null;
      failed.forEach((asked) => asked.reject(new Error(event.message)));
    };
    return worker;
  }

  /** Ask for `what`; a question already waiting is joined. `via` may hold it back (gridLoader.ts). */
  function ask<K extends keyof GridAnswers>(
    what: K,
    request: GridRequest,
    { via = atOnce, onCells }: { via?: (send: () => void) => void; onCells?: (cells: GridData) => void } = {},
  ): Promise<GridAnswers[K]> {
    const key = 'id' in request ? request.id : request.year;
    const same = waiting.get(key);
    if (same) return same.promise as Promise<GridAnswers[K]>;
    const { promise, resolve, reject } = deferred<GridAnswers[K]>();
    const asked: Waiting = { what, promise, resolve, reject, onCells };
    waiting.set(key, asked);
    via(() => {
      if (waiting.get(key) !== asked) return; // it failed while it was held back
      try {
        start().postMessage(request);
      } catch (error) {
        waiting.delete(key);
        reject(error as Error); // a question that cannot be sent has failed, like one that cannot be answered
      }
    });
    return promise;
  }

  return { start, ask };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}
