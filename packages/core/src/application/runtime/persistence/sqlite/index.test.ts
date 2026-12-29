import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { SqliteRuntime } from './index.ts';

test('existing databases gain catalog names without losing fixture balances', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'bonterra-migration-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const path = join(directory, 'data.sqlite');
  const old = new DatabaseSync(path);
  old.exec(`
    CREATE TABLE participants (nonprofit_id TEXT NOT NULL, id TEXT NOT NULL, PRIMARY KEY(nonprofit_id,id));
    CREATE TABLE funds (nonprofit_id TEXT NOT NULL, id TEXT NOT NULL, allocation_cents INTEGER NOT NULL, committed_cents INTEGER NOT NULL DEFAULT 0, paid_cents INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(nonprofit_id,id));
    INSERT INTO participants VALUES ('bridge','bridge-p1');
    INSERT INTO funds VALUES ('bridge','bridge-general',1000000,100,0);
  `);
  old.close();
  const runtime = new SqliteRuntime(path);
  t.after(() => runtime.close());
  runtime.seed();
  const fund = await runtime.read((store) => store.findFund('bridge', 'bridge-general'));
  const participant = await runtime.read((store) => store.findParticipant('bridge', 'bridge-p1'));
  assert.equal(fund?.name, 'General Assistance');
  assert.equal(fund?.committedCents, 100);
  assert.equal(participant?.name, 'Avery Morgan');
});
