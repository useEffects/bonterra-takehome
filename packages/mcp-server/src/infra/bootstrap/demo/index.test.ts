import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runDemo } from './index.ts';

test('standalone MCP demo discovers tools and completes the full funding lifecycle', async () => {
  const result = await runDemo();
  assert.ok(result.tools.includes('participant_get'));
  assert.ok(result.tools.includes('fund_get'));
  assert.ok(result.tools.includes('funding_summary'));
  assert.deepEqual(result.states, ['Pending', 'Approved', 'Paid', 'Paid']);
  assert.deepEqual(result.funding, {
    id: 'bridge-general',
    nonprofitId: 'bridge',
    name: 'General Assistance',
    allocationCents: 1_000_000,
    committedCents: 0,
    paidCents: 30_000,
    availableCents: 970_000,
  });
});
