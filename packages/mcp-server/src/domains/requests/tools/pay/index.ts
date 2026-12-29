import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { RequestToolContext } from '../../context.ts';
import { requestResult } from '../../presenter.ts';
import { idInput, singleOutput } from '../../schemas.ts';

export function registerPayTool(server: McpServer, context: RequestToolContext): void {
  server.registerTool(
    'request_pay',
    {
      description: 'Record one simulated full payment for an approved request.',
      inputSchema: idInput,
      outputSchema: singleOutput,
    },
    (input) =>
      context.run((actor) => context.application.pay(actor, input.requestId).then(requestResult)),
  );
}
