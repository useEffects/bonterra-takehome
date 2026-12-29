import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { RequestService, SqliteRequestRuntime } from '@bonterra/core';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { SSEClientTransport } from '@modelcontextprotocol/sdk/client/sse.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { z } from 'zod';
import { createMcpApplication } from '../../bootstrap/server/index.ts';

test('HTTP and legacy SSE share the same domain tools and bubble core errors', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'bonterra-http-'));
  const runtime = new SqliteRequestRuntime(join(directory, 'data.sqlite'));
  runtime.seed();
  const application = new RequestService(runtime);
  const app = await createMcpApplication(application, 'bridge-caseworker');
  const http = await app.listen('127.0.0.1', 0);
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
  const app = await createMcpApplication(application, 'bridge-caseworker', true);
  const http = await app.listen('127.0.0.1', 0);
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

test('CLI transport flags expose HTTP and SSE endpoints', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'bonterra-cli-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const path = join(directory, 'data.sqlite');
  const runtime = new SqliteRequestRuntime(path);
  runtime.seed();
  runtime.close();
  for (const mode of ['http', 'sse'] as const) {
    const child = spawn(
      process.execPath,
      [
        '--import',
        'tsx',
        fileURLToPath(new URL('../../../index.ts', import.meta.url)),
        '--transport',
        mode,
        '--port',
        '0',
      ],
      {
        env: {
          ...process.env,
          BONTERRA_DB_PATH: path,
          BONTERRA_TEST_USER: 'bridge-caseworker',
          NODE_NO_WARNINGS: '1',
        },
        stdio: ['ignore', 'ignore', 'pipe'],
      },
    );
    t.after(async () => {
      if (child.exitCode === null) {
        const exited = new Promise<void>((resolve) => child.once('exit', () => resolve()));
        child.kill('SIGTERM');
        await exited;
      }
    });
    const url = await listeningUrl(child);
    const client = new Client({ name: 'cli-test', version: '0.0.0' });
    await client.connect(
      mode === 'http'
        ? new StreamableHTTPClientTransport(new URL('/mcp', url))
        : new SSEClientTransport(new URL('/sse', url)),
    );
    assert.equal((await client.listTools()).tools.length, 6);
    await client.close();
    await stop(child);
  }
});

async function stop(child: ReturnType<typeof spawn>): Promise<void> {
  if (child.exitCode === null) {
    const exited = new Promise<void>((resolve) => child.once('exit', () => resolve()));
    child.kill('SIGTERM');
    await exited;
  }
}

function listeningUrl(child: ReturnType<typeof spawn>): Promise<string> {
  return new Promise((resolve, reject) => {
    let output = '';
    const timeout = setTimeout(
      () => reject(new Error('MCP CLI did not report its HTTP address')),
      10000,
    );
    child.stderr?.on('data', (chunk) => {
      output += String(chunk);
      const match = /Bonterra MCP listening at (http:\/\/[^\s]+)/.exec(output);
      if (match?.[1]) {
        clearTimeout(timeout);
        resolve(match[1]);
      }
    });
    child.once('error', (error) => {
      clearTimeout(timeout);
      reject(error);
    });
    child.once('exit', () => {
      clearTimeout(timeout);
      reject(new Error(`MCP CLI exited: ${output}`));
    });
  });
}
