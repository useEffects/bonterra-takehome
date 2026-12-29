import type { CoreApplications } from '@bonterra/core';
import { Module, type DynamicModule } from '@nestjs/common';
import {
  FUNDING_APPLICATION,
  FundingServiceAdapter,
  PARTICIPANT_APPLICATION,
  ParticipantsService,
  REQUEST_APPLICATION,
  RequestsService,
} from '../infra/adapters/core/index.ts';
import { ApproveRequestController } from './commands/approve/index.ts';
import { CreateRequestController } from './commands/create/index.ts';
import { GetRequestController } from './queries/get/index.ts';
import { ListRequestsController } from './queries/list/index.ts';
import { PayRequestController } from './commands/pay/index.ts';
import { RejectRequestController } from './commands/reject/index.ts';
import { GetParticipantController } from './queries/participants/get/index.ts';
import { ListParticipantsController } from './queries/participants/list/index.ts';
import { GetFundController } from './queries/funding/get/index.ts';
import { ListFundsController } from './queries/funding/list/index.ts';
import { FundingSummaryController } from './queries/funding/summary/index.ts';

export const MCP_TOOLS = [
  CreateRequestController,
  GetRequestController,
  ListRequestsController,
  ApproveRequestController,
  RejectRequestController,
  PayRequestController,
  GetParticipantController,
  ListParticipantsController,
  GetFundController,
  ListFundsController,
  FundingSummaryController,
];

@Module({})
export class ToolsModule {
  static register(applications: CoreApplications): DynamicModule {
    return {
      module: ToolsModule,
      controllers: MCP_TOOLS,
      providers: [
        { provide: REQUEST_APPLICATION, useValue: applications.requests },
        { provide: PARTICIPANT_APPLICATION, useValue: applications.participants },
        { provide: FUNDING_APPLICATION, useValue: applications.funding },
        RequestsService,
        ParticipantsService,
        FundingServiceAdapter,
      ],
    };
  }
}
