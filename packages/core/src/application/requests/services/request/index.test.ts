import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  InsufficientFundingError,
  RequestConflictError,
  RequestForbiddenError,
  RequestNotFoundError,
  RequestValidationError,
} from '../../../../domain/requests/contracts/errors/index.ts';
import type {
  RequestActor,
  RequestDraft,
} from '../../../../domain/requests/contracts/model/index.ts';
import { availableFunding } from '../../../../domain/requests/rules/index.ts';
import { SqliteRequestRuntime } from '../../../runtime/persistence/sqlite/index.ts';
import { RequestService } from './index.ts';

const caseWorker: RequestActor = { id: 'case', nonprofitId: 'bridge', role: 'case_worker' };
const manager: RequestActor = { id: 'manager', nonprofitId: 'bridge', role: 'program_manager' };
const finance: RequestActor = { id: 'finance', nonprofitId: 'bridge', role: 'finance' };
const other: RequestActor = { id: 'other', nonprofitId: 'harbor', role: 'case_worker' };
const draft: RequestDraft = {
  participantId: 'bridge-p1',
  fundId: 'bridge-general',
  purpose: 'Rent',
  amountCents: 30_000,
};

test('request lifecycle reserves once, rejects without effects, and persists across connections', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'bonterra-core-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const path = join(directory, 'data.sqlite');
  const runtime = new SqliteRequestRuntime(path);
  runtime.seed();
  const service = new RequestService(runtime, () => 'request');
  const pending = await service.create(caseWorker, draft);
  assert.equal(pending.status, 'Pending');
  assert.equal((await fund(runtime)).committedCents, 0);
  assert.equal((await service.approve(manager, pending.id)).status, 'Approved');
  assert.equal((await fund(runtime)).committedCents, 30_000);
  assert.equal(availableFunding(await fund(runtime)), 970_000);
  await assert.rejects(service.approve(manager, pending.id), RequestConflictError);
  assert.equal((await service.pay(finance, pending.id)).status, 'Paid');
  const payment = await runtime.run((store) => store.findPayment('bridge', pending.id));
  assert.ok(payment);
  assert.equal(payment.amountCents, 30_000);
  assert.equal(payment.fundId, 'bridge-general');
  assert.ok(!Number.isNaN(Date.parse(payment.recordedAt)));
  assert.equal((await fund(runtime)).paidCents, 30_000);
  assert.equal((await fund(runtime)).committedCents, 0);
  assert.equal(availableFunding(await fund(runtime)), 970_000);
  await assert.rejects(service.pay(finance, pending.id), RequestConflictError);
  assert.equal(
    (await runtime.run((store) => store.findPayment('bridge', pending.id)))?.id,
    payment.id,
  );
  runtime.close();

  const reopened = new SqliteRequestRuntime(path);
  t.after(() => reopened.close());
  const reloaded = new RequestService(reopened);
  assert.equal((await reloaded.get(caseWorker, pending.id)).status, 'Paid');
  assert.equal((await reloaded.list(manager)).length, 1);
  assert.equal(
    (await reloaded.create(caseWorker, { ...draft, purpose: 'Utilities' })).status,
    'Pending',
  );
  const rejected = (await reloaded.list(manager))[1];
  assert.ok(rejected);
  assert.equal((await reloaded.reject(manager, rejected.id)).status, 'Rejected');
  assert.equal((await fund(reopened)).paidCents, 30_000);
  await assert.rejects(reloaded.approve(manager, rejected.id), RequestConflictError);
});

test('roles, nonprofit boundaries, and invalid inputs do not change business state', async (t) => {
  const runtime = new SqliteRequestRuntime(':memory:');
  runtime.seed();
  t.after(() => runtime.close());
  const service = new RequestService(runtime, () => 'request');
  await assert.rejects(service.create(manager, draft), RequestForbiddenError);
  await assert.rejects(
    service.create(caseWorker, { ...draft, amountCents: 0 }),
    RequestValidationError,
  );
  await assert.rejects(service.get(caseWorker, ''), RequestValidationError);
  await assert.rejects(
    service.create(caseWorker, { ...draft, participantId: 'harbor-p1' }),
    RequestNotFoundError,
  );
  await assert.rejects(
    service.create(caseWorker, { ...draft, fundId: 'harbor-general' }),
    RequestNotFoundError,
  );
  const request = await service.create(caseWorker, draft);
  await assert.rejects(service.get(other, request.id), RequestNotFoundError);
  assert.deepEqual(await service.list(other), []);
  await assert.rejects(service.approve(caseWorker, request.id), RequestForbiddenError);
  await assert.rejects(service.pay(manager, request.id), RequestForbiddenError);
  assert.equal((await service.get(finance, request.id)).status, 'Pending');
  assert.equal((await fund(runtime)).committedCents, 0);
});

test('insufficient funding and rejected requests remain unchanged', async (t) => {
  const runtime = new SqliteRequestRuntime(':memory:');
  runtime.seed();
  t.after(() => runtime.close());
  const service = new RequestService(runtime, () => 'request');
  const request = await service.create(caseWorker, { ...draft, amountCents: 1_000_001 });
  await assert.rejects(service.approve(manager, request.id), InsufficientFundingError);
  assert.equal((await service.get(caseWorker, request.id)).status, 'Pending');
  assert.equal((await fund(runtime)).committedCents, 0);
  await service.reject(manager, request.id);
  await assert.rejects(service.pay(finance, request.id), RequestConflictError);
  assert.equal((await fund(runtime)).paidCents, 0);
});

test('seed is repeatable and reset clears business state without normal startup seeding', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'bonterra-seed-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const path = join(directory, 'data.sqlite');
  const runtime = new SqliteRequestRuntime(path);
  t.after(() => runtime.close());
  assert.equal(await runtime.run((store) => store.findFund('bridge', 'bridge-general')), undefined);
  runtime.seed();
  const service = new RequestService(runtime);
  await service.create(caseWorker, draft);
  runtime.seed();
  assert.equal((await service.list(caseWorker)).length, 1);
  runtime.reset();
  assert.deepEqual(await service.list(caseWorker), []);
  assert.equal((await fund(runtime)).committedCents, 0);
});

test('separate SQLite connections cannot overspend a fund when approvals race', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'bonterra-race-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const path = join(directory, 'data.sqlite');
  const runtime = new SqliteRequestRuntime(path);
  runtime.seed();
  t.after(() => runtime.close());
  let id = 0;
  const service = new RequestService(runtime, () => `request-${++id}`);
  await service.create(caseWorker, { ...draft, amountCents: 600_000 });
  await service.create(caseWorker, { ...draft, amountCents: 600_000 });
  const results = await Promise.all([
    approveInProcess(path, 'request-1'),
    approveInProcess(path, 'request-2'),
  ]);
  assert.deepEqual(results.sort(), ['APPROVED', 'INSUFFICIENT_FUNDING']);
  const requests = await service.list(manager);
  assert.deepEqual(requests.map((request) => request.status).sort(), ['Approved', 'Pending']);
  assert.equal((await fund(runtime)).committedCents, 600_000);
  assert.equal(availableFunding(await fund(runtime)), 400_000);
});

function fund(runtime: SqliteRequestRuntime) {
  return runtime.run((store) => {
    const fund = store.findFund('bridge', 'bridge-general');
    assert.ok(fund);
    return fund;
  });
}

function approveInProcess(path: string, id: string): Promise<string> {
  const runtimeUrl = new URL('../../../runtime/persistence/sqlite/index.ts', import.meta.url).href;
  const serviceUrl = new URL('./index.ts', import.meta.url).href;
  const script = `
    const { SqliteRequestRuntime } = await import(process.argv[1]);
    const { RequestService } = await import(process.argv[2]);
    const runtime = new SqliteRequestRuntime(process.argv[3]);
    const service = new RequestService(runtime);
    try {
      await service.approve({ id: 'manager', nonprofitId: 'bridge', role: 'program_manager' }, process.argv[4]);
      console.log('APPROVED');
    } catch (error) {
      console.log(error.code ?? 'UNKNOWN');
    } finally {
      runtime.close();
    }
  `;
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      ['--input-type=module', '-e', script, runtimeUrl, serviceUrl, path, id],
      {
        env: { ...process.env, NODE_NO_WARNINGS: '1' },
      },
    );
    let output = '';
    let errors = '';
    child.stdout.on('data', (chunk) => {
      output += String(chunk);
    });
    child.stderr.on('data', (chunk) => {
      errors += String(chunk);
    });
    child.once('error', reject);
    child.once('close', (code) => {
      if (code !== 0) reject(new Error(`Approval process failed: ${errors}`));
      else resolve(output.trim());
    });
  });
}
