import type { RequestActor } from '@bonterra/core';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { Controller, Inject } from '@nestjs/common';
import { CurrentUser, ErrorMessage, McpTool } from '../../../infra/decorators/index.ts';
import type { RequestIdInput } from '../../../types/index.ts';
import { RequestsService } from '../../../infra/adapters/core/index.ts';
import { requestResult } from '../../shared/presenter/index.ts';
import { idInput, singleOutput } from '../../shared/schemas/index.ts';

@Controller()
export class GetRequestController {
  constructor(@Inject(RequestsService) private readonly requests: RequestsService) {}

  @McpTool({
    name: 'request_get',
    description: 'Retrieve a request belonging to the caller nonprofit.',
    inputSchema: idInput,
    outputSchema: singleOutput,
  })
  @ErrorMessage('VALIDATION_ERROR', 'A request ID is required.')
  handle(input: RequestIdInput, @CurrentUser() actor: RequestActor): Promise<CallToolResult> {
    return this.requests.get(actor, input.requestId).then(requestResult);
  }
}
