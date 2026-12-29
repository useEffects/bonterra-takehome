import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CoreError } from '@bonterra/core';
import { RequestContextService } from '../context/request/index.ts';
import { TEST_USER } from '../context/identity/index.ts';
import { ToolBoundary } from './index.ts';
import { ErrorMapper } from './mapper/index.ts';

class ExampleCoreError extends CoreError {}

test('the mapper hides unknown core messages and retains safe codes and HTTP status', () => {
  const mapper = new ErrorMapper();
  const result = mapper.toToolResult(
    new ExampleCoreError('NEW_CORE_CODE', 'private database details'),
  );
  assert.equal(result.isError, true);
  assert.deepEqual(result.structuredContent, {
    error: { statusCode: 500, code: 'NEW_CORE_CODE', message: 'An internal error occurred.' },
  });
});

test('unexpected errors never expose their message', (t) => {
  t.mock.method(console, 'error', () => {});
  const result = new ErrorMapper().toToolResult(new Error('private database details'));
  assert.deepEqual(result.structuredContent, {
    error: { statusCode: 500, code: 'INTERNAL_ERROR', message: 'An internal error occurred.' },
  });
});

test('tool decorators can override safe error messages without exposing core text', async () => {
  const boundary = new ToolBoundary(new RequestContextService(), new ErrorMapper(), {
    user: TEST_USER,
  });
  const result = await boundary.run(
    'request_get',
    { requestId: 1, sessionId: 'session' },
    new Map([['VALIDATION_ERROR', 'A request ID is required.']]),
    'fallback',
    async () => {
      throw new ExampleCoreError('VALIDATION_ERROR', 'private database details');
    },
  );
  assert.deepEqual(result.structuredContent, {
    error: { statusCode: 400, code: 'VALIDATION_ERROR', message: 'A request ID is required.' },
  });
});

test('the boundary installs the constant user and session in AsyncLocalStorage', async () => {
  const context = new RequestContextService();
  const boundary = new ToolBoundary(context, new ErrorMapper(), { user: TEST_USER });
  const result = await boundary.run(
    'request_get',
    { requestId: 1 },
    new Map(),
    'fallback-session',
    async () => {
      assert.equal(context.current.sessionId, 'fallback-session');
      assert.equal(context.current.user, TEST_USER);
      return { content: [] };
    },
  );
  assert.deepEqual(result, { content: [] });
});
