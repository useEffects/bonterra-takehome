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

  assertError(
    await mockCall(manager, 'request_approve', { requestId: created.id }),
    'REQUEST_CONFLICT',
  );
  assertError(
    await mockCall(finance, 'request_pay', { requestId: created.id }),
    'REQUEST_CONFLICT',
  );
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
});

test('missing and unknown fixture identities are rejected through MCP', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'bonterra-auth-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const path = join(directory, 'data.sqlite');
  const missing = await connect(path);
  const unknown = await connect(path, 'toString');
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

async function connect(path: string, staffId?: string): Promise<Client> {
  const client = new Client({ name: 'bonterra-test', version: '0.0.0' });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL('./index.ts', import.meta.url))],
    env: {
      ...getDefaultEnvironment(),
      BONTERRA_DB_PATH: path,
      ...(staffId ? { BONTERRA_STAFF_ID: staffId } : {}),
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
  ]);
  assert.equal(error.statusCode, statuses.get(code));
}
