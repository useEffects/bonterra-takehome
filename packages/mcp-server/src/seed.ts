import { join } from 'node:path';
import { SqliteRequestRuntime } from '@bonterra/core';

const runtime = new SqliteRequestRuntime(
  process.env.BONTERRA_DB_PATH ?? join(process.cwd(), '.bonterra', 'data.sqlite'),
);
try {
  if (process.argv.includes('--reset')) runtime.reset();
  else runtime.seed();
} finally {
  runtime.close();
}
