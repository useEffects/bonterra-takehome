import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TEST_USER } from '../identity/index.ts';
import { RequestContextService } from './index.ts';

test('AsyncLocalStorage isolates concurrent tool sessions and users', async () => {
  const context = new RequestContextService();
  const values = await Promise.all([
    context.run(
      { sessionId: 'first', user: TEST_USER, toolName: 'one', requestId: 1 },
      async () => {
        await Promise.resolve();
        return context.current;
      },
    ),
    context.run(
      { sessionId: 'second', user: { ...TEST_USER, id: 'other' }, toolName: 'two', requestId: 2 },
      async () => {
        await Promise.resolve();
        return context.current;
      },
    ),
  ]);
  assert.deepEqual(
    values.map((value) => [value.sessionId, value.user.id, value.toolName]),
    [
      ['first', 'bridge-caseworker', 'one'],
      ['second', 'other', 'two'],
    ],
  );
  assert.throws(() => context.current, /No MCP request context/);
});
