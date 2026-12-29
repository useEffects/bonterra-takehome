import { Inject, Injectable } from '@nestjs/common';
import type {
  AssistanceRequest,
  RequestActor,
  RequestApplication,
  RequestDraft,
} from '@bonterra/core';

export const REQUEST_APPLICATION = Symbol('REQUEST_APPLICATION');

@Injectable()
export class RequestsService {
  constructor(@Inject(REQUEST_APPLICATION) private readonly application: RequestApplication) {}

  create(actor: RequestActor, draft: RequestDraft): Promise<AssistanceRequest> {
    return this.application.create(actor, draft);
  }

  get(actor: RequestActor, id: string): Promise<AssistanceRequest> {
    return this.application.get(actor, id);
  }

  list(actor: RequestActor): Promise<AssistanceRequest[]> {
    return this.application.list(actor);
  }

  approve(actor: RequestActor, id: string): Promise<AssistanceRequest> {
    return this.application.approve(actor, id);
  }

  reject(actor: RequestActor, id: string): Promise<AssistanceRequest> {
    return this.application.reject(actor, id);
  }

  pay(actor: RequestActor, id: string): Promise<AssistanceRequest> {
    return this.application.pay(actor, id);
  }
}
