import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { RequestToolContext } from '../../context.ts';
import { requestResult } from '../../presenter.ts';
import { idInput, singleOutput } from '../../schemas.ts';

export function registerApproveTool(server: McpServer, context: RequestToolContext): void {
  server.registerTool(
    'request_approve',
    {
      description: 'Approve a pending request and reserve its full amount.',
      inputSchema: idInput,
      outputSchema: singleOutput,
    },
    (input) =>
      context.run((actor) =>
        context.application.approve(actor, input.requestId).then(requestResult),
      ),
  );
}
