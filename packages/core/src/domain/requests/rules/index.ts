import {
  InsufficientFundingError,
  RequestConflictError,
  RequestForbiddenError,
  RequestValidationError,
} from '../contracts/errors/index.ts';
import type {
  AssistanceRequest,
  RequestActor,
  RequestDraft,
  RequestFund,
} from '../contracts/model/index.ts';
import { availableFunding } from '../../funding/rules/index.ts';
import { hasRole } from '../../shared/access/index.ts';

export { availableFunding } from '../../funding/rules/index.ts';

export function requireRole(actor: RequestActor, roles: RequestActor['role'][]): void {
  if (!hasRole(actor, roles)) throw new RequestForbiddenError();
}

export function validateDraft(draft: RequestDraft): void {
  if (!draft.participantId.trim()) throw new RequestValidationError('Participant ID is required.');
  if (!draft.fundId.trim()) throw new RequestValidationError('Fund ID is required.');
  if (!draft.purpose.trim()) throw new RequestValidationError('Purpose is required.');
  if (!Number.isSafeInteger(draft.amountCents) || draft.amountCents <= 0) {
    throw new RequestValidationError('Amount must be a positive integer number of USD cents.');
  }
}

export function validateRequestId(id: string): void {
  if (!id.trim()) throw new RequestValidationError('Request ID is required.');
}

export function reserveFunding(fund: RequestFund, amountCents: number): RequestFund {
  if (amountCents > availableFunding(fund)) throw new InsufficientFundingError();
  return { ...fund, committedCents: fund.committedCents + amountCents };
}

export function payFunding(fund: RequestFund, amountCents: number): RequestFund {
  if (amountCents > fund.committedCents)
    throw new RequestConflictError('The amount is not reserved.');
  return {
    ...fund,
    committedCents: fund.committedCents - amountCents,
    paidCents: fund.paidCents + amountCents,
  };
}

export function transitionRequest(
  request: AssistanceRequest,
  action: 'approve' | 'reject' | 'pay',
): AssistanceRequest {
  if (action === 'approve' && request.status === 'Pending')
    return { ...request, status: 'Approved' };
  if (action === 'reject' && request.status === 'Pending')
    return { ...request, status: 'Rejected' };
  if (action === 'pay' && request.status === 'Approved') return { ...request, status: 'Paid' };
  throw new RequestConflictError(`Cannot ${action} a ${request.status} request.`);
}
