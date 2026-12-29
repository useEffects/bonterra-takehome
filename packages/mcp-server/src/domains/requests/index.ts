import type { RequestActor, RequestApplication } from '@bonterra/core';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { runTool } from '../../errors/index.ts';
import type { RequestToolContext } from './context.ts';
import { registerApproveTool } from './tools/approve/index.ts';
import { registerCreateTool } from './tools/create/index.ts';
import { registerGetTool } from './tools/get/index.ts';
import { registerListTool } from './tools/list/index.ts';
import { registerPayTool } from './tools/pay/index.ts';
import { registerRejectTool } from './tools/reject/index.ts';

export function registerRequestTools(
  server: McpServer,
  application: RequestApplication,
  actor: RequestActor | undefined,
): void {
  const context: RequestToolContext = {
    application,
    run: (operation) => runTool(actor, operation),
  };
  registerCreateTool(server, context);
  registerGetTool(server, context);
  registerListTool(server, context);
  registerApproveTool(server, context);
  registerRejectTool(server, context);
  registerPayTool(server, context);
}
