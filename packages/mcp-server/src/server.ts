import type { RequestApplication } from '@bonterra/core';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registerRequestTools } from './domains/requests/index.ts';
import { resolveIdentity } from './identity/index.ts';

export function createMcpServer(
  application: RequestApplication,
  staffId: string | undefined,
): McpServer {
  const server = new McpServer({ name: 'bonterra-mcp', version: '0.0.0' });
  registerRequestTools(server, application, resolveIdentity(staffId));
  return server;
}
