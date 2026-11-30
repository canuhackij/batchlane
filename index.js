function validateLimit(limit) {
  if (!Number.isInteger(limit) || limit < 1) {
    throw new RangeError('limit must be a positive integer');
  }
}

function abortError(signal) {
  const error = new Error('The operation was aborted.', { cause: signal?.reason });
  error.name = 'AbortError';
  return error;
}

/**
 * Map an iterable with bounded concurrency while preserving input order.
 * If a mapper rejects, no more items are scheduled; in-flight work is awaited
 * before the first rejection is rethrown.
 *
 * @template T, R
 * @param {Iterable<T>} items
 * @param {number} limit
 * @param {(item: T, index: number, context: {signal?: AbortSignal}) => R | Promise<R>} mapper
 * @param {{signal?: AbortSignal}} [options]
 * @returns {Promise<R[]>}
 */
export async function mapLimit(items, limit, mapper, options = {}) {
  validateLimit(limit);
  if (typeof mapper !== 'function') throw new TypeError('mapper must be a function');

  const values = Array.from(items);
  const { signal } = options;
  if (signal?.aborted) throw abortError(signal);
  if (values.length === 0) return [];

  const results = new Array(values.length);
  let cursor = 0;
  let firstFailure;

  async function worker() {
    while (true) {
      if (signal?.aborted || firstFailure) return;
      const index = cursor++;
      if (index >= values.length) return;
      try {
        results[index] = await mapper(values[index], index, { signal });
      } catch (error) {
        firstFailure = { error };
        return;
      }
    }
  }

  const workerCount = Math.min(limit, values.length);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  if (firstFailure) throw firstFailure.error;
  if (signal?.aborted) throw abortError(signal);
  return results;
}

/**
 * Like mapLimit, but resolve each mapper result to a settled-result object.
 * The returned array remains in input order even when work finishes out of order.
 *
 * @template T, R
 * @param {Iterable<T>} items
 * @param {number} limit
 * @param {(item: T, index: number, context: {signal?: AbortSignal}) => R | Promise<R>} mapper
 * @param {{signal?: AbortSignal}} [options]
 * @returns {Promise<Array<{status: 'fulfilled', value: R} | {status: 'rejected', reason: unknown}>>}
 */
export function mapLimitSettled(items, limit, mapper, options = {}) {
  return mapLimit(items, limit, async (item, index, context) => {
    try {
      return { status: 'fulfilled', value: await mapper(item, index, context) };
    } catch (reason) {
      return { status: 'rejected', reason };
    }
  }, options);
}
