import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { Inject, Injectable } from '@nestjs/common';
import { RequestContextService } from '../context/request/index.ts';
import { TEST_USER_TOKEN, type FixtureUserContext } from '../context/identity/index.ts';
import { ErrorMapper } from './mapper/index.ts';

export interface ToolExtra {
  sessionId?: string;
  requestId: string | number;
}

@Injectable()
export class ToolBoundary {
  constructor(
    @Inject(RequestContextService) private readonly context: RequestContextService,
    @Inject(ErrorMapper) private readonly errors: ErrorMapper,
    @Inject(TEST_USER_TOKEN) private readonly fixture: FixtureUserContext,
  ) {}

  async run(
    toolName: string,
    extra: ToolExtra,
    overrides: Map<string, string>,
    fallbackSessionId: string,
    operation: () => Promise<CallToolResult>,
  ): Promise<CallToolResult> {
    const user = this.fixture.user;
    if (!user) return this.errors.authentication();
    return this.context.run(
      {
        sessionId: extra.sessionId ?? fallbackSessionId,
        user,
        toolName,
        requestId: extra.requestId,
      },
      async () => {
        try {
          return await operation();
        } catch (error) {
          return this.errors.toToolResult(error, overrides);
        }
      },
    );
  }
}
