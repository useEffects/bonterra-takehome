import { randomUUID } from 'node:crypto';
import { RequestNotFoundError } from '../../../../domain/requests/contracts/errors/index.ts';
import type {
  AssistanceRequest,
  PaymentRecord,
  RequestActor,
  RequestDraft,
  RequestFund,
} from '../../../../domain/requests/contracts/model/index.ts';
import type {
  RequestApplication,
  RequestStore,
  RequestUnitOfWork,
} from '../../../../domain/requests/contracts/ports/index.ts';
import {
  payFunding,
  requireRole,
  reserveFunding,
  transitionRequest,
  validateDraft,
  validateRequestId,
} from '../../../../domain/requests/rules/index.ts';

export class RequestService implements RequestApplication {
  private readonly unitOfWork: RequestUnitOfWork;
  private readonly nextId: () => string;

  constructor(unitOfWork: RequestUnitOfWork, nextId: () => string = randomUUID) {
    this.unitOfWork = unitOfWork;
    this.nextId = nextId;
  }

  async create(actor: RequestActor, draft: RequestDraft): Promise<AssistanceRequest> {
    requireRole(actor, ['case_worker']);
    validateDraft(draft);
    return this.unitOfWork.run((store) => {
      if (!store.hasParticipant(actor.nonprofitId, draft.participantId)) {
        throw new RequestNotFoundError('participant');
      }
      if (!store.findFund(actor.nonprofitId, draft.fundId)) throw new RequestNotFoundError('fund');
      const request: AssistanceRequest = {
        ...draft,
        purpose: draft.purpose.trim(),
        id: this.nextId(),
        nonprofitId: actor.nonprofitId,
        status: 'Pending',
      };
      store.insertRequest(request);
      return request;
    });
  }

  async get(actor: RequestActor, id: string): Promise<AssistanceRequest> {
    requireRole(actor, ['case_worker', 'program_manager', 'finance']);
    validateRequestId(id);
    return this.unitOfWork.run((store) => this.findRequest(store, actor, id));
  }

  async list(actor: RequestActor): Promise<AssistanceRequest[]> {
    requireRole(actor, ['case_worker', 'program_manager', 'finance']);
    return this.unitOfWork.run((store) => store.listRequests(actor.nonprofitId));
  }

  async approve(actor: RequestActor, id: string): Promise<AssistanceRequest> {
    requireRole(actor, ['program_manager']);
    validateRequestId(id);
    return this.change(actor, id, 'approve');
  }

  async reject(actor: RequestActor, id: string): Promise<AssistanceRequest> {
    requireRole(actor, ['program_manager']);
    validateRequestId(id);
    return this.change(actor, id, 'reject');
  }

  async pay(actor: RequestActor, id: string): Promise<AssistanceRequest> {
    requireRole(actor, ['finance']);
    validateRequestId(id);
    return this.change(actor, id, 'pay');
  }

  private change(
    actor: RequestActor,
    id: string,
    action: 'approve' | 'reject' | 'pay',
  ): Promise<AssistanceRequest> {
    return this.unitOfWork.run((store) => {
      const request = this.findRequest(store, actor, id);
      const updated = transitionRequest(request, action);
      if (action !== 'reject') {
        const fund = this.findFund(store, actor, request.fundId);
        const updatedFund =
          action === 'approve'
            ? reserveFunding(fund, request.amountCents)
            : payFunding(fund, request.amountCents);
        store.saveFund(updatedFund);
      }
      store.updateRequest(updated);
      if (action === 'pay') {
        const payment: PaymentRecord = {
          id: randomUUID(),
          requestId: request.id,
          nonprofitId: request.nonprofitId,
          fundId: request.fundId,
          amountCents: request.amountCents,
          recordedAt: new Date().toISOString(),
        };
        store.recordPayment(payment);
      }
      return updated;
    });
  }

  private findRequest(store: RequestStore, actor: RequestActor, id: string): AssistanceRequest {
    const request = store.findRequest(actor.nonprofitId, id);
    if (!request) throw new RequestNotFoundError('request');
    return request;
  }

  private findFund(store: RequestStore, actor: RequestActor, id: string): RequestFund {
    const fund = store.findFund(actor.nonprofitId, id);
    if (!fund) throw new RequestNotFoundError('fund');
    return fund;
  }
}
