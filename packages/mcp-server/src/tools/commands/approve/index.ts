import type { RequestActor } from '@bonterra/core';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { Controller, Inject } from '@nestjs/common';
import { CurrentUser, ErrorMessage, McpTool } from '../../../infra/decorators/index.ts';
import type { RequestIdInput } from '../../../types/index.ts';
import { RequestsService } from '../../../infra/adapters/core/index.ts';
import { requestResult } from '../../shared/presenter/index.ts';
import { idInput, singleOutput } from '../../shared/schemas/index.ts';

@Controller()
export class ApproveRequestController {
  constructor(@Inject(RequestsService) private readonly requests: RequestsService) {}

  @McpTool({
    name: 'request_approve',
    description: 'Approve a pending request and reserve its full amount.',
    inputSchema: idInput,
    outputSchema: singleOutput,
  })
  @ErrorMessage('REQUEST_CONFLICT', 'This request cannot be approved in its current state.')
  handle(input: RequestIdInput, @CurrentUser() actor: RequestActor): Promise<CallToolResult> {
    return this.requests.approve(actor, input.requestId).then(requestResult);
  }
}
