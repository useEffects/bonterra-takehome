import type { RequestActor } from '@bonterra/core';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { Controller, Inject } from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser, McpTool } from '../../../infra/decorators/index.ts';
import { RequestsService } from '../../../infra/adapters/core/index.ts';
import { listResult } from '../../shared/presenter/index.ts';
import { listOutput } from '../../shared/schemas/index.ts';

@Controller()
export class ListRequestsController {
  constructor(@Inject(RequestsService) private readonly requests: RequestsService) {}

  @McpTool({
    name: 'request_list',
    description: 'List requests belonging to the caller nonprofit.',
    inputSchema: z.object({}),
    outputSchema: listOutput,
  })
  handle(
    _input: Record<string, never>,
    @CurrentUser() actor: RequestActor,
  ): Promise<CallToolResult> {
    return this.requests.list(actor).then(listResult);
  }
}
