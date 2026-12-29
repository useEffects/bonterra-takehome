import type { IncomingMessage, ServerResponse } from 'node:http';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { SSEServerTransport } from '@modelcontextprotocol/sdk/server/sse.js';

export function createSseAdapter(createServer: () => McpServer) {
  const sessions = new Map<string, { server: McpServer; transport: SSEServerTransport }>();

  return {
    async connect(_request: IncomingMessage, response: ServerResponse): Promise<void> {
      const server = createServer();
      const transport = new SSEServerTransport('/messages', response);
      sessions.set(transport.sessionId, { server, transport });
      response.once('close', () => {
        sessions.delete(transport.sessionId);
      });
      await server.connect(transport);
    },
    async message(
      request: IncomingMessage,
      response: ServerResponse,
      sessionId: string | null,
    ): Promise<void> {
      const session = sessionId ? sessions.get(sessionId) : undefined;
      if (!session) {
        response.writeHead(404).end('Session not found');
        return;
      }
      await session.transport.handlePostMessage(request, response);
    },
    async close(): Promise<void> {
      await Promise.all([...sessions.values()].map(({ server }) => server.close()));
      sessions.clear();
    },
  };
}
