import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { SqliteRuntime } from '@bonterra/core';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import {
  getDefaultEnvironment,
  StdioClientTransport,
} from '@modelcontextprotocol/sdk/client/stdio.js';
import { z } from 'zod';

const request = z.object({
  id: z.string(),
  status: z.enum(['Pending', 'Approved', 'Rejected', 'Paid']),
});
const fund = z.object({
  id: z.string(),
  nonprofitId: z.string(),
  name: z.string(),
  allocationCents: z.number(),
  committedCents: z.number(),
  paidCents: z.number(),
  availableCents: z.number(),
});

export interface DemoResult {
  tools: string[];
  requestId: string;
  states: string[];
  funding: z.infer<typeof fund>;
}

export async function runDemo(database?: string, reset = false): Promise<DemoResult> {
  const temporary =
    database === undefined ? mkdtempSync(join(tmpdir(), 'bonterra-demo-')) : undefined;
  const path = database ?? (temporary ? join(temporary, 'data.sqlite') : '');
  if (!path) throw new Error('Demo database path is required.');
  const runtime = new SqliteRuntime(path);
  const clients: Client[] = [];
  try {
    if (reset) runtime.reset();
    else runtime.seed();
    runtime.close();
    const worker = await connect(path, 'bridge-caseworker');
    clients.push(worker);
    const manager = await connect(path, 'bridge-manager');
    clients.push(manager);
    const finance = await connect(path, 'bridge-finance');
    clients.push(finance);
    const tools = (await worker.listTools()).tools.map((tool) => tool.name).sort();
    await call(worker, 'participant_get', { participantId: 'bridge-p1' });
    await call(worker, 'fund_get', { fundId: 'bridge-general' });
    const created = z.object({ request }).parse(
      (
        await call(worker, 'request_create', {
          participantId: 'bridge-p1',
          fundId: 'bridge-general',
          purpose: 'Rent',
          amountCents: 30_000,
        })
      ).structuredContent,
    ).request;
    const approved = z
      .object({ request })
      .parse(
        (await call(manager, 'request_approve', { requestId: created.id })).structuredContent,
      ).request;
    const paid = z
      .object({ request })
      .parse(
        (await call(finance, 'request_pay', { requestId: created.id })).structuredContent,
      ).request;
    const retrieved = z
      .object({ request })
      .parse(
        (await call(worker, 'request_get', { requestId: created.id })).structuredContent,
      ).request;
    const summary = z
      .object({ funds: z.array(fund) })
      .parse(
        (await call(worker, 'funding_summary', { fundId: 'bridge-general' })).structuredContent,
      ).funds[0];
    if (!summary) throw new Error('Funding summary was empty.');
    return {
      tools,
      requestId: created.id,
      states: [created.status, approved.status, paid.status, retrieved.status],
      funding: summary,
    };
  } finally {
    runtime.close();
    await Promise.all(clients.map((client) => client.close()));
    if (temporary) rmSync(temporary, { recursive: true, force: true });
  }
}

async function connect(database: string, fixture: string): Promise<Client> {
  const client = new Client({ name: 'bonterra-demo', version: '0.0.0' });
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: ['--import', 'tsx', fileURLToPath(new URL('../../../index.ts', import.meta.url))],
      env: {
        ...getDefaultEnvironment(),
        BONTERRA_DB_PATH: database,
        BONTERRA_TEST_USER: fixture,
        BONTERRA_REQUIRE_IDENTITY: 'true',
      },
      stderr: 'pipe',
    }),
  );
  return client;
}

async function call(client: Client, name: string, args: Record<string, unknown>) {
  const result = await client.callTool({ name, arguments: args });
  if (result.isError) throw new Error(JSON.stringify(result.structuredContent ?? result.content));
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const database = process.env.BONTERRA_DB_PATH ?? option('--db');
  const result = await runDemo(database, process.argv.includes('--reset'));
  console.log(JSON.stringify(result, null, 2));
}

function option(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
}
