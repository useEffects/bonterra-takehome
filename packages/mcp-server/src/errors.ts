import { CoreError } from '@bonterra/core';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import type { McpErrorCode, McpErrorResult } from './types/index.ts';

export function authenticationError(): McpErrorResult {
  return {
    error: { code: 'AUTHENTICATION_ERROR', message: 'A trusted staff identity is required.' },
  };
}

export function handleToolError(error: unknown): CallToolResult {
  if (error instanceof CoreError) {
    const code = errorCode(error.code);
    if (code !== 'INTERNAL_ERROR') return toolError({ error: { code, message: error.message } });
  }
  console.error('MCP tool failed:', error);
  return toolError({ error: { code: 'INTERNAL_ERROR', message: 'An internal error occurred.' } });
}

export function toolError(result: McpErrorResult): CallToolResult {
  return {
    isError: true,
    content: [{ type: 'text', text: result.error.message }],
    structuredContent: { error: result.error },
  };
}

function errorCode(code: string): McpErrorCode {
  switch (code) {
    case 'VALIDATION_ERROR':
    case 'FORBIDDEN':
    case 'NOT_FOUND':
    case 'REQUEST_CONFLICT':
    case 'INSUFFICIENT_FUNDING':
      return code;
    default:
      return 'INTERNAL_ERROR';
  }
}
