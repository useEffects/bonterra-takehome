import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { RequestToolContext } from '../../context.ts';
import { listResult } from '../../presenter.ts';
import { listOutput } from '../../schemas.ts';

export function registerListTool(server: McpServer, context: RequestToolContext): void {
  server.registerTool(
    'request_list',
    {
      description: 'List requests belonging to the caller nonprofit.',
      inputSchema: z.object({}),
      outputSchema: listOutput,
    },
    () => context.run((actor) => context.application.list(actor).then(listResult)),
  );
}
