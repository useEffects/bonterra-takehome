#!/usr/bin/env node
import { join } from 'node:path';
import { RequestService, SqliteRequestRuntime } from '@bonterra/core';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createMcpServer } from './server.ts';

const runtime = new SqliteRequestRuntime(
  process.env.BONTERRA_DB_PATH ?? join(process.cwd(), '.bonterra', 'data.sqlite'),
);
const server = createMcpServer(new RequestService(runtime), process.env.BONTERRA_STAFF_ID);

process.once('exit', () => runtime.close());
await server.connect(new StdioServerTransport());
