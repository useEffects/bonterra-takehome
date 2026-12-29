import type { CatalogUnitOfWork } from '../domain/shared/contracts/catalog/index.ts';
import type { RequestUnitOfWork } from '../domain/requests/contracts/ports/index.ts';
import { FundingService, type FundingApplication } from './funding/services/funding/index.ts';
import {
  ParticipantService,
  type ParticipantApplication,
} from './participants/services/participant/index.ts';
import { RequestService } from './requests/services/request/index.ts';
import type { RequestApplication } from '../domain/requests/contracts/ports/index.ts';

export interface CoreApplications {
  requests: RequestApplication;
  participants: ParticipantApplication;
  funding: FundingApplication;
}

export function createApplications(
  runtime: RequestUnitOfWork & CatalogUnitOfWork,
): CoreApplications {
  return {
    requests: new RequestService(runtime),
    participants: new ParticipantService(runtime),
    funding: new FundingService(runtime),
  };
}
