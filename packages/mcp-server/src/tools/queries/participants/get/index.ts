import type { RequestActor } from '@bonterra/core';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { Controller, Inject } from '@nestjs/common';
import { ParticipantsService } from '../../../../infra/adapters/core/index.ts';
import { CurrentUser, ErrorMessage, McpTool } from '../../../../infra/decorators/index.ts';
import type { ParticipantIdInput } from '../../../../types/index.ts';
import { participantResult } from '../../../shared/presenter/index.ts';
import { participantIdInput, participantOutput } from '../../../shared/schemas/index.ts';

@Controller()
export class GetParticipantController {
  constructor(@Inject(ParticipantsService) private readonly participants: ParticipantsService) {}

  @McpTool({
    name: 'participant_get',
    description: 'Retrieve a participant in the caller nonprofit.',
    inputSchema: participantIdInput,
    outputSchema: participantOutput,
  })
  @ErrorMessage('VALIDATION_ERROR', 'A participant ID is required.')
  handle(input: ParticipantIdInput, @CurrentUser() actor: RequestActor): Promise<CallToolResult> {
    return this.participants.get(actor, input.participantId).then(participantResult);
  }
}
