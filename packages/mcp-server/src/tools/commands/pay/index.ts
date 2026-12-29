import type { RequestActor } from '@bonterra/core';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { Controller, Inject } from '@nestjs/common';
import { CurrentUser, ErrorMessage, McpTool } from '../../../infra/decorators/index.ts';
import type { RequestIdInput } from '../../../types/index.ts';
import { RequestsService } from '../../../infra/adapters/core/index.ts';
import { requestResult } from '../../shared/presenter/index.ts';
import { idInput, singleOutput } from '../../shared/schemas/index.ts';

@Controller()
export class PayRequestController {
  constructor(@Inject(RequestsService) private readonly requests: RequestsService) {}

  @McpTool({
    name: 'request_pay',
    description: 'Record one simulated full payment for an approved request.',
    inputSchema: idInput,
    outputSchema: singleOutput,
  })
  @ErrorMessage('REQUEST_CONFLICT', 'This request cannot be paid in its current state.')
  handle(input: RequestIdInput, @CurrentUser() actor: RequestActor): Promise<CallToolResult> {
    return this.requests.pay(actor, input.requestId).then(requestResult);
  }
}
