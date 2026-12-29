import 'reflect-metadata';
import type { Server } from 'node:http';
import type { CoreApplications } from '@bonterra/core';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app/index.ts';
import { McpServerFactory } from '../../adapters/mcp/index.ts';

export interface HttpHandle {
  url: string;
  close(): Promise<void>;
}

export interface McpApplication {
  createServer(): McpServer;
  listen(host: string, port: number): Promise<HttpHandle>;
  close(): Promise<void>;
}

export async function createMcpApplication(
  applications: CoreApplications,
  staffId?: string,
  legacyOnly = false,
  requireIdentity = false,
): Promise<McpApplication> {
  const app = await NestFactory.create(
    AppModule.register(applications, staffId, legacyOnly, requireIdentity),
    {
      logger: false,
      bodyParser: false,
    },
  );
  await app.init();
  const factory = app.get(McpServerFactory);
  return {
    createServer: () => factory.create(),
    listen: async (host, port) => {
      await app.listen(port, host);
      const server: Server = app.getHttpServer();
      const address = server.address();
      if (!address || typeof address === 'string')
        throw new Error('HTTP server did not bind to a TCP port.');
      return { url: `http://${host}:${address.port}`, close: () => app.close() };
    },
    close: () => app.close(),
  };
}
