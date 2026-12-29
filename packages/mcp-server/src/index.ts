#!/usr/bin/env node
import 'reflect-metadata';
import { RequestService, SqliteRequestRuntime } from '@bonterra/core';
import { readConfig } from './infra/config/index.ts';
import { startStdio } from './infra/transports/stdio/index.ts';
import { createMcpApplication } from './infra/bootstrap/server/index.ts';

const config = readConfig(process.argv.slice(2), process.env);
const runtime = new SqliteRequestRuntime(config.database);
const app = await createMcpApplication(
  new RequestService(runtime),
  config.fixtureUserId,
  config.transport === 'sse',
);

process.once('exit', () => runtime.close());
if (config.transport === 'stdio') await startStdio(app.createServer());
else {
  const http = await app.listen(config.host, config.port);
  console.error(`Bonterra MCP listening at ${http.url}`);
  process.once('SIGINT', () => {
    void http.close().then(() => process.exit(0));
  });
  process.once('SIGTERM', () => {
    void http.close().then(() => process.exit(0));
  });
}
