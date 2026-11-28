/**
 * JSON file store — the only place that knows how the data is persisted.
 *
 * This is deliberately the smallest possible "database": a JSON array on disk
 * with atomic writes. The rest of the BFF only talks to the repository
 * interface in `employee.repository.mjs`, so pointing the app at a real
 * backend later means replacing that repository and nothing else.
 */

import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

/**
 * Creates a store that reads/writes a JSON document with serialised writes.
 *
 * @template T
 * @param {object} options
 * @param {string} options.file absolute path of the JSON file
 * @param {() => T} options.initial value written on first run
 */
export function createJsonStore({ file, initial }) {
  /** @type {T | null} */
  let cache = null;
  /** Writes are chained so two concurrent requests cannot interleave. */
  let queue = Promise.resolve();
  /** Single-flight guard: concurrent first reads share one load. */
  let loading = null;

  async function load() {
    try {
      const raw = await readFile(file, 'utf8');
      cache = JSON.parse(raw);
    } catch (error) {
      if (error.code !== 'ENOENT') {
        throw error;
      }
      // First run: materialise the seed so the file becomes the source of truth.
      cache = initial();
      await write(cache);
    }

    return cache;
  }

  async function read() {
    if (cache !== null) {
      return cache;
    }

    // Without this, two callers can both see `cache === null` and write the
    // seed to the same `.tmp` file, so one of the renames fails with ENOENT.
    if (loading === null) {
      loading = load().finally(() => {
        loading = null;
      });
    }

    return loading;
  }

  async function write(value) {
    await mkdir(dirname(file), { recursive: true });
    // Unique per write, so a stray concurrent write can never collide on the
    // same temp path (rename is atomic either way).
    const temp = `${file}.${process.pid}.${Math.random().toString(36).slice(2, 8)}.tmp`;
    await writeFile(temp, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
    // Rename is atomic on the same volume, so a crash never leaves half a file.
    await rename(temp, file);
  }

  return {
    read,

    /**
     * Applies a mutation to the stored value and persists the result.
     *
     * @param {(current: T) => T} mutate must not mutate its argument
     * @returns {Promise<T>} the new value
     */
    update(mutate) {
      const run = queue.then(async () => {
        const current = await read();
        const next = mutate(current);
        cache = next;
        await write(next);
        return next;
      });

      // Keep the chain alive even if one write fails.
      queue = run.then(
        () => undefined,
        () => undefined,
      );

      return run;
    },
  };
}
