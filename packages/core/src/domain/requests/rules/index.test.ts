import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  InsufficientFundingError,
  RequestConflictError,
  RequestValidationError,
} from '../contracts/errors/index.ts';
import type { AssistanceRequest, RequestFund } from '../contracts/model/index.ts';
import {
  availableFunding,
  payFunding,
  reserveFunding,
  transitionRequest,
  validateDraft,
} from './index.ts';

const fund: RequestFund = {
  id: 'fund',
  nonprofitId: 'org',
  allocationCents: 1_000_000,
  committedCents: 0,
  paidCents: 0,
};

const request: AssistanceRequest = {
  id: 'request',
  nonprofitId: 'org',
  participantId: 'participant',
  fundId: 'fund',
  purpose: 'Rent',
  amountCents: 30_000,
  status: 'Pending',
};

test('request states only permit pending approval/rejection and approved payment', () => {
  assert.equal(transitionRequest(request, 'approve').status, 'Approved');
  assert.equal(transitionRequest(request, 'reject').status, 'Rejected');
  assert.equal(transitionRequest({ ...request, status: 'Approved' }, 'pay').status, 'Paid');
  assert.throws(() => transitionRequest(request, 'pay'), RequestConflictError);
  assert.throws(
    () => transitionRequest({ ...request, status: 'Rejected' }, 'approve'),
    RequestConflictError,
  );
  assert.throws(
    () => transitionRequest({ ...request, status: 'Paid' }, 'pay'),
    RequestConflictError,
  );
});

test('approval reserves once and payment moves committed to paid without reducing available again', () => {
  const reserved = reserveFunding(fund, 30_000);
  assert.deepEqual(reserved, { ...fund, committedCents: 30_000 });
  assert.equal(availableFunding(reserved), 970_000);
  const paid = payFunding(reserved, 30_000);
  assert.deepEqual(paid, { ...fund, committedCents: 0, paidCents: 30_000 });
  assert.equal(availableFunding(paid), 970_000);
  assert.throws(() => payFunding(paid, 30_000), RequestConflictError);
});

test('insufficient funding never changes the fund', () => {
  const limited = { ...fund, allocationCents: 20_000 };
  assert.throws(() => reserveFunding(limited, 30_000), InsufficientFundingError);
  assert.deepEqual(limited, { ...fund, allocationCents: 20_000 });
});

test('drafts require scoped identifiers, purpose, and exact positive cents', () => {
  assert.doesNotThrow(() => validateDraft(request));
  for (const amountCents of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.throws(() => validateDraft({ ...request, amountCents }), RequestValidationError);
  }
  assert.throws(() => validateDraft({ ...request, purpose: ' ' }), RequestValidationError);
  assert.throws(() => validateDraft({ ...request, participantId: '' }), RequestValidationError);
  assert.throws(() => validateDraft({ ...request, fundId: '' }), RequestValidationError);
});
