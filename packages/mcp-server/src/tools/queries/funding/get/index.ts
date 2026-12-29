import type { RequestActor } from '@bonterra/core';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { Controller, Inject } from '@nestjs/common';
import { FundingServiceAdapter } from '../../../../infra/adapters/core/index.ts';
import { CurrentUser, ErrorMessage, McpTool } from '../../../../infra/decorators/index.ts';
import type { FundIdInput } from '../../../../types/index.ts';
import { fundResult } from '../../../shared/presenter/index.ts';
import { fundIdInput, fundOutput } from '../../../shared/schemas/index.ts';

@Controller()
export class GetFundController {
  constructor(@Inject(FundingServiceAdapter) private readonly funding: FundingServiceAdapter) {}

  @McpTool({
    name: 'fund_get',
    description: 'Retrieve a fund and its exact funding balances.',
    inputSchema: fundIdInput,
    outputSchema: fundOutput,
  })
  @ErrorMessage('VALIDATION_ERROR', 'A fund ID is required.')
  handle(input: FundIdInput, @CurrentUser() actor: RequestActor): Promise<CallToolResult> {
    return this.funding.get(actor, input.fundId).then(fundResult);
  }
}
