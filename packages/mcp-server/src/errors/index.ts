import { CoreError, type RequestActor } from '@bonterra/core';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import type { McpErrorResult } from '../types/index.ts';

const statusCodes = new Map([
  ['AUTHENTICATION_ERROR', 401],
  ['VALIDATION_ERROR', 400],
  ['FORBIDDEN', 403],
  ['NOT_FOUND', 404],
  ['REQUEST_CONFLICT', 409],
  ['INSUFFICIENT_FUNDING', 409],
]);

export async function runTool(
  actor: RequestActor | undefined,
  operation: (actor: RequestActor) => Promise<CallToolResult>,
): Promise<CallToolResult> {
  try {
    if (!actor) return toolError('AUTHENTICATION_ERROR', 'A trusted staff identity is required.');
    return await operation(actor);
  } catch (error) {
    if (error instanceof CoreError) return toolError(error.code, error.message);
    console.error('MCP tool failed:', error);
    return toolError('INTERNAL_ERROR', 'An internal error occurred.');
  }
}

function toolError(code: string, message: string): CallToolResult {
  const result: McpErrorResult = {
    error: { statusCode: statusCodes.get(code) ?? 500, code, message },
  };
  return {
    isError: true,
    content: [{ type: 'text', text: message }],
    structuredContent: { error: result.error },
  };
}
