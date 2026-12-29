import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { RequestActor } from '@bonterra/core';
import {
  CurrentUser,
  ErrorMessage,
  McpTool,
  SessionId,
  contextParameters,
  errorMessages,
  toolMetadata,
} from './index.ts';
import { z } from 'zod';

class ExampleController {
  @McpTool({
    name: 'example',
    description: 'Example',
    inputSchema: z.object({}),
    outputSchema: z.object({}),
  })
  @ErrorMessage('FORBIDDEN', 'Not allowed.')
  handle(_input: unknown, @CurrentUser() user: RequestActor, @SessionId() session: string) {
    return { user, session };
  }
}

test('decorators retain tool metadata, safe overrides, and context parameter indexes', () => {
  assert.equal(toolMetadata(ExampleController.prototype)?.name, 'example');
  assert.equal(errorMessages(ExampleController.prototype).get('FORBIDDEN'), 'Not allowed.');
  assert.equal(contextParameters(ExampleController.prototype).get(1), 'user');
  assert.equal(contextParameters(ExampleController.prototype).get(2), 'session');
});
