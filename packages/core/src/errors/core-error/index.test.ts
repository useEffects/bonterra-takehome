import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CoreError } from '../../index.ts';

class ExampleError extends CoreError {}

test('core errors preserve their code, message, and cause', () => {
  const cause = new Error('original failure');
  const error = new ExampleError('EXAMPLE', 'operation failed', { cause });

  assert.ok(error instanceof Error);
  assert.ok(error instanceof CoreError);
  assert.equal(error.name, 'ExampleError');
  assert.equal(error.code, 'EXAMPLE');
  assert.equal(error.message, 'operation failed');
  assert.equal(error.cause, cause);
});
