import type { RequestActor } from '@bonterra/core';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { Controller, Inject } from '@nestjs/common';
import { CurrentUser, ErrorMessage, McpTool } from '../../../infra/decorators/index.ts';
import type { RequestCreateInput } from '../../../types/index.ts';
import { RequestsService } from '../../../infra/adapters/core/index.ts';
import { requestResult } from '../../shared/presenter/index.ts';
import { createInput, singleOutput } from '../../shared/schemas/index.ts';

@Controller()
export class CreateRequestController {
  constructor(@Inject(RequestsService) private readonly requests: RequestsService) {}

  @McpTool({
    name: 'request_create',
    description: 'Submit a pending assistance request for an existing participant and fund.',
    inputSchema: createInput,
    outputSchema: singleOutput,
  })
  @ErrorMessage(
    'VALIDATION_ERROR',
    'Provide a participant, fund, purpose, and positive whole-cent amount.',
  )
  handle(input: RequestCreateInput, @CurrentUser() actor: RequestActor): Promise<CallToolResult> {
    return this.requests.create(actor, input).then(requestResult);
  }
}
