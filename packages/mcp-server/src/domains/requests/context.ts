import type { RequestActor, RequestApplication } from '@bonterra/core';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';

export interface RequestToolContext {
  application: RequestApplication;
  run(operation: (actor: RequestActor) => Promise<CallToolResult>): Promise<CallToolResult>;
}
