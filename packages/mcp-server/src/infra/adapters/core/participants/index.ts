import { Inject, Injectable } from '@nestjs/common';
import type { Participant, ParticipantApplication, RequestActor } from '@bonterra/core';

export const PARTICIPANT_APPLICATION = Symbol('PARTICIPANT_APPLICATION');

@Injectable()
export class ParticipantsService {
  constructor(
    @Inject(PARTICIPANT_APPLICATION) private readonly application: ParticipantApplication,
  ) {}

  get(actor: RequestActor, id: string): Promise<Participant> {
    return this.application.get(actor, id);
  }

  list(actor: RequestActor): Promise<Participant[]> {
    return this.application.list(actor);
  }
}
