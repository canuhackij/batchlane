# Batchlane

Batchlane is a tiny, dependency-free JavaScript utility for running async work with a concurrency limit. It keeps results in input order, stops scheduling after a failure, and accepts an `AbortSignal` for cooperative cancellation.

## Install

```bash
npm install github:canuhackij/batchlane
```

Requires Node.js 18 or later.

## Example

```js
import { mapLimit, mapLimitSettled } from 'batchlane';

const users = ['u-1', 'u-2', 'u-3'];
const profiles = await mapLimit(users, 2, async (id) => fetchProfile(id));

const checks = await mapLimitSettled(users, 3, async (id) => runCheck(id));
```

`mapLimit` runs no more than `limit` mapper calls at once and returns values in the original order. If a mapper rejects, Batchlane stops assigning new items, waits for already-running calls to settle, then rethrows the first error. In-flight work can be cancelled only when the mapper observes the supplied signal.

`mapLimitSettled` uses the same scheduling rules but returns `{ status, value }` or `{ status, reason }` for each item, so individual failures do not stop the batch.

## API

### `mapLimit(items, limit, mapper, { signal? })`

- `items`: any synchronous iterable.
- `limit`: positive integer maximum number of concurrent mapper calls.
- `mapper(item, index, { signal })`: async or synchronous task function.
- Returns a promise for results in input order.
- Throws `RangeError` for an invalid limit and `TypeError` when mapper is not a function.

### `mapLimitSettled(items, limit, mapper, { signal? })`

Same arguments and ordering as `mapLimit`. Resolves each item to a standard fulfilled or rejected result object.

## Limits

The iterable is materialized into an array before work begins. Cancellation prevents new work from being scheduled, but the mapper must use the signal to stop an already-running operation. This helper does not retry work or enforce request rates over time.

This initial version was built with AI assistance. Review and adapt the package before using it in a production system.

## License

MIT. See [LICENSE](LICENSE).
