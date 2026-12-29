import type {
  AssistanceRequest,
  PaymentRecord,
  RequestActor,
  RequestDraft,
  RequestFund,
} from '../model/index.ts';

export interface RequestApplication {
  create(actor: RequestActor, draft: RequestDraft): Promise<AssistanceRequest>;
  get(actor: RequestActor, id: string): Promise<AssistanceRequest>;
  list(actor: RequestActor): Promise<AssistanceRequest[]>;
  approve(actor: RequestActor, id: string): Promise<AssistanceRequest>;
  reject(actor: RequestActor, id: string): Promise<AssistanceRequest>;
  pay(actor: RequestActor, id: string): Promise<AssistanceRequest>;
}

export interface RequestStore {
  findRequest(nonprofitId: string, id: string): AssistanceRequest | undefined;
  listRequests(nonprofitId: string): AssistanceRequest[];
  insertRequest(request: AssistanceRequest): void;
  updateRequest(request: AssistanceRequest): void;
  hasParticipant(nonprofitId: string, id: string): boolean;
  findFund(nonprofitId: string, id: string): RequestFund | undefined;
  saveFund(fund: RequestFund): void;
  recordPayment(payment: PaymentRecord): void;
  findPayment(nonprofitId: string, requestId: string): PaymentRecord | undefined;
}

export interface RequestUnitOfWork {
  run<T>(operation: (store: RequestStore) => T): Promise<T>;
}
