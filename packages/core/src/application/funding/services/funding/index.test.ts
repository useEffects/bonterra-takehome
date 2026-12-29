import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { RequestActor } from '../../../../domain/requests/contracts/model/index.ts';
import { AccessDeniedError, CatalogNotFoundError } from '../../../../domain/shared/access/index.ts';
import { SqliteRuntime } from '../../../runtime/persistence/sqlite/index.ts';
import { RequestService } from '../../../requests/services/request/index.ts';
import { FundingService } from './index.ts';

const actor: RequestActor = { id: 'staff', nonprofitId: 'bridge', role: 'case_worker' };
const manager: RequestActor = { ...actor, role: 'program_manager' };
const finance: RequestActor = { ...actor, role: 'finance' };

test('fund lookup and summaries expose exact allocation, committed, paid and available cents', async (t) => {
  const runtime = new SqliteRuntime(':memory:');
  runtime.seed();
  t.after(() => runtime.close());
  const funding = new FundingService(runtime);
  const requests = new RequestService(runtime);
  assert.deepEqual(await funding.get(actor, 'bridge-general'), {
    id: 'bridge-general',
    nonprofitId: 'bridge',
    name: 'General Assistance',
    allocationCents: 1_000_000,
    committedCents: 0,
    paidCents: 0,
    availableCents: 1_000_000,
  });
  assert.deepEqual(
    (await funding.list(actor)).map((fund) => fund.id),
    ['bridge-general', 'bridge-utilities'],
  );
  const request = await requests.create(actor, {
    participantId: 'bridge-p1',
    fundId: 'bridge-general',
    purpose: 'Rent',
    amountCents: 30_000,
  });
  assert.equal((await funding.summary(actor, 'bridge-general'))[0]?.availableCents, 1_000_000);
  await requests.approve(manager, request.id);
  assert.equal((await funding.get(actor, 'bridge-general')).availableCents, 970_000);
  await requests.pay(finance, request.id);
  const paid = (await funding.summary(actor, 'bridge-general'))[0];
  assert.equal(paid?.committedCents, 0);
  assert.equal(paid?.paidCents, 30_000);
  assert.equal(paid?.availableCents, 970_000);
  assert.equal((await funding.summary(actor)).length, 2);
  await assert.rejects(funding.get(actor, 'harbor-general'), CatalogNotFoundError);
  await assert.rejects(funding.list({ ...actor, nonprofitId: '' }), AccessDeniedError);
});
