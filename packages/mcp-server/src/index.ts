#!/usr/bin/env node
import { RequestService, SqliteRequestRuntime } from '@bonterra/core';
import { readConfig } from './infra/config.ts';
import { startHttp } from './infra/http.ts';
import { startStdio } from './infra/stdio.ts';
import { createMcpServer } from './server.ts';

const config = readConfig(process.argv.slice(2), process.env);
const runtime = new SqliteRequestRuntime(config.database);
const application = new RequestService(runtime);
const createMcp = () => createMcpServer(application, config.staffId);

process.once('exit', () => runtime.close());
if (config.transport === 'stdio') await startStdio(createMcp());
else {
  const http = await startHttp(createMcp, {
    host: config.host,
    port: config.port,
    legacyOnly: config.transport === 'sse',
  });
  console.error(`Bonterra MCP listening at ${http.url}`);
  process.once('SIGINT', () => {
    void http.close().then(() => process.exit(0));
  });
  process.once('SIGTERM', () => {
    void http.close().then(() => process.exit(0));
  });
}
