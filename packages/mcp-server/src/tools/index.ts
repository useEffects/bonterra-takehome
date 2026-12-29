import type { RequestApplication } from '@bonterra/core';
import { Module, type DynamicModule } from '@nestjs/common';
import { REQUEST_APPLICATION, RequestsService } from '../infra/adapters/core/index.ts';
import { ApproveRequestController } from './commands/approve/index.ts';
import { CreateRequestController } from './commands/create/index.ts';
import { GetRequestController } from './queries/get/index.ts';
import { ListRequestsController } from './queries/list/index.ts';
import { PayRequestController } from './commands/pay/index.ts';
import { RejectRequestController } from './commands/reject/index.ts';

export const REQUEST_TOOLS = [
  CreateRequestController,
  GetRequestController,
  ListRequestsController,
  ApproveRequestController,
  RejectRequestController,
  PayRequestController,
];

@Module({})
export class ToolsModule {
  static register(application: RequestApplication): DynamicModule {
    return {
      module: ToolsModule,
      controllers: REQUEST_TOOLS,
      providers: [{ provide: REQUEST_APPLICATION, useValue: application }, RequestsService],
    };
  }
}
