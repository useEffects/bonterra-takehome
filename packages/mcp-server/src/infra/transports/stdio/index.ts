import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';

export function startStdio(server: McpServer): Promise<void> {
  return server.connect(new StdioServerTransport());
}
