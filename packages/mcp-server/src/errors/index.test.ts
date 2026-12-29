import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CoreError } from '@bonterra/core';
import { runTool } from './index.ts';

class ExampleCoreError extends CoreError {}

test('the boundary bubbles core errors unchanged with a default HTTP status', async () => {
  const result = await runTool(
    { id: 'staff', nonprofitId: 'bridge', role: 'case_worker' },
    async () => {
      throw new ExampleCoreError('NEW_CORE_CODE', 'Original message');
    },
  );
  assert.equal(result.isError, true);
  assert.deepEqual(result.structuredContent, {
    error: { statusCode: 500, code: 'NEW_CORE_CODE', message: 'Original message' },
  });
});
