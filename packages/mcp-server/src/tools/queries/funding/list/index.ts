import type { RequestActor } from '@bonterra/core';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { Controller, Inject } from '@nestjs/common';
import { z } from 'zod';
import { FundingServiceAdapter } from '../../../../infra/adapters/core/index.ts';
import { CurrentUser, McpTool } from '../../../../infra/decorators/index.ts';
import { fundListResult } from '../../../shared/presenter/index.ts';
import { fundListOutput } from '../../../shared/schemas/index.ts';

@Controller()
export class ListFundsController {
  constructor(@Inject(FundingServiceAdapter) private readonly funding: FundingServiceAdapter) {}

  @McpTool({
    name: 'fund_list',
    description: 'List funds and balances in the caller nonprofit.',
    inputSchema: z.object({}),
    outputSchema: fundListOutput,
  })
  handle(
    _input: Record<string, never>,
    @CurrentUser() actor: RequestActor,
  ): Promise<CallToolResult> {
    return this.funding.list(actor).then(fundListResult);
  }
}
