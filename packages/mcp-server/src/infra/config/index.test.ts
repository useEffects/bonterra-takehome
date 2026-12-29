import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readConfig } from './index.ts';

test('transport configuration defaults to stdio and supports HTTP and legacy SSE', () => {
  assert.equal(readConfig([], {}).transport, 'stdio');
  assert.equal(readConfig(['--transport', 'http'], {}).transport, 'http');
  assert.equal(readConfig(['--transport=sse'], {}).transport, 'sse');
  assert.equal(readConfig([], { BONTERRA_TRANSPORT: 'http', BONTERRA_PORT: '4000' }).port, 4000);
  assert.equal(
    readConfig([], { BONTERRA_TEST_USER: 'bridge-manager' }).fixtureUserId,
    'bridge-manager',
  );
  assert.equal(
    readConfig([], { BONTERRA_STAFF_ID: 'bridge-finance' }).fixtureUserId,
    'bridge-finance',
  );
  assert.equal(readConfig(['--require-identity'], {}).requireIdentity, true);
  assert.equal(readConfig([], { BONTERRA_REQUIRE_IDENTITY: 'true' }).requireIdentity, true);
  assert.throws(() => readConfig(['--transport', 'invalid'], {}), /stdio, http, or sse/);
});
