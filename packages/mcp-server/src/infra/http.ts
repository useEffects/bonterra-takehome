import { randomUUID } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { createSseAdapter } from './sse.ts';

export interface HttpOptions {
  host: string;
  port: number;
  legacyOnly?: boolean;
}

export interface HttpHandle {
  url: string;
  close(): Promise<void>;
}

export async function startHttp(
  createMcp: () => McpServer,
  options: HttpOptions,
): Promise<HttpHandle> {
  const sessions = new Map<
    string,
    { server: McpServer; transport: StreamableHTTPServerTransport }
  >();
  const sse = createSseAdapter(createMcp);
  const server = createServer((request, response) => {
    void route(request, response).catch((error: unknown) => {
      console.error('HTTP transport failed:', error);
      if (response.headersSent) response.destroy();
      else response.writeHead(500).end('Internal server error');
    });
  });

  async function route(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const url = new URL(request.url ?? '/', 'http://localhost');
    if (url.pathname === '/sse' && request.method === 'GET') return sse.connect(request, response);
    if (url.pathname === '/messages' && request.method === 'POST')
      return sse.message(request, response, url.searchParams.get('sessionId'));
    if (url.pathname === '/mcp' && !options.legacyOnly) return modern(request, response);
    response.writeHead(url.pathname === '/sse' || url.pathname === '/messages' ? 405 : 404).end();
  }

  async function modern(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const id = request.headers['mcp-session-id'];
    if (typeof id === 'string') {
      const session = sessions.get(id);
      if (!session) {
        response.writeHead(404).end('Session not found');
        return;
      }
      await session.transport.handleRequest(request, response);
      return;
    }
    if (request.method !== 'POST') {
      response.writeHead(400).end('Session ID is required');
      return;
    }
    const mcp = createMcp();
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: randomUUID,
      enableJsonResponse: true,
      onsessioninitialized: (sessionId) => {
        sessions.set(sessionId, { server: mcp, transport });
      },
      onsessionclosed: (sessionId) => {
        sessions.delete(sessionId);
      },
    });
    await mcp.connect(transport);
    await transport.handleRequest(request, response);
    if (!transport.sessionId) await mcp.close();
  }

  await listen(server, options.host, options.port);
  const address = server.address();
  if (!address || typeof address === 'string')
    throw new Error('HTTP server did not bind to a TCP port.');
  return {
    url: `http://${options.host}:${address.port}`,
    close: async () => {
      await Promise.all([...sessions.values()].map(({ server }) => server.close()));
      await sse.close();
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
        server.closeAllConnections();
      });
    },
  };
}

function listen(server: Server, host: string, port: number): Promise<void> {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      server.off('error', reject);
      resolve();
    });
  });
}
