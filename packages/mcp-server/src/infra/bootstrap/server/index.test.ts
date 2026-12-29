import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { SqliteRequestRuntime } from '@bonterra/core';
import { AIMessage, AIMessageChunk } from '@langchain/core/messages';
import { FakeStreamingChatModel } from '@langchain/core/utils/testing';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import {
  getDefaultEnvironment,
  StdioClientTransport,
} from '@modelcontextprotocol/sdk/client/stdio.js';
import { z } from 'zod';

const request = z.object({
  id: z.string(),
  nonprofitId: z.string(),
  participantId: z.string(),
  fundId: z.string(),
  purpose: z.string(),
  amountCents: z.number().int(),
  status: z.enum(['Pending', 'Approved', 'Rejected', 'Paid']),
});
const resultSchema = z.object({ request });

test('LangChain mock LLM drives discovery and the request lifecycle through MCP stdio', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'bonterra-mcp-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const path = join(directory, 'data.sqlite');
  const runtime = new SqliteRequestRuntime(path);
  runtime.seed();
  runtime.close();

  const caseWorker = await connect(path, 'bridge-caseworker');
  const manager = await connect(path, 'bridge-manager');
  const finance = await connect(path, 'bridge-finance');
  const harbor = await connect(path, 'harbor-caseworker');
  t.after(async () => {
    await Promise.all([caseWorker.close(), manager.close(), finance.close(), harbor.close()]);
  });

  const tools = (await caseWorker.listTools()).tools;
  assert.deepEqual(tools.map((tool) => tool.name).sort(), [
    'fund_get',
    'fund_list',
    'funding_summary',
    'participant_get',
    'participant_list',
    'request_approve',
    'request_create',
    'request_get',
    'request_list',
    'request_pay',
    'request_reject',
  ]);
  assert.ok(tools.every((tool) => tool.description && tool.inputSchema && tool.outputSchema));

  const created = resultSchema.parse(
    (
      await mockCall(caseWorker, 'request_create', {
        participantId: 'bridge-p1',
        fundId: 'bridge-general',
        purpose: 'Rent',
        amountCents: 30_000,
      })
    ).structuredContent,
  ).request;
  assert.equal(created.status, 'Pending');

  const approved = resultSchema.parse(
    (await mockCall(manager, 'request_approve', { requestId: created.id })).structuredContent,
  ).request;
  assert.equal(approved.status, 'Approved');
  const paid = resultSchema.parse(
    (await mockCall(finance, 'request_pay', { requestId: created.id })).structuredContent,
  ).request;
  assert.equal(paid.status, 'Paid');
  const retrieved = resultSchema.parse(
    (await mockCall(caseWorker, 'request_get', { requestId: created.id })).structuredContent,
  ).request;
  assert.deepEqual(retrieved, paid);

  const approvalError = await mockCall(manager, 'request_approve', { requestId: created.id });
  assertError(approvalError, 'REQUEST_CONFLICT');
  assert.equal(
    errorMessage(approvalError),
    'This request cannot be approved in its current state.',
  );
  const paymentError = await mockCall(finance, 'request_pay', { requestId: created.id });
  assertError(paymentError, 'REQUEST_CONFLICT');
  assert.equal(errorMessage(paymentError), 'This request cannot be paid in its current state.');
  assertError(
    await mockCall(caseWorker, 'request_approve', { requestId: created.id }),
    'FORBIDDEN',
  );
  assertError(await mockCall(harbor, 'request_get', { requestId: created.id }), 'NOT_FOUND');
  assertError(
    await mockCall(caseWorker, 'request_create', {
      participantId: 'bridge-p1',
      fundId: 'bridge-general',
      purpose: 'Rent',
      amountCents: -1,
    }),
    'VALIDATION_ERROR',
  );
  assert.equal(
    errorMessage(
      await mockCall(caseWorker, 'request_create', {
        participantId: 'bridge-p1',
        fundId: 'bridge-general',
        purpose: 'Rent',
        amountCents: -1,
      }),
    ),
    'Provide a participant, fund, purpose, and positive whole-cent amount.',
  );

  const second = resultSchema.parse(
    (
      await mockCall(caseWorker, 'request_create', {
        participantId: 'bridge-p1',
        fundId: 'bridge-general',
        purpose: 'Utilities',
        amountCents: 10_000,
      })
    ).structuredContent,
  ).request;
  const rejected = resultSchema.parse(
    (await mockCall(manager, 'request_reject', { requestId: second.id })).structuredContent,
  ).request;
  assert.equal(rejected.status, 'Rejected');
  const listed = z
    .object({ requests: z.array(request) })
    .parse((await mockCall(caseWorker, 'request_list', {})).structuredContent);
  assert.deepEqual(
    listed.requests.map((item) => item.status),
    ['Paid', 'Rejected'],
  );
  assertError(
    await mockCall(manager, 'request_approve', { requestId: second.id }),
    'REQUEST_CONFLICT',
  );
  assertError(await mockCall(finance, 'request_pay', { requestId: second.id }), 'REQUEST_CONFLICT');
  assert.equal(
    (await caseWorker.callTool({ name: 'request_edit', arguments: { requestId: second.id } }))
      .isError,
    true,
  );
});

test('missing and unknown fixture selectors use the constant test user', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'bonterra-auth-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const path = join(directory, 'data.sqlite');
  const runtime = new SqliteRequestRuntime(path);
  runtime.seed();
  runtime.close();
  const missing = await connect(path);
  const unknown = await connect(path, 'toString');
  t.after(async () => {
    await Promise.all([missing.close(), unknown.close()]);
  });
  assert.deepEqual(
    (await missing.callTool({ name: 'request_list', arguments: {} })).structuredContent,
    { requests: [] },
  );
  assert.deepEqual(
    (await unknown.callTool({ name: 'request_list', arguments: {} })).structuredContent,
    { requests: [] },
  );
  const created = resultSchema.parse(
    (
      await missing.callTool({
        name: 'request_create',
        arguments: {
          participantId: 'bridge-p1',
          fundId: 'bridge-general',
          purpose: 'Rent',
          amountCents: 100,
        },
      })
    ).structuredContent,
  ).request;
  assert.equal(created.nonprofitId, 'bridge');
  assert.equal(
    z
      .object({ requests: z.array(request) })
      .parse((await unknown.callTool({ name: 'request_list', arguments: {} })).structuredContent)
      .requests.length,
    1,
  );
});

test('strict fixture mode rejects missing and unknown selectors without authentication infrastructure', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'bonterra-strict-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const path = join(directory, 'data.sqlite');
  const missing = await connect(path, undefined, true);
  const unknown = await connect(path, 'unknown', true);
  t.after(async () => {
    await Promise.all([missing.close(), unknown.close()]);
  });
  assertError(
    await missing.callTool({ name: 'request_list', arguments: {} }),
    'AUTHENTICATION_ERROR',
  );
  assertError(
    await unknown.callTool({ name: 'request_list', arguments: {} }),
    'AUTHENTICATION_ERROR',
  );
});

test('MCP catalog lookup and funding summaries stay scoped and reflect each lifecycle step', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'bonterra-catalog-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const path = join(directory, 'data.sqlite');
  const runtime = new SqliteRequestRuntime(path);
  runtime.seed();
  runtime.close();
  const worker = await connect(path, 'bridge-caseworker');
  const manager = await connect(path, 'bridge-manager');
  const finance = await connect(path, 'bridge-finance');
  const harbor = await connect(path, 'harbor-caseworker');
  t.after(async () => {
    await Promise.all([worker.close(), manager.close(), finance.close(), harbor.close()]);
  });
  const participant = z
    .object({ participant: z.object({ id: z.string(), name: z.string() }) })
    .parse(
      (
        await worker.callTool({
          name: 'participant_get',
          arguments: { participantId: 'bridge-p1' },
        })
      ).structuredContent,
    ).participant;
  assert.equal(participant.name, 'Avery Morgan');
  const participants = z
    .object({ participants: z.array(z.object({ id: z.string() })) })
    .parse(
      (await worker.callTool({ name: 'participant_list', arguments: {} })).structuredContent,
    ).participants;
  assert.deepEqual(
    participants.map((item) => item.id),
    ['bridge-p1', 'bridge-p2'],
  );
  assertError(
    await worker.callTool({ name: 'participant_get', arguments: { participantId: 'harbor-p1' } }),
    'NOT_FOUND',
  );
  assertError(
    await worker.callTool({ name: 'fund_get', arguments: { fundId: 'harbor-general' } }),
    'NOT_FOUND',
  );
  const fund = z
    .object({ fund: z.object({ id: z.string(), name: z.string(), availableCents: z.number() }) })
    .parse(
      (await worker.callTool({ name: 'fund_get', arguments: { fundId: 'bridge-general' } }))
        .structuredContent,
    ).fund;
  assert.equal(fund.name, 'General Assistance');
  assert.equal(fund.availableCents, 1_000_000);
  assert.equal(
    z
      .object({ funds: z.array(z.object({ id: z.string() })) })
      .parse((await worker.callTool({ name: 'fund_list', arguments: {} })).structuredContent).funds
      .length,
    2,
  );
  assert.deepEqual(
    z
      .object({ participants: z.array(z.object({ id: z.string() })) })
      .parse((await harbor.callTool({ name: 'participant_list', arguments: {} })).structuredContent)
      .participants.map((item) => item.id),
    ['harbor-p1', 'harbor-p2'],
  );
  const fundSchema = z.object({
    id: z.string(),
    allocationCents: z.number(),
    committedCents: z.number(),
    paidCents: z.number(),
    availableCents: z.number(),
  });
  const summary = async (fundId?: string) =>
    z
      .object({ funds: z.array(fundSchema) })
      .parse(
        (await worker.callTool({ name: 'funding_summary', arguments: fundId ? { fundId } : {} }))
          .structuredContent,
      ).funds;
  assert.equal((await summary()).length, 2);
  assert.equal((await summary('bridge-general'))[0]?.availableCents, 1_000_000);
  const created = resultSchema.parse(
    (
      await worker.callTool({
        name: 'request_create',
        arguments: {
          participantId: 'bridge-p1',
          fundId: 'bridge-general',
          purpose: 'Rent',
          amountCents: 30_000,
        },
      })
    ).structuredContent,
  ).request;
  assert.equal((await summary('bridge-general'))[0]?.availableCents, 1_000_000);
  await manager.callTool({ name: 'request_approve', arguments: { requestId: created.id } });
  assert.equal((await summary('bridge-general'))[0]?.committedCents, 30_000);
  assert.equal((await summary('bridge-general'))[0]?.availableCents, 970_000);
  await finance.callTool({ name: 'request_pay', arguments: { requestId: created.id } });
  assert.deepEqual((await summary('bridge-general'))[0], {
    id: 'bridge-general',
    allocationCents: 1_000_000,
    committedCents: 0,
    paidCents: 30_000,
    availableCents: 970_000,
  });
  assertError(
    await finance.callTool({ name: 'request_pay', arguments: { requestId: created.id } }),
    'REQUEST_CONFLICT',
  );
  assert.equal((await summary('bridge-general'))[0]?.paidCents, 30_000);
});

test('MCP enforces invalid actions and competing approvals without overspending', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'bonterra-scenarios-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const path = join(directory, 'data.sqlite');
  const runtime = new SqliteRequestRuntime(path);
  runtime.seed();
  runtime.close();
  const worker = await connect(path, 'bridge-caseworker');
  const managerA = await connect(path, 'bridge-manager');
  const managerB = await connect(path, 'bridge-manager');
  const finance = await connect(path, 'bridge-finance');
  t.after(async () => {
    await Promise.all([worker.close(), managerA.close(), managerB.close(), finance.close()]);
  });
  const draft = {
    participantId: 'bridge-p1',
    fundId: 'bridge-general',
    purpose: 'Rent',
    amountCents: 600_000,
  };
  const first = resultSchema.parse(
    (await worker.callTool({ name: 'request_create', arguments: draft })).structuredContent,
  ).request;
  const second = resultSchema.parse(
    (await worker.callTool({ name: 'request_create', arguments: draft })).structuredContent,
  ).request;
  assertError(await finance.callTool({ name: 'request_create', arguments: draft }), 'FORBIDDEN');
  assertError(await managerA.callTool({ name: 'request_create', arguments: draft }), 'FORBIDDEN');
  assertError(
    await managerA.callTool({ name: 'request_pay', arguments: { requestId: first.id } }),
    'FORBIDDEN',
  );
  assertError(
    await worker.callTool({ name: 'request_reject', arguments: { requestId: first.id } }),
    'FORBIDDEN',
  );
  assertError(
    await finance.callTool({ name: 'request_pay', arguments: { requestId: first.id } }),
    'REQUEST_CONFLICT',
  );
  assertError(
    await worker.callTool({
      name: 'request_create',
      arguments: { ...draft, participantId: 'harbor-p1' },
    }),
    'NOT_FOUND',
  );
  assertError(
    await worker.callTool({
      name: 'request_create',
      arguments: { ...draft, fundId: 'harbor-general' },
    }),
    'NOT_FOUND',
  );
  assertError(
    await worker.callTool({ name: 'request_create', arguments: { ...draft, purpose: ' ' } }),
    'VALIDATION_ERROR',
  );
  assert.equal(
    (await worker.callTool({ name: 'request_create', arguments: { ...draft, amountCents: 1.5 } }))
      .isError,
    true,
  );
  const race = await Promise.all([
    managerA.callTool({ name: 'request_approve', arguments: { requestId: first.id } }),
    managerB.callTool({ name: 'request_approve', arguments: { requestId: second.id } }),
  ]);
  assert.equal(race.filter((result) => !result.isError).length, 1);
  assert.equal(race.filter((result) => result.isError).length, 1);
  const failed = race.find((result) => result.isError);
  assert.ok(failed);
  assertError(failed, 'INSUFFICIENT_FUNDING');
  const summary = z
    .object({
      funds: z.array(z.object({ committedCents: z.number(), availableCents: z.number() })),
    })
    .parse(
      (await worker.callTool({ name: 'funding_summary', arguments: { fundId: 'bridge-general' } }))
        .structuredContent,
    ).funds[0];
  assert.equal(summary?.committedCents, 600_000);
  assert.equal(summary?.availableCents, 400_000);
});

async function connect(path: string, staffId?: string, requireIdentity = false): Promise<Client> {
  const client = new Client({ name: 'bonterra-test', version: '0.0.0' });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: ['--import', 'tsx', fileURLToPath(new URL('../../../index.ts', import.meta.url))],
    env: {
      ...getDefaultEnvironment(),
      BONTERRA_DB_PATH: path,
      ...(staffId ? { BONTERRA_TEST_USER: staffId } : {}),
      ...(requireIdentity ? { BONTERRA_REQUIRE_IDENTITY: 'true' } : {}),
    },
    stderr: 'pipe',
  });
  await client.connect(transport);
  return client;
}

async function mockCall(client: Client, name: string, args: Record<string, unknown>) {
  const tools = (await client.listTools()).tools;
  const model = new FakeStreamingChatModel({
    responses: [new AIMessage('')],
    chunks: [
      new AIMessageChunk({
        content: '',
        tool_calls: [{ name, args, id: 'mock-call', type: 'tool_call' }],
      }),
    ],
  });
  const bound = model.bindTools(
    tools.map((tool) => ({
      name: tool.name,
      ...(tool.description ? { description: tool.description } : {}),
      schema: { ...tool.inputSchema },
    })),
  );
  const response = await bound.invoke('Choose the requested MCP tool.');
  const call = response.tool_calls?.[0];
  assert.ok(call);
  assert.equal(call.name, name);
  return client.callTool({ name: call.name, arguments: call.args });
}

function assertError(result: Awaited<ReturnType<Client['callTool']>>, code: string): void {
  assert.equal(result.isError, true);
  const error = z
    .object({
      error: z.object({ statusCode: z.number().int(), code: z.literal(code), message: z.string() }),
    })
    .parse(result.structuredContent).error;
  const statuses = new Map([
    ['AUTHENTICATION_ERROR', 401],
    ['VALIDATION_ERROR', 400],
    ['FORBIDDEN', 403],
    ['NOT_FOUND', 404],
    ['REQUEST_CONFLICT', 409],
    ['INSUFFICIENT_FUNDING', 409],
  ]);
  assert.equal(error.statusCode, statuses.get(code));
}

function errorMessage(result: Awaited<ReturnType<Client['callTool']>>): string {
  return z.object({ error: z.object({ message: z.string() }) }).parse(result.structuredContent)
    .error.message;
}
