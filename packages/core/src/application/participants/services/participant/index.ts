import type { RequestActor } from '../../../../domain/requests/contracts/model/index.ts';
import type { Participant } from '../../../../domain/participants/contracts/index.ts';
import {
  CatalogNotFoundError,
  CatalogValidationError,
  requireReadAccess,
} from '../../../../domain/shared/access/index.ts';
import type { CatalogUnitOfWork } from '../../../../domain/shared/contracts/catalog/index.ts';

export interface ParticipantApplication {
  get(actor: RequestActor, id: string): Promise<Participant>;
  list(actor: RequestActor): Promise<Participant[]>;
}

export class ParticipantService implements ParticipantApplication {
  private readonly unitOfWork: CatalogUnitOfWork;

  constructor(unitOfWork: CatalogUnitOfWork) {
    this.unitOfWork = unitOfWork;
  }

  async get(actor: RequestActor, id: string): Promise<Participant> {
    requireReadAccess(actor);
    if (!id.trim()) throw new CatalogValidationError('participant');
    return this.unitOfWork.read((store) => {
      const participant = store.findParticipant(actor.nonprofitId, id);
      if (!participant) throw new CatalogNotFoundError('participant');
      return participant;
    });
  }

  async list(actor: RequestActor): Promise<Participant[]> {
    requireReadAccess(actor);
    return this.unitOfWork.read((store) => store.listParticipants(actor.nonprofitId));
  }
}
