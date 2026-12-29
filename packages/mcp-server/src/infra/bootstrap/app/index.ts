import type { CoreApplications } from '@bonterra/core';
import { Module, type DynamicModule } from '@nestjs/common';
import { RequestContextService } from '../../context/request/index.ts';
import { ToolBoundary } from '../../errors/index.ts';
import { ErrorMapper } from '../../errors/mapper/index.ts';
import { getTestUser, TEST_USER_TOKEN } from '../../context/identity/index.ts';
import { HttpSessionsService } from '../../transports/http/index.ts';
import { McpServerFactory } from '../../adapters/mcp/index.ts';
import { SseSessionsService } from '../../transports/sse/index.ts';
import { TransportController, TRANSPORT_OPTIONS } from '../../transports/controller/index.ts';
import { ToolsModule } from '../../../tools/index.ts';
import { ToolRegistry } from '../../../tools/registry/index.ts';

@Module({})
export class AppModule {
  static register(
    applications: CoreApplications,
    staffId?: string,
    legacyOnly = false,
    requireIdentity = false,
  ): DynamicModule {
    return {
      module: AppModule,
      imports: [ToolsModule.register(applications)],
      controllers: [TransportController],
      providers: [
        { provide: TEST_USER_TOKEN, useValue: { user: getTestUser(staffId, requireIdentity) } },
        { provide: TRANSPORT_OPTIONS, useValue: { legacyOnly } },
        RequestContextService,
        ErrorMapper,
        ToolBoundary,
        ToolRegistry,
        McpServerFactory,
        HttpSessionsService,
        SseSessionsService,
      ],
    };
  }
}
