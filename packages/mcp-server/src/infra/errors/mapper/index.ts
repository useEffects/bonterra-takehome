import { CoreError } from '@bonterra/core';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { Injectable } from '@nestjs/common';
import type { McpErrorResult } from '../../../types/index.ts';

const errors = new Map<string, { statusCode: number; message: string }>([
  ['AUTHENTICATION_ERROR', { statusCode: 401, message: 'A trusted fixture identity is required.' }],
  ['VALIDATION_ERROR', { statusCode: 400, message: 'Invalid request.' }],
  ['FORBIDDEN', { statusCode: 403, message: 'You cannot perform this action.' }],
  ['NOT_FOUND', { statusCode: 404, message: 'The requested resource was not found.' }],
  [
    'REQUEST_CONFLICT',
    { statusCode: 409, message: 'This request cannot be changed in its current state.' },
  ],
  [
    'INSUFFICIENT_FUNDING',
    { statusCode: 409, message: 'The fund has insufficient available funding.' },
  ],
]);

@Injectable()
export class ErrorMapper {
  authentication(): CallToolResult {
    return result('AUTHENTICATION_ERROR', 401, 'A trusted fixture identity is required.');
  }

  toToolResult(error: unknown, overrides: Map<string, string> = new Map()): CallToolResult {
    if (!(error instanceof CoreError)) {
      console.error('MCP tool failed:', error);
      return result('INTERNAL_ERROR', 500, 'An internal error occurred.');
    }
    const mapped = errors.get(error.code);
    return result(
      error.code,
      mapped?.statusCode ?? 500,
      overrides.get(error.code) ?? mapped?.message ?? 'An internal error occurred.',
    );
  }
}

function result(code: string, statusCode: number, message: string): CallToolResult {
  const error: McpErrorResult = { error: { statusCode, code, message } };
  return {
    isError: true,
    content: [{ type: 'text', text: message }],
    structuredContent: { error: error.error },
  };
}
