import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { RequestActor } from '../../../../domain/requests/contracts/model/index.ts';
import { AccessDeniedError, CatalogNotFoundError } from '../../../../domain/shared/access/index.ts';
import { SqliteRuntime } from '../../../runtime/persistence/sqlite/index.ts';
import { ParticipantService } from './index.ts';

const actor: RequestActor = { id: 'staff', nonprofitId: 'bridge', role: 'case_worker' };

test('participant lookup and listing are scoped to the caller nonprofit', async (t) => {
  const runtime = new SqliteRuntime(':memory:');
  runtime.seed();
  t.after(() => runtime.close());
  const service = new ParticipantService(runtime);
  assert.deepEqual(await service.get(actor, 'bridge-p1'), {
    id: 'bridge-p1',
    nonprofitId: 'bridge',
    name: 'Avery Morgan',
  });
  assert.deepEqual(
    (await service.list(actor)).map((participant) => participant.id),
    ['bridge-p1', 'bridge-p2'],
  );
  assert.deepEqual(
    (await service.list({ ...actor, nonprofitId: 'harbor' })).map((participant) => participant.id),
    ['harbor-p1', 'harbor-p2'],
  );
  await assert.rejects(service.get(actor, 'harbor-p1'), CatalogNotFoundError);
  await assert.rejects(service.get({ ...actor, nonprofitId: '' }, 'bridge-p1'), AccessDeniedError);
});
