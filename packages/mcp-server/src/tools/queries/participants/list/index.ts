import type { RequestActor } from '@bonterra/core';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { Controller, Inject } from '@nestjs/common';
import { z } from 'zod';
import { ParticipantsService } from '../../../../infra/adapters/core/index.ts';
import { CurrentUser, McpTool } from '../../../../infra/decorators/index.ts';
import { participantListResult } from '../../../shared/presenter/index.ts';
import { participantListOutput } from '../../../shared/schemas/index.ts';

@Controller()
export class ListParticipantsController {
  constructor(@Inject(ParticipantsService) private readonly participants: ParticipantsService) {}

  @McpTool({
    name: 'participant_list',
    description: 'List participants in the caller nonprofit.',
    inputSchema: z.object({}),
    outputSchema: participantListOutput,
  })
  handle(
    _input: Record<string, never>,
    @CurrentUser() actor: RequestActor,
  ): Promise<CallToolResult> {
    return this.participants.list(actor).then(participantListResult);
  }
}
