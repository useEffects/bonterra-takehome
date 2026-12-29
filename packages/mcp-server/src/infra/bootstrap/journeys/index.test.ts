import assert from 'node:assert/strict';
import { test } from 'node:test';
import { z } from 'zod';
import { Journey } from './index.ts';

test('CUJO: case worker submits, manager approves, finance pays, and the case worker returns', async (t) => {
  const journey = new Journey();
  t.after(() => journey.close());
  const worker = await journey.stdio('bridge-caseworker');
  const manager = await journey.stdio('bridge-manager');
  const finance = await journey.stdio('bridge-finance');

  assert.equal((await worker.participant('bridge-p1')).name, 'Avery Morgan');
  assert.equal((await worker.fund('bridge-general')).availableCents, 1_000_000);
  const submitted = await worker.submit('bridge-p1', 'bridge-general', 'Rent', 30_000);
  assert.equal(submitted.status, 'Pending');
  assert.equal((await worker.fund('bridge-general')).committedCents, 0);
  assert.equal((await manager.request(submitted.id)).status, 'Pending');

  assert.equal((await manager.approve(submitted.id)).status, 'Approved');
  assert.deepEqual(await worker.fund('bridge-general'), {
    id: 'bridge-general',
    nonprofitId: 'bridge',
    name: 'General Assistance',
    allocationCents: 1_000_000,
    committedCents: 30_000,
    paidCents: 0,
    availableCents: 970_000,
  });
  assert.equal((await finance.request(submitted.id)).status, 'Approved');
  assert.equal((await finance.pay(submitted.id)).status, 'Paid');
  assert.deepEqual(await finance.fund('bridge-general'), {
    id: 'bridge-general',
    nonprofitId: 'bridge',
    name: 'General Assistance',
    allocationCents: 1_000_000,
    committedCents: 0,
    paidCents: 30_000,
    availableCents: 970_000,
  });

  await worker.reconnect();
  assert.equal((await worker.request(submitted.id)).status, 'Paid');
  assert.equal((await worker.requests()).length, 1);
  await finance.error('request_pay', { requestId: submitted.id }, 'REQUEST_CONFLICT', 409);
  await manager.error('request_approve', { requestId: submitted.id }, 'REQUEST_CONFLICT', 409);
  assert.equal((await worker.fund('bridge-general')).paidCents, 30_000);
  assert.deepEqual(worker.history.slice(-3), ['request_get', 'request_list', 'fund_get']);
});

test('CUJO: rejection preserves funding and the case worker recovers with a corrected request', async (t) => {
  const journey = new Journey();
  t.after(() => journey.close());
  const worker = await journey.stdio('bridge-caseworker');
  const manager = await journey.stdio('bridge-manager');
  const finance = await journey.stdio('bridge-finance');

  const original = await worker.submit('bridge-p1', 'bridge-general', 'Rent', 40_000);
  assert.equal((await manager.reject(original.id)).status, 'Rejected');
  assert.equal((await worker.request(original.id)).status, 'Rejected');
  assert.equal((await worker.fund('bridge-general')).availableCents, 1_000_000);
  await manager.error('request_approve', { requestId: original.id }, 'REQUEST_CONFLICT', 409);
  await finance.error('request_pay', { requestId: original.id }, 'REQUEST_CONFLICT', 409);

  const corrected = await worker.submit('bridge-p1', 'bridge-general', 'Utilities', 25_000);
  assert.notEqual(corrected.id, original.id);
  assert.equal((await manager.approve(corrected.id)).status, 'Approved');
  assert.equal((await finance.pay(corrected.id)).status, 'Paid');
  await worker.reconnect();
  assert.deepEqual(
    (await worker.requests()).map((request) => [request.id, request.status]),
    [
      [original.id, 'Rejected'],
      [corrected.id, 'Paid'],
    ],
  );
  assert.equal((await worker.fund('bridge-general')).paidCents, 25_000);
});

test('CUJO: competing approvals exhaust the budget and staff recover with the remaining amount', async (t) => {
  const journey = new Journey();
  t.after(() => journey.close());
  const worker = await journey.stdio('bridge-caseworker');
  const managerA = await journey.stdio('bridge-manager');
  const managerB = await journey.stdio('bridge-manager');
  const finance = await journey.stdio('bridge-finance');

  const first = await worker.submit('bridge-p1', 'bridge-general', 'Rent', 600_000);
  const second = await worker.submit('bridge-p2', 'bridge-general', 'Rent', 600_000);
  const race = await Promise.all([
    managerA.call('request_approve', { requestId: first.id }),
    managerB.call('request_approve', { requestId: second.id }),
  ]);
  assert.equal(race.filter((result) => !result.isError).length, 1);
  const failed = race.find((result) => result.isError);
  assert.ok(failed);
  assert.equal(
    z.object({ error: z.object({ code: z.string() }) }).parse(failed.structuredContent).error.code,
    'INSUFFICIENT_FUNDING',
  );
  const states = await worker.requests();
  const winner = states.find((request) => request.status === 'Approved');
  const loser = states.find((request) => request.status === 'Pending');
  assert.ok(winner);
  assert.ok(loser);
  assert.equal((await worker.fund('bridge-general')).committedCents, 600_000);
  assert.equal((await worker.fund('bridge-general')).availableCents, 400_000);
  await managerA.error('request_approve', { requestId: loser.id }, 'INSUFFICIENT_FUNDING', 409);
  assert.equal((await worker.request(loser.id)).status, 'Pending');

  await finance.pay(winner.id);
  assert.equal((await worker.fund('bridge-general')).availableCents, 400_000);
  const recovery = await worker.submit('bridge-p2', 'bridge-general', 'Utilities', 400_000);
  await managerB.approve(recovery.id);
  await finance.pay(recovery.id);
  const final = await worker.fund('bridge-general');
  assert.equal(final.committedCents, 0);
  assert.equal(final.paidCents, 1_000_000);
  assert.equal(final.availableCents, 0);
  assert.equal((await worker.request(loser.id)).status, 'Pending');
});

test('CUJO: nonprofits stay isolated across handoffs, reconnects, and separate funding', async (t) => {
  const journey = new Journey();
  t.after(() => journey.close());
  const bridge = await journey.stdio('bridge-caseworker');
  const bridgeManager = await journey.stdio('bridge-manager');
  const harbor = await journey.stdio('harbor-caseworker');
  const harborManager = await journey.stdio('harbor-manager');
  const harborFinance = await journey.stdio('harbor-finance');

  const bridgeRequest = await bridge.submit('bridge-p1', 'bridge-general', 'Rent', 20_000);
  assert.deepEqual(await harbor.requests(), []);
  await harbor.error('request_get', { requestId: bridgeRequest.id }, 'NOT_FOUND', 404);
  await harbor.error('participant_get', { participantId: 'bridge-p1' }, 'NOT_FOUND', 404);
  await harbor.error('fund_get', { fundId: 'bridge-general' }, 'NOT_FOUND', 404);
  const harborRequest = await harbor.submit('harbor-p1', 'harbor-general', 'Rent', 15_000);
  await harborManager.approve(harborRequest.id);
  await harborFinance.pay(harborRequest.id);
  await bridgeManager.approve(bridgeRequest.id);
  await bridge.reconnect();
  await harbor.reconnect();
  assert.deepEqual(
    (await bridge.requests()).map((request) => request.id),
    [bridgeRequest.id],
  );
  assert.deepEqual(
    (await harbor.requests()).map((request) => request.id),
    [harborRequest.id],
  );
  assert.equal((await bridge.fund('bridge-general')).committedCents, 20_000);
  assert.equal((await harbor.fund('harbor-general')).paidCents, 15_000);
});

test('CUJO: invalid actions and role mistakes do not alter state; staff recover and continue', async (t) => {
  const journey = new Journey();
  t.after(() => journey.close());
  const missing = await journey.stdio(undefined, true);
  const unknown = await journey.stdio('unknown', true);
  await missing.error('request_list', {}, 'AUTHENTICATION_ERROR', 401);
  await unknown.error('request_list', {}, 'AUTHENTICATION_ERROR', 401);
  const worker = await journey.stdio('bridge-caseworker');
  const manager = await journey.stdio('bridge-manager');
  const finance = await journey.stdio('bridge-finance');

  await worker.error(
    'request_create',
    { participantId: 'bridge-p1', fundId: 'bridge-general', purpose: 'Rent', amountCents: -1 },
    'VALIDATION_ERROR',
    400,
  );
  await worker.error(
    'request_create',
    { participantId: 'bridge-p1', fundId: 'bridge-general', purpose: ' ', amountCents: 100 },
    'VALIDATION_ERROR',
    400,
  );
  assert.deepEqual(await worker.requests(), []);
  const request = await worker.submit('bridge-p1', 'bridge-general', 'Rent', 10_000);
  await worker.error('request_approve', { requestId: request.id }, 'FORBIDDEN', 403);
  await worker.error('request_reject', { requestId: request.id }, 'FORBIDDEN', 403);
  await manager.error('request_pay', { requestId: request.id }, 'FORBIDDEN', 403);
  await finance.error(
    'request_create',
    { participantId: 'bridge-p1', fundId: 'bridge-general', purpose: 'Rent', amountCents: 100 },
    'FORBIDDEN',
    403,
  );
  assert.equal((await worker.request(request.id)).status, 'Pending');
  assert.equal((await worker.fund('bridge-general')).committedCents, 0);
  await manager.approve(request.id);
  await finance.pay(request.id);
  assert.equal((await worker.request(request.id)).status, 'Paid');
});

test('CUJO: finance reviews approved work, retries safely, and cannot pay pending or rejected requests', async (t) => {
  const journey = new Journey();
  t.after(() => journey.close());
  const worker = await journey.stdio('bridge-caseworker');
  const manager = await journey.stdio('bridge-manager');
  const finance = await journey.stdio('bridge-finance');
  const pending = await worker.submit('bridge-p1', 'bridge-general', 'Rent', 10_000);
  const rejected = await worker.submit('bridge-p2', 'bridge-general', 'Utilities', 5_000);
  await manager.reject(rejected.id);
  await finance.error('request_pay', { requestId: pending.id }, 'REQUEST_CONFLICT', 409);
  await finance.error('request_pay', { requestId: rejected.id }, 'REQUEST_CONFLICT', 409);
  await manager.approve(pending.id);
  assert.equal((await finance.request(pending.id)).status, 'Approved');
  await finance.pay(pending.id);
  await finance.reconnect();
  assert.equal((await finance.request(pending.id)).status, 'Paid');
  await finance.error('request_pay', { requestId: pending.id }, 'REQUEST_CONFLICT', 409);
  assert.equal((await finance.fund('bridge-general')).paidCents, 10_000);
  assert.equal((await finance.fund('bridge-general')).committedCents, 0);
});

test('CUJO: managers review the queue, reject unsuitable work, and approve remaining requests', async (t) => {
  const journey = new Journey();
  t.after(() => journey.close());
  const worker = await journey.stdio('bridge-caseworker');
  const manager = await journey.stdio('bridge-manager');
  const first = await worker.submit('bridge-p1', 'bridge-general', 'Rent', 10_000);
  const second = await worker.submit('bridge-p2', 'bridge-general', 'Utilities', 5_000);
  assert.deepEqual(
    (await manager.requests()).map((request) => [request.id, request.status]),
    [
      [first.id, 'Pending'],
      [second.id, 'Pending'],
    ],
  );
  await manager.reject(first.id);
  await manager.approve(second.id);
  await manager.reconnect();
  assert.deepEqual(
    (await manager.requests()).map((request) => [request.id, request.status]),
    [
      [first.id, 'Rejected'],
      [second.id, 'Approved'],
    ],
  );
  assert.equal((await manager.fund('bridge-general')).committedCents, 5_000);
});

test('CUJO: an HTTP session stays stable across calls and a new session sees persisted state', async (t) => {
  const journey = new Journey();
  t.after(() => journey.close());
  const first = await journey.http('bridge-caseworker');
  const sessionId = first.sessionId;
  assert.ok(sessionId);
  await first.ok('participant_list');
  const request = await first.submit('bridge-p1', 'bridge-general', 'Rent', 12_000);
  assert.equal(first.sessionId, sessionId);
  assert.equal((await first.request(request.id)).status, 'Pending');
  assert.equal(first.sessionId, sessionId);
  const second = await journey.http('bridge-caseworker');
  assert.notEqual(second.sessionId, sessionId);
  assert.equal((await second.request(request.id)).status, 'Pending');
  await first.close();
  await second.reconnect();
  assert.equal((await second.request(request.id)).status, 'Pending');
});

test('CUJO: a case worker can continue from HTTP to legacy SSE without losing work', async (t) => {
  const journey = new Journey();
  t.after(() => journey.close());
  const http = await journey.http('bridge-caseworker');
  const request = await http.submit('bridge-p1', 'bridge-general', 'Rent', 8_000);
  const sse = await journey.sse('bridge-caseworker');
  assert.equal((await sse.request(request.id)).status, 'Pending');
  assert.equal((await sse.fund('bridge-general')).availableCents, 1_000_000);
});

test('CUJO: the default constant user can submit and reconnect without authentication', async (t) => {
  const journey = new Journey();
  t.after(() => journey.close());
  const worker = await journey.stdio(undefined, false);
  const request = await worker.submit('bridge-p1', 'bridge-general', 'Rent', 7_000);
  await worker.reconnect();
  assert.equal((await worker.request(request.id)).nonprofitId, 'bridge');
  assert.equal((await worker.request(request.id)).status, 'Pending');
});
