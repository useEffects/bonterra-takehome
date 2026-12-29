import type { RequestActor } from '@bonterra/core';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { Controller, Inject } from '@nestjs/common';
import { FundingServiceAdapter } from '../../../../infra/adapters/core/index.ts';
import { CurrentUser, McpTool } from '../../../../infra/decorators/index.ts';
import type { FundingSummaryInput } from '../../../../types/index.ts';
import { fundListResult } from '../../../shared/presenter/index.ts';
import { fundListOutput, fundingSummaryInput } from '../../../shared/schemas/index.ts';

@Controller()
export class FundingSummaryController {
  constructor(@Inject(FundingServiceAdapter) private readonly funding: FundingServiceAdapter) {}

  @McpTool({
    name: 'funding_summary',
    description:
      'Summarize allocation, committed, paid and available USD cents for one or all funds.',
    inputSchema: fundingSummaryInput,
    outputSchema: fundListOutput,
  })
  handle(input: FundingSummaryInput, @CurrentUser() actor: RequestActor): Promise<CallToolResult> {
    return this.funding.summary(actor, input.fundId).then(fundListResult);
  }
}
