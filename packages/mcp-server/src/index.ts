#!/usr/bin/env node
import 'reflect-metadata';
import { createApplications, SqliteRuntime } from '@bonterra/core';
import { readConfig } from './infra/config/index.ts';
import { startStdio } from './infra/transports/stdio/index.ts';
import { createMcpApplication } from './infra/bootstrap/server/index.ts';

const config = readConfig(process.argv.slice(2), process.env);
const runtime = new SqliteRuntime(config.database);
const app = await createMcpApplication(
  createApplications(runtime),
  config.fixtureUserId,
  config.transport === 'sse',
  config.requireIdentity,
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
