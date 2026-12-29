import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { RequestService, SqliteRequestRuntime } from '@bonterra/core';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { SSEClientTransport } from '@modelcontextprotocol/sdk/client/sse.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { z } from 'zod';
import { createMcpServer } from '../server.ts';
import { startHttp } from './http.ts';

test('HTTP and legacy SSE share the same domain tools and bubble core errors', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'bonterra-http-'));
  const runtime = new SqliteRequestRuntime(join(directory, 'data.sqlite'));
  runtime.seed();
  const application = new RequestService(runtime);
  const http = await startHttp(() => createMcpServer(application, 'bridge-caseworker'), {
    host: '127.0.0.1',
    port: 0,
  });
  const modern = new Client({ name: 'http-test', version: '0.0.0' });
  const legacy = new Client({ name: 'sse-test', version: '0.0.0' });
  t.after(async () => {
    await Promise.allSettled([modern.close(), legacy.close()]);
    await http.close();
    runtime.close();
    rmSync(directory, { recursive: true, force: true });
  });
  await modern.connect(new StreamableHTTPClientTransport(new URL('/mcp', http.url)));
  await legacy.connect(new SSEClientTransport(new URL('/sse', http.url)));

  assert.deepEqual(
    (await modern.listTools()).tools.map((tool) => tool.name).sort(),
    (await legacy.listTools()).tools.map((tool) => tool.name).sort(),
  );
  const created = await modern.callTool({
    name: 'request_create',
    arguments: {
      participantId: 'bridge-p1',
      fundId: 'bridge-general',
      purpose: 'Rent',
      amountCents: 30_000,
    },
  });
  const request = z
    .object({ request: z.object({ id: z.string(), status: z.literal('Pending') }) })
    .parse(created.structuredContent).request;
  const retrieved = await legacy.callTool({
    name: 'request_get',
    arguments: { requestId: request.id },
  });
  assert.deepEqual(
    z
      .object({ request: z.object({ id: z.string(), status: z.literal('Pending') }) })
      .parse(retrieved.structuredContent).request,
    request,
  );
  const forbidden = await legacy.callTool({
    name: 'request_approve',
    arguments: { requestId: request.id },
  });
  assert.equal(forbidden.isError, true);
  assert.deepEqual(
    z
      .object({
        error: z.object({
          statusCode: z.literal(403),
          code: z.literal('FORBIDDEN'),
          message: z.string(),
        }),
      })
      .parse(forbidden.structuredContent).error.statusCode,
    403,
  );
});

test('legacy-only mode still exposes SSE and rejects modern HTTP', async (t) => {
  const runtime = new SqliteRequestRuntime(':memory:');
  runtime.seed();
  const application = new RequestService(runtime);
  const http = await startHttp(() => createMcpServer(application, 'bridge-caseworker'), {
    host: '127.0.0.1',
    port: 0,
    legacyOnly: true,
  });
  const client = new Client({ name: 'legacy-test', version: '0.0.0' });
  t.after(async () => {
    await client.close();
    await http.close();
    runtime.close();
  });
  assert.equal((await fetch(new URL('/mcp', http.url))).status, 404);
  await client.connect(new SSEClientTransport(new URL('/sse', http.url)));
  assert.equal((await client.listTools()).tools.length, 6);
});
