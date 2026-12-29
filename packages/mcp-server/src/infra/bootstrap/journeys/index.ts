import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApplications, SqliteRuntime } from '@bonterra/core';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import {
  getDefaultEnvironment,
  StdioClientTransport,
} from '@modelcontextprotocol/sdk/client/stdio.js';
import { SSEClientTransport } from '@modelcontextprotocol/sdk/client/sse.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { z } from 'zod';
import { createMcpApplication } from '../server/index.ts';

export const requestSchema = z.object({
  id: z.string(),
  nonprofitId: z.string(),
  participantId: z.string(),
  fundId: z.string(),
  purpose: z.string(),
  amountCents: z.number().int(),
  status: z.enum(['Pending', 'Approved', 'Rejected', 'Paid']),
});
export const fundSchema = z.object({
  id: z.string(),
  nonprofitId: z.string(),
  name: z.string(),
  allocationCents: z.number().int(),
  committedCents: z.number().int(),
  paidCents: z.number().int(),
  availableCents: z.number().int(),
});
const participantSchema = z.object({ id: z.string(), nonprofitId: z.string(), name: z.string() });

export type Fixture =
  | 'bridge-caseworker'
  | 'bridge-manager'
  | 'bridge-finance'
  | 'harbor-caseworker'
  | 'harbor-manager'
  | 'harbor-finance';

export class Journey {
  readonly database: string;
  private readonly directory = mkdtempSync(join(tmpdir(), 'bonterra-journey-'));
  private readonly runtime: SqliteRuntime;
  private readonly sessions: JourneySession[] = [];
  private readonly closeHttp: (() => Promise<void>)[] = [];

  constructor() {
    this.database = join(this.directory, 'data.sqlite');
    this.runtime = new SqliteRuntime(this.database);
    this.runtime.seed();
  }

  async stdio(fixture?: Fixture | string, strict = true): Promise<JourneySession> {
    const session = new JourneySession(fixture, () => this.stdioTransport(fixture, strict));
    await session.connect();
    this.sessions.push(session);
    return session;
  }

  async http(fixture: Fixture): Promise<JourneySession> {
    const app = await createMcpApplication(createApplications(this.runtime), fixture, false, true);
    const http = await app.listen('127.0.0.1', 0);
    this.closeHttp.push(http.close);
    const session = new JourneySession(
      fixture,
      () => new StreamableHTTPClientTransport(new URL('/mcp', http.url)),
    );
    await session.connect();
    this.sessions.push(session);
    return session;
  }

  async sse(fixture: Fixture): Promise<JourneySession> {
    const app = await createMcpApplication(createApplications(this.runtime), fixture, false, true);
    const http = await app.listen('127.0.0.1', 0);
    this.closeHttp.push(http.close);
    const session = new JourneySession(
      fixture,
      () => new SSEClientTransport(new URL('/sse', http.url)),
    );
    await session.connect();
    this.sessions.push(session);
    return session;
  }

  async close(): Promise<void> {
    try {
      await Promise.all(this.sessions.map((session) => session.close()));
      await Promise.all(this.closeHttp.map((close) => close()));
    } finally {
      this.runtime.close();
      rmSync(this.directory, { recursive: true, force: true });
    }
  }

  private stdioTransport(fixture: string | undefined, strict: boolean): StdioClientTransport {
    return new StdioClientTransport({
      command: process.execPath,
      args: ['--import', 'tsx', fileURLToPath(new URL('../../../index.ts', import.meta.url))],
      env: {
        ...getDefaultEnvironment(),
        BONTERRA_DB_PATH: this.database,
        ...(fixture ? { BONTERRA_TEST_USER: fixture } : {}),
        ...(strict ? { BONTERRA_REQUIRE_IDENTITY: 'true' } : {}),
      },
      stderr: 'pipe',
    });
  }
}

export class JourneySession {
  private client: Client;
  private transport: StdioClientTransport | StreamableHTTPClientTransport | SSEClientTransport;
  private closed = false;
  readonly history: string[] = [];

  constructor(
    readonly fixture: string | undefined,
    private readonly createTransport: () =>
      | StdioClientTransport
      | StreamableHTTPClientTransport
      | SSEClientTransport,
  ) {
    this.client = new Client({ name: `journey-${fixture ?? 'default'}`, version: '0.0.0' });
    this.transport = createTransport();
  }

  async connect(): Promise<void> {
    await this.client.connect(this.transport);
    this.closed = false;
  }

  async reconnect(): Promise<void> {
    await this.close();
    this.client = new Client({ name: `journey-${this.fixture ?? 'default'}`, version: '0.0.0' });
    this.transport = this.createTransport();
    await this.connect();
  }

  async close(): Promise<void> {
    if (this.closed) return;
    await this.client.close();
    this.closed = true;
  }

  get sessionId(): string | undefined {
    return this.transport instanceof StreamableHTTPClientTransport
      ? this.transport.sessionId
      : undefined;
  }

  async call(name: string, args: Record<string, unknown> = {}) {
    this.history.push(name);
    return this.client.callTool({ name, arguments: args });
  }

  async ok(name: string, args: Record<string, unknown> = {}) {
    const result = await this.call(name, args);
    assert.notEqual(
      result.isError,
      true,
      JSON.stringify(result.structuredContent ?? result.content),
    );
    return result.structuredContent;
  }

  async error(name: string, args: Record<string, unknown>, code: string, statusCode: number) {
    const result = await this.call(name, args);
    assert.equal(result.isError, true);
    const error = z
      .object({
        error: z.object({ code: z.string(), statusCode: z.number(), message: z.string() }),
      })
      .parse(result.structuredContent).error;
    assert.equal(error.code, code);
    assert.equal(error.statusCode, statusCode);
    return error;
  }

  async request(id: string) {
    return z
      .object({ request: requestSchema })
      .parse(await this.ok('request_get', { requestId: id })).request;
  }

  async requests() {
    return z.object({ requests: z.array(requestSchema) }).parse(await this.ok('request_list'))
      .requests;
  }

  async submit(participantId: string, fundId: string, purpose: string, amountCents: number) {
    return z
      .object({ request: requestSchema })
      .parse(await this.ok('request_create', { participantId, fundId, purpose, amountCents }))
      .request;
  }

  async approve(id: string) {
    return z
      .object({ request: requestSchema })
      .parse(await this.ok('request_approve', { requestId: id })).request;
  }

  async reject(id: string) {
    return z
      .object({ request: requestSchema })
      .parse(await this.ok('request_reject', { requestId: id })).request;
  }

  async pay(id: string) {
    return z
      .object({ request: requestSchema })
      .parse(await this.ok('request_pay', { requestId: id })).request;
  }

  async fund(id: string) {
    return z.object({ fund: fundSchema }).parse(await this.ok('fund_get', { fundId: id })).fund;
  }

  async summary(id?: string) {
    return z
      .object({ funds: z.array(fundSchema) })
      .parse(await this.ok('funding_summary', id ? { fundId: id } : {})).funds;
  }

  async participant(id: string) {
    return z
      .object({ participant: participantSchema })
      .parse(await this.ok('participant_get', { participantId: id })).participant;
  }
}
