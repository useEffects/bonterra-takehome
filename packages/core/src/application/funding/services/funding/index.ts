import type { RequestActor } from '../../../../domain/requests/contracts/model/index.ts';
import type { FundSummary } from '../../../../domain/funding/contracts/index.ts';
import { summarizeFund } from '../../../../domain/funding/rules/index.ts';
import {
  CatalogNotFoundError,
  CatalogValidationError,
  requireReadAccess,
} from '../../../../domain/shared/access/index.ts';
import type { CatalogUnitOfWork } from '../../../../domain/shared/contracts/catalog/index.ts';

export interface FundingApplication {
  get(actor: RequestActor, id: string): Promise<FundSummary>;
  list(actor: RequestActor): Promise<FundSummary[]>;
  summary(actor: RequestActor, fundId?: string): Promise<FundSummary[]>;
}

export class FundingService implements FundingApplication {
  private readonly unitOfWork: CatalogUnitOfWork;

  constructor(unitOfWork: CatalogUnitOfWork) {
    this.unitOfWork = unitOfWork;
  }

  async get(actor: RequestActor, id: string): Promise<FundSummary> {
    requireReadAccess(actor);
    if (!id.trim()) throw new CatalogValidationError('fund');
    return this.unitOfWork.read((store) => {
      const fund = store.findFund(actor.nonprofitId, id);
      if (!fund) throw new CatalogNotFoundError('fund');
      return summarizeFund(fund);
    });
  }

  async list(actor: RequestActor): Promise<FundSummary[]> {
    requireReadAccess(actor);
    return this.unitOfWork.read((store) => store.listFunds(actor.nonprofitId).map(summarizeFund));
  }

  async summary(actor: RequestActor, fundId?: string): Promise<FundSummary[]> {
    if (fundId !== undefined && !fundId.trim()) throw new CatalogValidationError('fund');
    return fundId === undefined ? this.list(actor) : [await this.get(actor, fundId)];
  }
}
