import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { RequestService, SqliteRequestRuntime } from '@bonterra/core';

test('the separate seed command is repeatable and reset clears requests', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'bonterra-seed-cli-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const path = join(directory, 'data.sqlite');
  const seed = fileURLToPath(new URL('./index.ts', import.meta.url));
  const env = { ...process.env, BONTERRA_DB_PATH: path, NODE_NO_WARNINGS: '1' };
  assert.equal(spawnSync(process.execPath, [seed], { env }).status, 0);
  const runtime = new SqliteRequestRuntime(path);
  t.after(() => runtime.close());
  const service = new RequestService(runtime);
  const actor = { id: 'case', nonprofitId: 'bridge', role: 'case_worker' } as const;
  await service.create(actor, {
    participantId: 'bridge-p1',
    fundId: 'bridge-general',
    purpose: 'Rent',
    amountCents: 30_000,
  });
  assert.equal(spawnSync(process.execPath, [seed], { env }).status, 0);
  assert.equal((await service.list(actor)).length, 1);
  assert.equal(spawnSync(process.execPath, [seed, '--reset'], { env }).status, 0);
  assert.deepEqual(await service.list(actor), []);
});
