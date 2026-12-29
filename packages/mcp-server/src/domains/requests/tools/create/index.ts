import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { RequestToolContext } from '../../context.ts';
import { requestResult } from '../../presenter.ts';
import { createInput, singleOutput } from '../../schemas.ts';

export function registerCreateTool(server: McpServer, context: RequestToolContext): void {
  server.registerTool(
    'request_create',
    {
      description: 'Submit a pending assistance request for an existing participant and fund.',
      inputSchema: createInput,
      outputSchema: singleOutput,
    },
    (input) => context.run((actor) => context.application.create(actor, input).then(requestResult)),
  );
}
