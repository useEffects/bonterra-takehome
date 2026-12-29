import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { RequestToolContext } from '../../context.ts';
import { requestResult } from '../../presenter.ts';
import { idInput, singleOutput } from '../../schemas.ts';

export function registerGetTool(server: McpServer, context: RequestToolContext): void {
  server.registerTool(
    'request_get',
    {
      description: 'Retrieve a request belonging to the caller nonprofit.',
      inputSchema: idInput,
      outputSchema: singleOutput,
    },
    (input) =>
      context.run((actor) => context.application.get(actor, input.requestId).then(requestResult)),
  );
}
