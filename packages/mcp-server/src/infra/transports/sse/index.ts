import type { IncomingMessage, ServerResponse } from 'node:http';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { SSEServerTransport } from '@modelcontextprotocol/sdk/server/sse.js';
import { Inject, Injectable, type OnModuleDestroy } from '@nestjs/common';
import { McpServerFactory } from '../../adapters/mcp/index.ts';

@Injectable()
export class SseSessionsService implements OnModuleDestroy {
  private readonly sessions = new Map<
    string,
    { server: McpServer; transport: SSEServerTransport }
  >();

  constructor(@Inject(McpServerFactory) private readonly factory: McpServerFactory) {}

  async connect(_request: IncomingMessage, response: ServerResponse): Promise<void> {
    const server = this.factory.create();
    const transport = new SSEServerTransport('/messages', response);
    this.sessions.set(transport.sessionId, { server, transport });
    response.once('close', () => {
      this.sessions.delete(transport.sessionId);
    });
    await server.connect(transport);
  }

  async message(
    request: IncomingMessage,
    response: ServerResponse,
    sessionId: string | null,
  ): Promise<void> {
    const session = sessionId ? this.sessions.get(sessionId) : undefined;
    if (!session) {
      response.writeHead(404).end('Session not found');
      return;
    }
    await session.transport.handlePostMessage(request, response);
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.all([...this.sessions.values()].map(({ server }) => server.close()));
    this.sessions.clear();
  }
}
