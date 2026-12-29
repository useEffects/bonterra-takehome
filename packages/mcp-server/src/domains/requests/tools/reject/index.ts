import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { RequestToolContext } from '../../context.ts';
import { requestResult } from '../../presenter.ts';
import { idInput, singleOutput } from '../../schemas.ts';

export function registerRejectTool(server: McpServer, context: RequestToolContext): void {
  server.registerTool(
    'request_reject',
    {
      description: 'Reject a pending request without changing funding.',
      inputSchema: idInput,
      outputSchema: singleOutput,
    },
    (input) =>
      context.run((actor) =>
        context.application.reject(actor, input.requestId).then(requestResult),
      ),
  );
}
