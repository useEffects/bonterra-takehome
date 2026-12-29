import { Inject, Injectable } from '@nestjs/common';
import type { FundSummary, FundingApplication, RequestActor } from '@bonterra/core';

export const FUNDING_APPLICATION = Symbol('FUNDING_APPLICATION');

@Injectable()
export class FundingServiceAdapter {
  constructor(@Inject(FUNDING_APPLICATION) private readonly application: FundingApplication) {}

  get(actor: RequestActor, id: string): Promise<FundSummary> {
    return this.application.get(actor, id);
  }

  list(actor: RequestActor): Promise<FundSummary[]> {
    return this.application.list(actor);
  }

  summary(actor: RequestActor, fundId?: string): Promise<FundSummary[]> {
    return this.application.summary(actor, fundId);
  }
}
